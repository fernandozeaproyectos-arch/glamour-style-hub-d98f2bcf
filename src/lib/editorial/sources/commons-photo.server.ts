import { escapeHtml, publicHttpsUrl } from "../policy";
import type { DraftArticle, LicensedPhoto } from "../types";
import { fetchSource, sourceFailure } from "./transport.server";
import { normalizedSubject, commonsImageUrl, openPhotoLicense } from "../photo-policy";

const WIKIDATA = "https://www.wikidata.org/w/api.php";
const COMMONS = "https://commons.wikimedia.org/w/api.php";
const MAX_BYTES = 1_000_000;
const MUSIC_GROUPS = new Set(["Q215380", "Q2088357"]);
const MUSIC_OCCUPATIONS = new Set(["Q177220", "Q639669", "Q6607", "Q36834", "Q753110", "Q2252262"]);
const GENERATED_OR_GRAPHIC =
  /\b(logo|poster|drawing|illustration|painting|artwork|album cover|screenshot|ai[- ]generated|stable diffusion|midjourney|dall[- ]?e|inteligencia artificial|ilustraci[oó]n|dibujo|pintura|cartel)\b/i;

function plain(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => (Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ""))
    .replace(/&#x([\da-f]+);/gi, (_, n) =>
      parseInt(n, 16) <= 0x10ffff ? String.fromCodePoint(parseInt(n, 16)) : "",
    )
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type Entity = {
  id?: string;
  labels?: Record<string, { value?: string }>;
  aliases?: Record<string, Array<{ value?: string }>>;
  claims?: Record<string, Array<{ rank?: string; mainsnak?: { datavalue?: { value?: unknown } } }>>;
};
function claimValues(entity: Entity, key: string): unknown[] {
  return (entity.claims?.[key] ?? [])
    .filter((c) => c.rank !== "deprecated")
    .map((c) => c.mainsnak?.datavalue?.value);
}

function exactIdentity(entity: Entity, subject: string): boolean {
  const names = [
    ...Object.values(entity.labels ?? {}).map((v) => v.value),
    ...Object.values(entity.aliases ?? {})
      .flat()
      .map((v) => v.value),
  ];
  return (
    /^Q\d+$/.test(entity.id ?? "") &&
    names.some((name) => name && normalizedSubject(name) === normalizedSubject(subject))
  );
}

/** Only an unambiguous exact name/alias with a musical identity is accepted. */
export function musicalIdentity(entity: Entity, subject: string): boolean {
  if (!exactIdentity(entity, subject)) return false;
  const ids = (key: string) =>
    claimValues(entity, key).map((v) => (v as { id?: string } | null)?.id ?? "");
  return (
    ids("P31").some((id) => MUSIC_GROUPS.has(id)) ||
    (ids("P31").includes("Q5") && ids("P106").some((id) => MUSIC_OCCUPATIONS.has(id)))
  );
}

