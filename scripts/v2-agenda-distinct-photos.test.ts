import { afterEach, expect, test } from "bun:test";
import {
  chooseEventPhoto,
  photoAssetKey,
  type AgendaPhoto,
  photoNamedSubject,
} from "../src/lib/v2/agenda/photos.server";
import type { AgendaDb } from "../src/lib/v2/agenda/db.server";
import type { EventCandidate } from "../src/lib/v2/agenda/parse";
const original = globalThis.fetch;
test("an incidental U2 mention cannot turn a landscape or audience portrait into a band photograph", () => {
  for (const file of ["Joshuatree.JPG", "Neesonandfiennes.jpg", "Neesoncropped.jpg"]) {
    expect(
      photoNamedSubject(
        "File:" + file,
        {
          extmetadata: {
            ObjectName: { value: file },
            ImageDescription: { value: "Photograph at a U2 concert" },
          },
        },
        ["U2", "Bono", "The Edge"],
      ),
    ).toBeNull();
  }
  expect(photoNamedSubject("File:U2 performing 2018.jpg", {}, ["U2"])).toBe("U2");
  expect(photoNamedSubject("File:Bono2018.jpg", {}, ["U2", "Bono"])).toBe("Bono");
  expect(photoNamedSubject("File:DojaCat2025.jpg", {}, ["Doja Cat"])).toBe("Doja Cat");
});
afterEach(() => {
  globalThis.fetch = original;
});
test("original files, thumbnails, encodings and tracking query strings share the same photo identity", () => {
  expect(photoAssetKey("https://images.example.org/photo.jpg?id=42&w=800&utm_source=foo")).toBe(
    photoAssetKey("https://images.example.org/photo.jpg?w=1200&id=42"),
  );
  expect(photoAssetKey("https://images.example.org/photo.jpg?id=43")).not.toBe(
    photoAssetKey("https://images.example.org/photo.jpg?id=42"),
  );
  const key = photoAssetKey("https://upload.wikimedia.org/wikipedia/commons/a/ab/Beyoncé_Test.jpg");
  expect(
    photoAssetKey(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Beyonc%C3%A9_Test.jpg/1280px-Beyonc%C3%A9_Test.jpg?utm_source=example",
    ),
  ).toBe(key);
  expect(photoAssetKey("https://upload.wikimedia.org/wikipedia/commons/a/ab/Another.jpg")).not.toBe(
    key,
  );
});
test("different performances of an artist choose distinct licensed photos from a shared cached gallery", async () => {
  const photos: AgendaPhoto[] = ["One", "Two"].map((name) => ({
    url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${name}.jpg`,
    credit: "Photographer",
    license: "https://creativecommons.org/licenses/by/4.0/",
    source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
    caption: "Foto de archivo del artista",
  }));
  const q = {
    select: () => q,
    eq: () => q,
    maybeSingle: async () => ({
      data: { photo: photos, expires_at: "2099-01-01T00:00:00Z" },
      error: null,
    }),
  };
  const db = { from: () => q } as unknown as AgendaDb;
  globalThis.fetch = Object.assign(
    async () => new Response(new Uint8Array([1]), { headers: { "content-type": "image/jpeg" } }),
    { preconnect: original.preconnect },
  ) as typeof fetch;
  const event = {
    title: "Doja Cat",
    performers: ["Doja Cat"],
    country: "US",
    venue: "Arena",
    image: null,
  } as unknown as EventCandidate;
  const used = new Set<string>(),
    cache = new Map<string, Promise<AgendaPhoto[]>>();
  const accept = async (photo: AgendaPhoto) => {
    const key = photoAssetKey(photo.url);
    if (used.has(key)) return false;
    used.add(key);
    return true;
  };
  const first = await chooseEventPhoto(db, event, Date.now() + 60000, cache, accept);
  const second = await chooseEventPhoto(db, event, Date.now() + 60000, cache, accept);
  expect(first?.url).toBe(photos[0].url);
  expect(second?.url).toBe(photos[1].url);
  const exhausted = await chooseEventPhoto(db, event, Date.now() + 60000, cache, accept);
  expect(exhausted).toBeNull();
});
