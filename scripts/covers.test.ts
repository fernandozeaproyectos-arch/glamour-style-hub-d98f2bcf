import { expect, test, describe } from "bun:test";
import { encode } from "jpeg-js";
import {
  allowedCoverUrl,
  commonsFilename,
  coverUrl,
  managedCoverId,
  rasterType,
} from "../src/lib/covers/policy";
import { downloadCover, resolveCommons, prepareCover } from "../src/lib/covers/prepare.server";
import { authorizedCoverCycle } from "../src/lib/covers/auth.server";
import type { CoverDb } from "../src/lib/covers/db.server";
const project = "https://project.supabase.co";
const wrong = "https://upload.wikimedia.org/wikipedia/commons/0/00/Timbiriche.jpg";
const correct = "https://upload.wikimedia.org/wikipedia/commons/a/ad/Timbiriche.jpg";
const pixels = new Uint8Array(320 * 200 * 4);
for (let i = 0; i < pixels.length; i++) pixels[i] = (i * 37 + Math.floor(i / 173)) % 256;
const jpg = new Uint8Array(encode({ data: pixels, width: 320, height: 200 }, 80).data);
const requester = (f: (url: string, init?: RequestInit) => Response | Promise<Response>) =>
  ((url: unknown, init?: RequestInit) => Promise.resolve(f(String(url), init))) as typeof fetch;
const photo = () => new Response(jpg, { headers: { "content-type": "image/jpeg" } });
const commons = (license = "CC BY 2.0", url = "https://creativecommons.org/licenses/by/2.0/") =>
  Response.json({
    query: {
      pages: {
        one: {
          title: "File:Timbiriche.jpg",
          imageinfo: [
            {
              url: correct,
              descriptionurl: "https://commons.wikimedia.org/wiki/File:Timbiriche.jpg",
              mime: "image/jpeg",
              mediatype: "BITMAP",
              extmetadata: {
                Artist: { value: "Héctor Zamudio" },
                LicenseShortName: { value: license },
                LicenseUrl: { value: url },
                ImageDescription: { value: "Timbiriche in Fiesta Telcel 2007" },
              },
            },
          ],
        },
      },
    },
  });
