import { z } from "zod";
import { escapeHtml, publicHttpsUrl, sameSourceOrigin, sensitiveTopic } from "../policy";
import type { DraftArticle } from "../types";
import type { RegisteredSource } from "./official-sources";
import { editorialCoverUrl, OWN_COVER_PERMISSION } from "../cover-data";

const text = z
  .string()
  .trim()
  .min(2)
  .max(200)
  .refine((v) => !/[<>]/.test(v) && ![...v].some((char) => char.charCodeAt(0) < 32));
const eventTypes = new Set(["MusicEvent", "Event", "Festival", "TheaterEvent", "DanceEvent"]);
function eventType(value: unknown): boolean {
  const types = Array.isArray(value) ? value : [value];
  return types.some(
    (type) =>
      typeof type === "string" && eventTypes.has(type.replace(/^https?:\/\/schema\.org\//, "")),
  );
}
function validEventDate(value: string): boolean {
  if (
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(
      value,
    )
  )
    return false;
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return (
    Number.isFinite(day.getTime()) &&
    day.toISOString().startsWith(value.slice(0, 10)) &&
    Number.isFinite(Date.parse(value))
  );
}
const eventSchema = z.object({
  "@type": z.unknown().refine(eventType),
  name: text,
  startDate: z.string().refine(validEventDate),
  eventStatus: z.string().optional(),
  location: z.object({
    name: text,
    address: z.object({
      addressLocality: text,
      addressCountry: z.union([text, z.object({ name: text })]),
    }),
  }),
  offers: z
    .union([z.object({ url: z.string() }), z.array(z.object({ url: z.string() }))])
    .optional(),
  image: z
    .union([
      z.string(),
      z.object({ url: z.string() }),
      z.array(z.union([z.string(), z.object({ url: z.string() })])),
    ])
    .optional(),
  url: z.string().optional(),
});

function nodes(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object") return [];
  const node = value as Record<string, unknown>;
  return [
    node,
    ...nodes(node["@graph"]),
    ...nodes(node.itemListElement),
    ...nodes(node.item),
    ...nodes(node.mainEntity),
    ...nodes(node.subEvent),
  ];
}

/** No description, quotes or third-party article text is reused. */
export function eventDraftsFromHtml(
  html: string,
  url: string,
  source: RegisteredSource,
  now = new Date(),
  report: (issue: string) => void = () => {},
): DraftArticle[] {
  if (source.type !== "official" || !sameSourceOrigin(url, source.rss)) return [];
  const values: unknown[] = [];
  let blocks = 0;
  let invalidBlocks = 0;
  for (const match of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    blocks++;
    try {
      values.push(...nodes(JSON.parse(match[1])));
    } catch {
      invalidBlocks++;
    }
  }
  const drafts: DraftArticle[] = [];
  const seen = new Set<string>();
  const rejectedFields = new Set<string>();
  let eventNodes = 0;
  let outsideWindow = 0;
  let rejectedStatus = 0;
  let sensitive = 0;
  for (const value of values) {
    if (
      !value ||
      typeof value !== "object" ||
      !eventType((value as Record<string, unknown>)["@type"])
    )
      continue;
    eventNodes++;
    if (value && typeof value === "object") {
      const update = value as Record<string, unknown>;
      const name = typeof update.name === "string" ? update.name : "";
      const status = typeof update.eventStatus === "string" ? update.eventStatus : "";
      if (
        name &&
        name.length <= 200 &&
        /^https?:\/\/schema\.org\/Event(?:Cancelled|Postponed|Rescheduled|MovedOnline)$/.test(
          status,
        )
      ) {
        const identity = `${url}#update=${encodeURIComponent(name)}&status=${encodeURIComponent(status)}`;
        if (seen.has(identity)) continue;
        seen.add(identity);
        drafts.push({
          type: "external",
          title: `Actualización pendiente: ${name}`,
          excerpt: `Cambio de estado comunicado por ${source.name}`,
          contentHtml: `<p>${escapeHtml(source.name)} informa un cambio de estado de ${escapeHtml(name)}: ${escapeHtml(status.split("/").at(-1) ?? status)}.</p><p>Verifica la <a href="${escapeHtml(url)}" rel="noopener">fuente oficial</a> y corrige las notas previas antes de publicar una actualización.</p>`,
          categorySlug: source.category,
          tags: ["Conciertos", "Actualización"],
          coverImageUrl: "",
          coverImageAlt: name,
          fingerprintInput: identity,
          sourceName: source.name,
          sourceUrl: url,
          sourceType: "official",
          publicationMode: "review",
          reviewReason: "Cambio de estado del evento: revisar notas previas",
        });
        continue;
      }
    }
    const parsed = eventSchema.safeParse(value);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => rejectedFields.add(issue.path.join(".")));
      continue;
    }
    const event = parsed.data;
    // Unknown statuses are not silently treated as scheduled events.
    if (event.eventStatus && !/^https?:\/\/schema\.org\/EventScheduled$/.test(event.eventStatus)) {
      rejectedStatus++;
      continue;
    }
    const eventTime = Date.parse(event.startDate);
    const dateOnly = event.startDate.length === 10;
    // Calendar dates do not imply a timezone or a performance time. Retain the
    // date through its final possible local day; the copy explicitly omits time.
    const eventEnd = dateOnly ? eventTime + 36 * 3_600_000 : eventTime;
    if (eventEnd < now.getTime() || eventTime > now.getTime() + 366 * 86_400_000) {
      outsideWindow++;
      continue;
    }
    if (sensitiveTopic(event.name)) {
      sensitive++;
      continue;
    }
    const rawCountry =
      typeof event.location.address.addressCountry === "string"
        ? event.location.address.addressCountry
        : event.location.address.addressCountry.name;
    const country =
      (
        { MX: "México", MEX: "México", US: "Estados Unidos", USA: "Estados Unidos" } as Record<
          string,
          string
        >
      )[rawCountry.toUpperCase()] ?? rawCountry;
    const city = event.location.address.addressLocality;
    const [year, month, day] = event.startDate.slice(0, 10).split("-");
    const title = `${event.name}: ${day}/${month}/${year} en ${city}`;
    const lead = `${source.name} publica información sobre ${event.name} en ${event.location.name}, en ${city}, ${country}.`;
    const rawOffers = event.offers
      ? Array.isArray(event.offers)
        ? event.offers
        : [event.offers]
      : [];
    // Ticket links also require a reviewed origin; arbitrary links are omitted.
    const ticket = rawOffers.find((offer) => sameSourceOrigin(offer.url, source.rss))?.url;
    const rawImage = Array.isArray(event.image) ? event.image[0] : event.image;
    const image = typeof rawImage === "string" ? rawImage : rawImage?.url;
    const authorizedPhoto = !!source.imagePermission && !!image && publicHttpsUrl(image);
    const cover = authorizedPhoto
      ? image!
      : editorialCoverUrl({
          title: event.name,
          city,
          venue: event.location.name,
          date: event.startDate,
        });
    const eventUrl = event.url && sameSourceOrigin(event.url, source.rss) ? event.url : url;
    const identity = `${eventUrl}#event=${encodeURIComponent(event.name)}&date=${encodeURIComponent(event.startDate)}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const htmlBody = [
      `<p>${escapeHtml(lead)}</p>`,
      `<h2>Fecha y lugar confirmados</h2>`,
      dateOnly
        ? `<p>La fecha anunciada es ${escapeHtml(event.startDate)}. La fuente no especifica la hora en los datos verificados; consulta su anuncio antes de asistir. El recinto es ${escapeHtml(event.location.name)} y la ciudad es ${escapeHtml(city)}, ${escapeHtml(country)}.</p>`
        : `<p>La fecha y hora anunciadas son ${escapeHtml(event.startDate)} (con el huso horario indicado por la fuente). El recinto es ${escapeHtml(event.location.name)} y la ciudad es ${escapeHtml(city)}, ${escapeHtml(country)}.</p>`,
      `<h2>Información para asistir</h2>`,
      ticket
        ? `<p>La fuente enlaza la <a href="${escapeHtml(ticket)}" rel="noopener" target="_blank">información de acceso al evento</a>. Consulta ese canal para conocer disponibilidad y condiciones.</p>`
        : `<p>Los datos verificados para esta nota son el nombre del evento, su fecha y su ubicación. Consulta el anuncio oficial para confirmar condiciones de acceso; esta nota no confirma precios ni disponibilidad de entradas.</p>`,
      `<p>Nota automática de Glamour &amp; Estilo elaborada a partir de datos estructurados de <a href="${escapeHtml(eventUrl)}" rel="noopener" target="_blank">${escapeHtml(source.name)}</a>. No es una reseña de asistencia al evento.</p>`,
    ].join("\n");
    drafts.push({
      type: "external",
      title,
      excerpt: lead.slice(0, 300),
      contentHtml: htmlBody,
      categorySlug: source.category,
      tags: [
        JSON.stringify(event["@type"]).includes("MusicEvent") ? "Conciertos" : "Eventos",
        city,
        country,
      ].filter((v) => v.length <= 40),
      coverImageUrl: cover,
      coverImageAlt: authorizedPhoto
        ? event.name
        : `Ilustración editorial de ${event.name} en ${city}`,
      fingerprintInput: identity,
      sourceName: source.name,
      sourceUrl: eventUrl,
      sourceType: "official",
      publicationMode: "official_brief",
      author: "Glamour & Estilo",
      evidence: { kind: "structured_event", url: eventUrl, checkedAt: now.toISOString() },
      imagePermission: authorizedPhoto ? source.imagePermission : OWN_COVER_PERMISSION,
    });
  }
  if (!drafts.length) {
    report(
      `event scan ${source.name}: jsonld=${blocks}, invalid=${invalidBlocks}, events=${eventNodes}, fields=${[...rejectedFields].sort().slice(0, 8).join(",") || "none"}, outside-window=${outsideWindow}, unknown-status=${rejectedStatus}, sensitive=${sensitive}`,
    );
  }
  return drafts;
}
