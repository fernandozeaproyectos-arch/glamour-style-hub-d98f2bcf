import type { AgendaDb } from "./db.server";
import type { EventCandidate } from "./parse";
import { norm } from "./catalog";
import { boundedText, fetchPublic, verifyImage, publicUrl } from "./transport.server";
export interface AgendaPhoto {
  url: string;
  credit: string;
  license: string;
  source: string;
  caption: string;
}
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const COMMONS = "https://commons.wikimedia.org/w/api.php";
const COUNTRIES: Record<string, string> = {
  AR: "Q414",
  BO: "Q750",
  BR: "Q155",
  CA: "Q16",
  CL: "Q298",
  CO: "Q739",
  CR: "Q800",
  EC: "Q736",
  US: "Q30",
  MX: "Q96",
  PA: "Q804",
  PY: "Q733",
  PE: "Q419",
  PR: "Q1183",
  DO: "Q786",
  UY: "Q77",
  VE: "Q717",
};
const MUSIC = new Set(["Q177220", "Q639669", "Q6607", "Q36834", "Q753110", "Q2252262"]);
const GROUPS = new Set(["Q215380", "Q2088357"]);
const VENUES = new Set(["Q24354", "Q483110", "Q1060829", "Q13218630", "Q641226", "Q41176"]);
const plain = (v: unknown) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim()
    : "";
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
function values(entity: Record<string, unknown>, key: string): unknown[] {
  const claims = record(entity.claims)[key];
  if (!Array.isArray(claims)) return [];
  return claims
    .filter((c) => record(c).rank !== "deprecated")
    .map((c) => record(record(record(c).mainsnak).datavalue).value);
}
function ids(entity: Record<string, unknown>, key: string): string[] {
  return values(entity, key).map((v) => plain(record(v).id));
}
export function verifiedIdentity(
  entity: Record<string, unknown>,
  subject: string,
  kind: "artist" | "venue",
  country: string,
  fallbackLabel?: string,
): boolean {
  const labels = Object.values(record(entity.labels)).map((v) => plain(record(v).value));
  const aliases = Object.values(record(entity.aliases)).flatMap((v) =>
    Array.isArray(v) ? v.map((x) => plain(record(x).value)) : [],
  );
  const names = [...labels, ...aliases].filter(Boolean);
  if (!names.length && fallbackLabel) names.push(fallbackLabel);
  if (!names.some((n) => norm(n) === norm(subject))) return false;
  if (kind === "artist")
    return (
      ids(entity, "P31").some((id) => GROUPS.has(id)) ||
      ids(entity, "P106").some((id) => MUSIC.has(id))
    );
  return (
    (ids(entity, "P31").some((id) => VENUES.has(id)) ||
      (values(entity, "P625").length > 0 && !ids(entity, "P31").includes("Q5"))) &&
    ids(entity, "P17").includes(COUNTRIES[country])
  );
}
export function openImageLicense(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.hostname !== "creativecommons.org") return null;
    if (
      /^\/licenses\/(?:by|by-sa)\/(?:2\.0|2\.5|3\.0|4\.0)\/?$/.test(u.pathname) ||
      /^\/publicdomain\/(?:zero|mark)\/1\.0\/?$/.test(u.pathname)
    )
      return "https://creativecommons.org" + u.pathname;
    return null;
  } catch {
    return null;
  }
}
async function json(url: string, deadline = Date.now() + 10000): Promise<Record<string, unknown>> {
  if (Date.now() >= deadline) throw new Error("photo-budget-exhausted");
  const response = await fetchPublic(
    url,
    new URL(url).origin,
    Math.min(10000, deadline - Date.now()),
  );
  if (!response.ok) throw new Error(`photo-http-${response.status}`);
  return record(JSON.parse(await boundedText(response, 1000000)));
}
export function commonsPhoto(
  info: Record<string, unknown>,
  subject: string,
  kind: "artist" | "venue",
  pageUrl: string,
): AgendaPhoto | null {
  const meta = record(info.extmetadata);
  const read = (k: string) => plain(record(meta[k]).value);
  const license = openImageLicense(read("LicenseUrl"));
  const credit = read("Attribution") || read("Artist");
  const title = read("ObjectName"),
    description = read("ImageDescription");
  if (
    !license ||
    !credit ||
    credit.length > 500 ||
    /no machine.readable|unknown|assumed|autor desconocido|based on copyright/i.test(credit) ||
    /\b(?:poster|logo|drawing|illustration|painting|album cover|cover art|screenshot|wax figure|sculpture|statue|fan art|ai.generated|midjourney|cartel|dibujo|ilustraci[oó]n|pintura)\b/i.test(
      title + " " + description,
    ) ||
    !/^image\/(?:jpeg|png|webp)$/.test(String(info.mime))
  )
    return null;
  // A concert held at a venue is not an architectural photo of that venue.
  // Never use another band's performance as the cover for this event.
  if (
    kind === "venue" &&
    !/\b(?:facade|fachada|exterior|building|edificio|architecture|arquitectura)\b/i.test(
      title + " " + description,
    )
  )
    return null;
  const url = plain(info.thumburl) || plain(info.url);
  try {
    if (publicUrl(url).hostname !== "upload.wikimedia.org") return null;
  } catch {
    return null;
  }
  return {
    url,
    credit,
    license,
    source: pageUrl,
    caption:
      kind === "artist"
        ? `Fotografía de archivo de ${subject}; no corresponde a la presentación anunciada.`
        : `Fotografía de archivo de ${subject}; imagen del recinto, no del espectáculo anunciado.`,
  };
}
/** Category membership and a mention in the description do not prove who is pictured. */
export function photoNamedSubject(
  fileTitle: string,
  info: Record<string, unknown>,
  names: string[],
  kind: "artist" | "venue" = "artist",
): string | null {
  const meta = record(info.extmetadata);
  const headings = [plain(record(meta.ObjectName).value), fileTitle.replace(/^File:/i, "")].flatMap(
    (title) => [norm(title), norm(title.replace(/([a-z])([A-Z])/g, "$1 $2"))],
  );
  for (const heading of headings) {
    for (const name of names) {
      const normalized = norm(name);
      if (kind === "venue" && (" " + heading + " ").includes(" " + normalized + " ")) return name;
      if (normalized.length < 2 || !heading.startsWith(normalized)) continue;
      const rest = heading.slice(normalized.length);
      if (!rest || rest.startsWith(" ") || /^\d{4}(?:\s|$)/.test(rest)) return name;
    }
  }
  return null;
}
export async function lookupCommonsPhotos(
  subject: string,
  kind: "artist" | "venue",
  country: string,
  deadline = Date.now() + 35000,
): Promise<AgendaPhoto[]> {
  const search = await json(
    WIKIDATA +
      "?" +
      new URLSearchParams({
        action: "wbsearchentities",
        search: subject,
        language: "es",
        format: "json",
        limit: "5",
      }),
    deadline,
  );
  const hits = Array.isArray(search.search) ? search.search.map(record) : [];
  const exact = hits.filter((h) => /^Q\d+$/.test(plain(h.id)));
  if (!exact.length) return [];
  const details = await json(
    WIKIDATA +
      "?" +
      new URLSearchParams({
        action: "wbgetentities",
        ids: exact.map((h) => h.id).join("|"),
        props: "labels|aliases|claims",
        languages: "es|en",
        format: "json",
      }),
    deadline,
  );
  const candidates = Object.values(record(details.entities))
    .map(record)
    .filter((e) =>
      verifiedIdentity(e, subject, kind, country, plain(exact.find((h) => h.id === e.id)?.label)),
    );
  if (candidates.length !== 1) return [];
  const namedSubjects = [subject];
  if (kind === "artist" && ids(candidates[0], "P31").some((id) => GROUPS.has(id))) {
    const members = ids(candidates[0], "P527")
      .filter((id) => /^Q\d+$/.test(id))
      .slice(0, 20);
    if (members.length) {
      const data = await json(
        WIKIDATA +
          "?" +
          new URLSearchParams({
            action: "wbgetentities",
            ids: members.join("|"),
            props: "labels|claims",
            languages: "es|en",
            format: "json",
          }),
        deadline,
      );
      for (const entity of Object.values(record(data.entities)).map(record)) {
        if (!ids(entity, "P31").includes("Q5")) continue;
        const name =
          plain(record(record(entity.labels).es).value) ||
          plain(record(record(entity.labels).en).value);
        if (name.length >= 4) namedSubjects.push(name);
      }
    }
  }
  const file = values(candidates[0], "P18").find((v) => typeof v === "string");
  async function fromQuery(params: Record<string, string>): Promise<AgendaPhoto[]> {
    const data = await json(
      COMMONS +
        "?" +
        new URLSearchParams({
          action: "query",
          prop: "imageinfo",
          iiprop: "url|mime|size|extmetadata",
          iiurlwidth: "1280",
          format: "json",
          ...params,
        }),
      deadline,
    );
    const pages = Object.values(record(record(data.query).pages)).map(record);
    const photos: AgendaPhoto[] = [];
    for (const page of pages) {
      const info = Array.isArray(page.imageinfo) ? record(page.imageinfo[0]) : {};
      const named = photoNamedSubject(plain(page.title), info, namedSubjects, kind);
      if (!named) continue;
      const photo = commonsPhoto(
        info,
        subject,
        kind,
        "https://commons.wikimedia.org/wiki/" +
          encodeURIComponent(plain(page.title).replace(/ /g, "_")),
      );
      if (photo) {
        if (named !== subject)
          photo.caption = `Fotografía de archivo de ${named}, integrante de ${subject}; no corresponde a la presentación anunciada.`;
        photos.push(photo);
      }
    }
    return photos;
  }
  const photos: AgendaPhoto[] = [];
  if (typeof file === "string") {
    photos.push(...(await fromQuery({ titles: "File:" + file })));
  }
  const category = values(candidates[0], "P373").find((v) => typeof v === "string");
  if (typeof category !== "string") return photos;
  // The category comes from the verified Wikidata identity, never a guessed text search.
  photos.push(
    ...(await fromQuery({
      generator: "categorymembers",
      gcmtitle: "Category:" + category,
      gcmtype: "file",
      gcmlimit: "50",
    })),
  );
  // Portraits are frequently organized by year or tour rather than in the root category.
  // Descend only within this verified Commons category, with strict bounds and identity checks on every file.
  async function subcategories(title: string) {
    const data = await json(
      COMMONS +
        "?" +
        new URLSearchParams({
          action: "query",
          list: "categorymembers",
          cmtitle: title,
          cmtype: "subcat",
          cmlimit: "12",
          format: "json",
        }),
      deadline,
    );
    const rows = record(data.query).categorymembers;
    return (Array.isArray(rows) ? rows.map(record) : [])
      .map((r) => plain(r.title))
      .filter(
        (t) =>
          t.startsWith("Category:") &&
          !/logos?|album covers?|audio|sound|signatures?|discography/i.test(t),
      )
      .sort(
        (a, b) =>
          Number(b.match(/20\d\d/)?.[0] || 0) - Number(a.match(/20\d\d/)?.[0] || 0) ||
          a.localeCompare(b),
      );
  }
  if (photos.length < 12 && Date.now() + 5000 < deadline) {
    const queue = (await subcategories("Category:" + category)).map((title) => ({
      title,
      depth: 1,
    }));
    const seen = new Set<string>();
    let visited = 0;
    while (queue.length && visited < 8 && photos.length < 24 && Date.now() + 3000 < deadline) {
      const next = queue.shift()!;
      if (seen.has(next.title)) continue;
      seen.add(next.title);
      visited++;
      const found = await fromQuery({
        generator: "categorymembers",
        gcmtitle: next.title,
        gcmtype: "file",
        gcmlimit: "50",
      });
      photos.push(...found);
      if (found.length < 3 && next.depth < 2) {
        const children = await subcategories(next.title);
        queue.unshift(...children.slice(0, 6).map((title) => ({ title, depth: next.depth + 1 })));
      }
    }
  }
  return [...new Map(photos.map((photo) => [photoAssetKey(photo.url), photo])).values()];
}
/** Compatibility helper for callers that only need one licensed photo. */
export async function lookupCommonsPhoto(
  subject: string,
  kind: "artist" | "venue",
  country: string,
  deadline = Date.now() + 35000,
): Promise<AgendaPhoto | null> {
  return (await lookupCommonsPhotos(subject, kind, country, deadline))[0] || null;
}