/** P18 identifies the subject; Commons must additionally describe a photograph. */
export function photoFromCommons(
  page: unknown,
  subject: string,
  entityId: string,
  expectedFile: string,
  now = new Date(),
): LicensedPhoto | undefined {
  const entry = page as {
    title?: string;
    imageinfo?: Array<{
      url?: string;
      thumburl?: string;
      descriptionurl?: string;
      mime?: string;
      mediatype?: string;
      width?: number;
      height?: number;
      extmetadata?: Record<string, { value?: unknown }>;
      metadata?: Array<{ name?: string; value?: unknown }>;
    }>;
  } | null;
  if (!entry || entry.title !== `File:${expectedFile}` || !/^Q\d+$/.test(entityId)) return;
  const info = entry.imageinfo?.[0];
  if (
    !info ||
    info.mediatype !== "BITMAP" ||
    !/^image\/(?:jpeg|png|webp)$/.test(info.mime ?? "") ||
    (info.width ?? 0) < 800 ||
    (info.height ?? 0) < 500 ||
    Math.max(info.width ?? 0, info.height ?? 0) < 1200
  )
    return;
  const meta = (key: string) => plain(info.extmetadata?.[key]?.value);
  const description = meta("ImageDescription");
  const categories = meta("Categories");
  const nature = `${description} ${categories}`;
  const cameraPhoto =
    /(?:^|\|)\s*Taken with [^|]+(?:\||$)/i.test(categories) ||
    (!!info.metadata?.some(
      (v) => v.name === "Model" && typeof v.value === "string" && v.value.trim(),
    ) &&
      !!info.metadata?.some(
        (v) => ["Make", "ExposureTime", "FNumber"].includes(v.name ?? "") && v.value,
      ));
  if (
    !` ${normalizedSubject(description)} `.includes(` ${normalizedSubject(subject)} `) ||
    GENERATED_OR_GRAPHIC.test(`${entry.title} ${nature}`) ||
    (!cameraPhoto &&
      !/\b(photograph(?:s|y)?|photo(?:s)?|fotograf[ií]a(?:s)?|foto(?:s)?|concert(?:s)?|concierto(?:s)?)\b/i.test(
        nature,
      ))
  )
    return;
  const license = meta("LicenseShortName"),
    licenseUrl = meta("LicenseUrl").replace(
      /^http:\/\/creativecommons\.org\//,
      "https://creativecommons.org/",
    );
  const credit = meta("Attribution") || meta("Artist");
  // Unknown restrictions or missing credit are not silently treated as permission.
  if (
    !openPhotoLicense(license, licenseUrl) ||
    !credit ||
    credit.length > 500 ||
    meta("Restrictions")
  )
    return;
  if (!commonsImageUrl(info.url ?? "")) return;
  let imageUrl = info.thumburl ?? info.url ?? "";
  if (!commonsImageUrl(imageUrl)) {
    // Commons now also returns a separate thumbnail hostname. Keep downloads
    // on the approved upload origin using its canonical resize URL, bound to
    // the original file. Do not follow arbitrary hosts or use large originals.
    if (!publicHttpsUrl(imageUrl)) return;
    const thumbnail = new URL(imageUrl);
    if (
      thumbnail.hostname !== "thumb.wikimedia.org" ||
      !thumbnail.pathname.startsWith("/wikipedia/commons/thumb/")
    )
      return;
    const original = new URL(info.url!);
    if (!/^\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/[^/]+$/.test(original.pathname)) return;
    const filename = original.pathname.split("/").at(-1)!;
    const width = Math.min(1280, info.width ?? 1280);
    original.pathname =
      original.pathname.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/") +
      `/${width}px-${filename}`;
    original.search = "";
    original.hash = "";
    imageUrl = original.href;
  }
  const pageUrl = info.descriptionurl ?? "";
  if (
    !publicHttpsUrl(pageUrl) ||
    new URL(pageUrl).hostname !== "commons.wikimedia.org" ||
    !new URL(pageUrl).pathname.startsWith("/wiki/File:")
  )
    return;
  return {
    provider: "wikimedia-commons",
    subject,
    entityId,
    fileTitle: entry.title,
    url: imageUrl,
    pageUrl,
    credit,
    license,
    licenseUrl,
    scope: "subject-archive",
    checkedAt: now.toISOString(),
    description: description.slice(0, 1000),
  };
}

async function jsonRequest(
  base: string,
  params: Record<string, string>,
  request: typeof fetch,
): Promise<unknown> {
  const url = new URL(base);
  url.search = new URLSearchParams({ format: "json", ...params }).toString();
  const response = await fetchSource(
    url.href,
    {
      headers: {
        "User-Agent": "GlamourEstiloBot/3.0 (+https://glamouryestilo.com/contacto)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6500),
    },
    request,
  );
  if (!response.ok) throw new Error(`photo-http-${response.status}`);
  const reader = response.body?.getReader();
  if (!reader) throw new Error("photo-empty-response");
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      throw new Error("photo-response-too-large");
    }
    chunks.push(part.value);
  }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(body));
}

