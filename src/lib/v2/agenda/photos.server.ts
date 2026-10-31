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
    /\b(?:poster|logo|drawing|illustration|painting|album cover|cover art|screenshot|ai.generated|midjourney|cartel|dibujo|ilustraci[oó]n|pintura)\b/i.test(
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
export async function lookupCommonsPhoto(
  subject: string,
  kind: "artist" | "venue",
  country: string,
  deadline = Date.now() + 35000,
): Promise<AgendaPhoto | null> {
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
  if (!exact.length) return null;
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
  if (candidates.length !== 1) return null;
  const file = values(candidates[0], "P18").find((v) => typeof v === "string");
  async function fromQuery(params: Record<string, string>): Promise<AgendaPhoto | null> {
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
    for (const page of pages) {
      const info = Array.isArray(page.imageinfo) ? record(page.imageinfo[0]) : {};
      if (params.generator) {
        const metadata = record(info.extmetadata);
        const description = plain(record(metadata.ImageDescription).value);
        if (!norm(plain(page.title) + " " + description).includes(norm(subject))) continue;
      }
      const photo = commonsPhoto(
        info,
        subject,
        kind,
        "https://commons.wikimedia.org/wiki/" +
          encodeURIComponent(plain(page.title).replace(/ /g, "_")),
      );
      if (photo) return photo;
    }
    return null;
  }
  if (typeof file === "string") {
    const photo = await fromQuery({ titles: "File:" + file });
    if (photo) return photo;
  }
  const category = values(candidates[0], "P373").find((v) => typeof v === "string");
  if (typeof category !== "string") return null;
  // The category comes from the verified Wikidata identity, never a guessed text search.
  return fromQuery({
    generator: "categorymembers",
    gcmtitle: "Category:" + category,
    gcmtype: "file",
    gcmlimit: "10",
  });
}
export async function chooseEventPhoto(
  db: AgendaDb,
  event: EventCandidate,
  deadline: number,
  cache: Map<string, Promise<AgendaPhoto | null>>,
): Promise<AgendaPhoto | null> {
  if (
    event.image &&
    event.imageLicense &&
    openImageLicense(event.imageLicense) &&
    event.imageCredit &&
    event.imageCredit.length <= 500
  ) {
    return {
      url: event.image,
      license: openImageLicense(event.imageLicense)!,
      credit: event.imageCredit,
      source: event.sourceUrl,
      caption: "Imagen proporcionada por la fuente del evento con licencia abierta.",
    };
  }
  const subjects: [string, "artist" | "venue"][] = [
    ...(event.performers || []).slice(0, 2).map((s) => [s, "artist"] as [string, "artist"]),
    [event.title.split(/\s*:\s*|\s+[-–—]\s+/)[0], "artist"],
    [event.venue, "venue"],
  ];
  for (const [name, kind] of subjects.slice(0, 4)) {
    if (Date.now() + 15000 >= deadline) return null;
    const key = [kind, kind === "artist" ? "global" : event.country, norm(name)].join("|");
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
            return stored.data.photo as AgendaPhoto | null;
          const photo = await lookupCommonsPhoto(name, kind, event.country, deadline);
          const saved = await db.from("ge_agenda_photos").upsert(
            {
              subject_key: key,
              photo,
              expires_at: new Date(Date.now() + (photo ? 7 * 86400000 : 6 * 3600000)).toISOString(),
            },
            { onConflict: "subject_key" },
          );
          if (saved.error) throw new Error(`photo-cache-${saved.error.code}`);
          return photo;
        })(),
      );
    const photo = await cache.get(key);
    if (photo && (await verifyImage(photo.url))) return photo;
  }
  return null;
}