describe("Shared cover ingestion", () => {
  test("identifies original file independently of incorrect hashes and thumbnail suffix", () => {
    expect(commonsFilename(wrong)).toBe("Timbiriche.jpg");
    expect(
      commonsFilename(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Timbiriche.jpg/1280px-Timbiriche.jpg",
      ),
    ).toBe("Timbiriche.jpg");
    expect(commonsFilename("https://evil.test/Timbiriche.jpg")).toBeNull();
  });
  test("canonical metadata repairs a wrong URL without inventing the file path", async () => {
    const result = await resolveCommons(
      wrong,
      { alt: "Fotografía de archivo" },
      requester(() => commons()),
    );
    expect(result.url).toBe(correct);
    expect(result.evidence.credit).toBe("Héctor Zamudio");
    expect(result.evidence.license).toBe("CC BY 2.0");
  });
  test("rejects unsupported or inconsistent rights", async () => {
    await expect(
      resolveCommons(
        wrong,
        { alt: "Foto" },
        requester(() => commons("All rights reserved")),
      ),
    ).rejects.toThrow("rights-unverified");
    await expect(
      resolveCommons(
        wrong,
        { alt: "Foto" },
        requester(() => commons("CC BY 2.0", "https://creativecommons.org/licenses/by-sa/2.0/")),
      ),
    ).rejects.toThrow("rights-unverified");
  });
  test("missing Commons files do not become generated cards", async () => {
    await expect(
      resolveCommons(
        wrong,
        { alt: "Foto" },
        requester(() => Response.json({ query: { pages: { "-1": { missing: "" } } } })),
      ),
    ).rejects.toThrow("not-photo");
  });
  test("restricts URLs and private storage paths before making a request", () => {
    for (const raw of [
      "http://upload.wikimedia.org/photo.jpg",
      "https://127.0.0.1/a.jpg",
      "https://upload.wikimedia.org.evil.test/a.jpg",
      "https://project.supabase.co/rest/v1/articles",
      "https://x:y@upload.wikimedia.org/a.jpg",
    ])
      expect(() => allowedCoverUrl(raw, project)).toThrow();
    expect(allowedCoverUrl(correct, project).hostname).toBe("upload.wikimedia.org");
  });
  test("redirects cannot fetch private hosts", async () => {
    let count = 0;
    await expect(
      downloadCover(
        correct,
        project,
        requester(() => {
          count++;
          return new Response(null, {
            status: 302,
            headers: { location: "https://127.0.0.1/secret" },
          });
        }),
      ),
    ).rejects.toThrow("host-not-approved");
    expect(count).toBe(1);
  });
  test("rejects 404, HTML, truncated JPEG and oversize responses", async () => {
    await expect(
      downloadCover(
        correct,
        project,
        requester(() => new Response("missing", { status: 404 })),
      ),
    ).rejects.toThrow("404");
    await expect(
      downloadCover(
        correct,
        project,
        requester(() => new Response("html", { headers: { "content-type": "text/html" } })),
      ),
    ).rejects.toThrow("raster-photo");
    const bad = new Uint8Array(1500);
    bad.set([255, 216, 255]);
    await expect(
      downloadCover(
        correct,
        project,
        requester(() => new Response(bad, { headers: { "content-type": "image/jpeg" } })),
      ),
    ).rejects.toThrow("decode-failed");
    await expect(
      downloadCover(
        correct,
        project,
        requester(() => new Response(new Uint8Array(12 * 1024 * 1024 + 1))),
      ),
    ).rejects.toThrow("too-large");
  });
  test("accepts actual decoded JPEG pixels", async () => {
    expect(rasterType(jpg)).toBe("image/jpeg");
    const result = await downloadCover(
      correct,
      project,
      requester(() => photo()),
    );
    expect(result.bytes.length).toBe(jpg.length);
  });
  test("managed URLs accept only our origin and immutable hashes", () => {
    const hash = "a".repeat(64);
    expect(managedCoverId(coverUrl(hash))).toBe(hash);
    expect(managedCoverId(`https://evil.test/api/public/covers/${hash}`)).toBeNull();
    expect(managedCoverId(coverUrl(hash) + "?token=secret")).toBeNull();
  });
  test("copies a canonical verified photo into private storage and saves provenance", async () => {
    const previous = process.env.SUPABASE_URL;
    process.env.SUPABASE_URL = project;
    let path = "",
      stored: Record<string, unknown> | null = null;
    const db = {
      storage: {
        from: (bucket: string) => {
          expect(bucket).toBe("managed-covers");
          return {
            upload: async (p: string, data: Uint8Array, options: { upsert: boolean }) => {
              path = p;
              expect(data.length).toBeGreaterThan(1024);
              expect(options.upsert).toBe(false);
              return { error: null };
            },
          };
        },
      },
      from: (table: string) => {
        expect(table).toBe("cover_assets");
        return {
          upsert: async (row: Record<string, unknown>) => {
            stored = row;
            return { error: null };
          },
        };
      },
    } as unknown as CoverDb;
    try {
      const result = await prepareCover(
        db,
        wrong,
        { alt: "Timbiriche, fotografía de archivo" },
        requester((url) => (url.includes("/w/api.php") ? commons() : photo())),
      );
      expect(result.url).toMatch(
        /^https:\/\/glamouryestilo.com\/api\/public\/covers\/[a-f0-9]{64}$/,
      );
      expect(path).toBe(result.asset.id + "-share-v1.jpg");
      expect(stored!["credit"]).toBe("Héctor Zamudio");
    } finally {
      if (previous === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previous;
    }
  });
  test("fails closed on storage errors instead of publishing a hotlink", async () => {
    const previous = process.env.SUPABASE_URL;
    process.env.SUPABASE_URL = project;
    const db = {
      storage: {
        from: () => ({
          upload: async () => ({ error: { statusCode: 403, message: "forbidden" } }),
        }),
      },
    } as unknown as CoverDb;
    try {
      await expect(
        prepareCover(
          db,
          wrong,
          { alt: "Archivo" },
          requester((url) => (url.includes("/w/api.php") ? commons() : photo())),
        ),
      ).rejects.toThrow("upload-failed");
    } finally {
      if (previous === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previous;
    }
  });
  test("requires the existing cron secret before running mutations", async () => {
    const prior = process.env.EDITORIAL_CRON_SECRET;
    process.env.EDITORIAL_CRON_SECRET = "test-only-not-production";
    try {
      expect(await authorizedCoverCycle(new Request("https://glamouryestilo.com"))).toBe(false);
      expect(
        await authorizedCoverCycle(
          new Request("https://glamouryestilo.com", { headers: { "x-editorial-key": "wrong" } }),
        ),
      ).toBe(false);
      expect(
        await authorizedCoverCycle(
          new Request("https://glamouryestilo.com", {
            headers: { "x-editorial-key": "test-only-not-production" },
          }),
        ),
      ).toBe(true);
    } finally {
      if (prior === undefined) delete process.env.EDITORIAL_CRON_SECRET;
      else process.env.EDITORIAL_CRON_SECRET = prior;
    }
  });
});

test("share previews contain the same real photograph at 1200x630 without text", async () => {
  const { shareJpeg } = await import("../src/lib/covers/share.server");
  const { decode } = await import("jpeg-js");
  const image = decode(await shareJpeg(jpg, "image/jpeg"), { useTArray: true });
  expect(image.width).toBe(1200);
  expect(image.height).toBe(630);
  expect(image.data[(315 * 1200 + 600) * 4]).not.toBe(image.data[0]);
});

test("replacement subjects must occur in both the news title and existing metadata", async () => {
  const { articlePhotoSubjects } = await import("../src/lib/covers/subjects");
  expect(
    articlePhotoSubjects(
      "Don Francisco vuelve a Univision",
      "Don Francisco durante una entrevista",
    ),
  ).toEqual(["Don Francisco"]);
  expect(
    articlePhotoSubjects(
      "Consejos para elegir protector solar",
      "Una mujer durante sus vacaciones",
    ),
  ).toEqual([]);
  expect(
    articlePhotoSubjects(
      "Bunbury prepara conciertos",
      "Fotografía de archivo de Bunbury en un concierto",
    ),
  ).toEqual(["Bunbury"]);
});

test("uses the official resized photo instead of decoding an oversized original", async () => {
  const thumbnail =
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Timbiriche.jpg/1280px-Timbiriche.jpg";
  const request = requester(async () => {
    const data = await commons().json();
    data.query.pages.one.imageinfo[0].thumburl = thumbnail;
    return Response.json(data);
  });
  const resolved = await resolveCommons(wrong, { alt: "Archivo" }, request);
  expect(resolved.url).toBe(thumbnail);
  expect(allowedCoverUrl(resolved.url, project).hostname).toBe("thumb.wikimedia.org");
  expect(commonsFilename(thumbnail)).toBe("Timbiriche.jpg");
});