/** Reviewed Wikidata identities for names that are otherwise ambiguous (discographies, homonyms). */
const PINNED_IDS: Record<string, string> = {
  nickelback: "Q483802", "olivia rodrigo": "Q63243883", travis: "Q160103",
  "t-mobile arena": "Q3338973", medellin: "Q48278", lima: "Q2868",
  guadalajara: "Q9022", "ciudad de mexico": "Q1489",
};
const pinFor = (s: string) => PINNED_IDS[s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()];
export async function findCommonsPhoto(
  subject: string,
  report: (issue: string) => void,
  request: typeof fetch = fetch,
  kind: "music" | "person" | "place" = "music",
  accept: (photo: LicensedPhoto) => Promise<boolean> = async () => true,
  deadlineAt = Date.now() + 30_000,
): Promise<LicensedPhoto | undefined> {
  if (subject.trim().length < 3 || subject.length > 200 || /[<>]/.test(subject)) return;
  try {
    const search = (await jsonRequest(
      WIKIDATA,
      {
        action: "wbsearchentities",
        search: subject,
        language: "es",
        uselang: "es",
        type: "item",
        limit: "5",
      },
      request,
    )) as { search?: Array<{ id?: string; label?: string; match?: { text?: string } }> };
    const ids = [
      ...new Set(
        (Array.isArray(search.search) ? search.search : [])
          .filter(
            (item) =>
              normalizedSubject(item.label ?? "") === normalizedSubject(subject) ||
              normalizedSubject(item.match?.text ?? "") === normalizedSubject(subject),
          )
          .map((item) => item.id)
          .filter((id: unknown) => typeof id === "string" && /^Q\d+$/.test(id)),
      ),
    ] as string[];
    const pin = pinFor(subject);
    if (pin && !ids.includes(pin)) ids.push(pin);
    if (!ids.length) {
      report(`photo-no-exact-identity:${subject}`);
      return;
    }
    const details = (await jsonRequest(
      WIKIDATA,
      {
        action: "wbgetentities",
        ids: ids.join("|"),
        props: "labels|aliases|claims|sitelinks",
        languages: "es|en",
      },
      request,
    )) as { entities?: Record<string, Entity> };
    const identities = pin ? [details.entities?.[pin]].filter((e): e is Entity => !!e) : Object.values(details.entities ?? {}).filter(
      (entity) =>
        musicalIdentity(entity, subject) ||
        (kind === "place" && exactIdentity(entity, subject)) ||
        (kind === "person" &&
          exactIdentity(entity, subject) &&
          claimValues(entity, "P31").some((v) => (v as { id?: string } | null)?.id === "Q5")),
    );
    if (identities.length !== 1) {
      report(`photo-ambiguous-or-unverified-identity:${subject}`);
      return;
    }
    const entity = identities[0];
    const files = claimValues(entity, "P18")
      .filter((v) => typeof v === "string" && v.length <= 250)
      .slice(0, 3) as string[];
    for (const file of files) {
      if (Date.now() >= deadlineAt) break;
      const data = (await jsonRequest(
        COMMONS,
        {
          action: "query",
          titles: `File:${file}`,
          prop: "imageinfo",
          iiprop: "url|size|mime|mediatype|metadata|extmetadata",
          iiurlwidth: "1200",
          iiextmetadatalanguage: "es",
        },
        request,
      )) as { query?: { pages?: Record<string, { title?: string }> } };
      const page = Object.values(data.query?.pages ?? {}).find((p) => p.title === `File:${file}`);
      const photo = photoFromCommons(page, subject, entity.id!, file);
      if (photo && (await accept(photo))) return photo;
    }
    // Search other real photographs linked to the exact verified entity, not
    // merely the single P18 image. Category/depiciction queries are bounded.
    const categories = claimValues(entity, "P373")
      .filter((v): v is string => typeof v === "string" && v.length <= 200)
      .slice(0, 2);
    const site = (entity as Entity & { sitelinks?: { commonswiki?: { title?: string } } }).sitelinks
      ?.commonswiki?.title;
    if (site?.startsWith("Category:") && categories.length < 2) categories.push(site.slice(9));
    const queries = [
      `haswbstatement:P180=${entity.id} filetype:bitmap`,
      ...new Set(
        categories.map((category) => `deepcat:${JSON.stringify(category)} filetype:bitmap`),
      ),
    ];
    const seen = new Set(files.map((file) => `File:${file}`));
    for (const query of queries.slice(0, 3)) {
      if (Date.now() >= deadlineAt) break;
      const data = (await jsonRequest(
        COMMONS,
        {
          action: "query",
          generator: "search",
          gsrsearch: query,
          gsrnamespace: "6",
          gsrlimit: "12",
          prop: "imageinfo",
          iiprop: "url|size|mime|mediatype|metadata|extmetadata",
          iiurlwidth: "1200",
          iiextmetadatalanguage: "es",
        },
        request,
      )) as { query?: { pages?: Record<string, { title?: string }> } };
      for (const page of Object.values(data.query?.pages ?? {})) {
        if (Date.now() >= deadlineAt) break;
        if (!page.title?.startsWith("File:") || seen.has(page.title)) continue;
        seen.add(page.title);
        const photo = photoFromCommons(page, subject, entity.id!, page.title.slice(5));
        if (photo && (await accept(photo))) return photo;
      }
    }
    report(`photo-no-licensed-photograph:${subject}`);
  } catch (error) {
    const reason =
      error instanceof Error &&
      /^photo-(?:http-\d{3}|empty-response|response-too-large)$/.test(error.message)
        ? error.message
        : sourceFailure(error);
    report(`photo-source:${reason}:${subject}`);
  }
}