/** All thumbnails and encodings of one Commons file share the same identity. */
export function photoAssetKey(raw: string): string {
  try {
    const u = new URL(raw),
      match = u.pathname.match(
        /^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)/i,
      );
    if (u.hostname.toLowerCase() === "upload.wikimedia.org" && match) {
      let name = match[1];
      try {
        name = decodeURIComponent(name);
      } catch {
        /* Keep a malformed escape literal. */
      }
      return (
        "commons:" +
        name
          .normalize("NFC")
          .replace(/[ _-]*\(?cropped\)?(?=\.[^.]+$)/i, "")
          .replace(/ /g, "_")
          .toLowerCase()
      );
    }
    u.hash = "";
    for (const key of [...u.searchParams.keys()])
      if (/^(?:utm_.*|fbclid|w|h|width|height|quality|q|fit|auto|format|fm|crop|dpr)$/i.test(key))
        u.searchParams.delete(key);
    u.searchParams.sort();
    return "url:" + u.href;
  } catch {
    return "invalid:" + raw;
  }
}

export async function chooseEventPhoto(
  db: AgendaDb,
  event: EventCandidate,
  deadline: number,
  cache: Map<string, Promise<AgendaPhoto[]>>,
  accept: (photo: AgendaPhoto) => Promise<boolean> = async () => true,
): Promise<AgendaPhoto | null> {
  if (
    event.image &&
    event.imageLicense &&
    openImageLicense(event.imageLicense) &&
    event.imageCredit &&
    event.imageCredit.length <= 500
  ) {
    const explicit: AgendaPhoto = {
      url: event.image,
      license: openImageLicense(event.imageLicense)!,
      credit: event.imageCredit,
      source: event.sourceUrl,
      caption: "Imagen proporcionada por la fuente del evento con licencia abierta.",
    };
    if ((await verifyImage(explicit.url)) && (await accept(explicit))) return explicit;
  }
  const subjects: [string, "artist" | "venue"][] = [
    ...(event.performers || []).slice(0, 2).map((s) => [s, "artist"] as [string, "artist"]),
    [event.title.split(/\s*:\s*|\s+[-–—]\s+/)[0], "artist"],
    [event.venue, "venue"],
  ];
  for (const [name, kind] of subjects.slice(0, 4)) {
    if (Date.now() + 15000 >= deadline) return null;
    const key = ["gallery-v2", kind, kind === "artist" ? "global" : event.country, norm(name)].join(
      "|",
    );
    if (!cache.has(key))
      cache.set(
        key,
        (async () => {
          const stored = await db
            .from("ge_agenda_photos")
            .select("photo,expires_at")
            .eq("subject_key", key)
            .maybeSingle();
          if (stored.error) throw new Error(`photo-cache-${stored.error.code}`);
          if (stored.data && Date.parse(stored.data.expires_at) > Date.now())
            return Array.isArray(stored.data.photo) ? (stored.data.photo as unknown as AgendaPhoto[]) : [];
          const photo = await lookupCommonsPhotos(name, kind, event.country, deadline);
          const saved = await db.from("ge_agenda_photos").upsert(
            {
              subject_key: key,
              photo: photo as never,
              expires_at: new Date(
                Date.now() + (photo.length ? 7 * 86400000 : 6 * 3600000),
              ).toISOString(),
            },
            { onConflict: "subject_key" },
          );
          if (saved.error) throw new Error(`photo-cache-${saved.error.code}`);
          return photo;
        })(),
      );
    const photos = (await cache.get(key)) || [];
    for (const photo of photos) {
      if (Date.now() + 1000 >= deadline) return null;
      if ((await accept(photo)) && (await verifyImage(photo.url))) return photo;
    }
  }
  return null;
}