export function attachCommonsPhoto(draft: DraftArticle, photo: LicensedPhoto): DraftArticle {
  if (
    !draft.photoSubject ||
    normalizedSubject(draft.photoSubject) !== normalizedSubject(photo.subject)
  )
    throw new Error("photo-subject-mismatch");
  const caption = `<p><small>Fotografía de archivo de ${escapeHtml(photo.subject)}; no corresponde a la presentación anunciada. Foto: ${escapeHtml(photo.credit)} / <a href="${escapeHtml(photo.pageUrl)}" rel="noopener" target="_blank">Wikimedia Commons</a>. Licencia <a href="${escapeHtml(photo.licenseUrl)}" rel="license noopener" target="_blank">${escapeHtml(photo.license)}</a>. Se conserva la imagen sin recorte editorial.</small></p>`;
  return {
    ...draft,
    photo,
    coverImageUrl: photo.url,
    coverImageAlt: `Fotografía de archivo de ${photo.subject}`.slice(0, 160),
    imagePermission: `${photo.license}; ${photo.licenseUrl}; crédito: ${photo.credit}; ${photo.pageUrl}`,
    contentHtml: `${draft.contentHtml}\n${caption}`,
  };
}

/** At most four subjects per cycle, shared across dates; failures stay private. */
export async function enrichEventPhotos(
  drafts: DraftArticle[],
  report: (issue: string) => void,
  request: typeof fetch = fetch,
): Promise<DraftArticle[]> {
  const subjects = [
    ...new Set(
      drafts
        .filter((d) => d.evidence?.kind === "structured_event" && d.photoSubject && !d.photo)
        .map((d) => d.photoSubject!),
    ),
  ].slice(0, 4);
  const photos = new Map<string, LicensedPhoto>();
  await Promise.all(
    subjects.map(async (subject) => {
      const photo = await findCommonsPhoto(subject, report, request);
      if (photo) photos.set(subject, photo);
    }),
  );
  return drafts.map((draft) => {
    const photo = photos.get(draft.photoSubject ?? "");
    return photo ? attachCommonsPhoto(draft, photo) : draft;
  });
}
