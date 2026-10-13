import { z } from "zod";
import { escapeHtml, publicHttpsUrl, sameSourceOrigin, sensitiveTopic } from "../policy";
import type { DraftArticle } from "../types";
import type { RegisteredSource } from "./official-sources";
import { editorialCoverUrl, OWN_COVER_PERMISSION } from "../cover-data";
import { suppressedEvent } from "../data/suppressed-events";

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
    const dateLabel = new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${year}-${month}-${day}T12:00:00Z`));
    const title = `${event.name} en ${city}: ${dateLabel}`;
    const lead = `${event.name} figura en la programación de ${event.location.name} para el ${dateLabel}, en ${city}, ${country}, de acuerdo con la información publicada por ${source.name}.`;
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
    if (suppressedEvent(eventUrl, event.name, event.startDate)) continue;
    const identity = `${eventUrl}#event=${encodeURIComponent(event.name)}&date=${encodeURIComponent(event.startDate)}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const htmlBody = [
      `<p>${escapeHtml(lead)}</p>`,
      `<h2>Cuándo y dónde será el evento</h2>`,
      dateOnly
        ? `<p>La presentación está anunciada para el <time datetime="${escapeHtml(event.startDate)}">${escapeHtml(dateLabel)}</time>. Los datos consultados no especifican la hora; conviene revisar el anuncio del organizador antes de planear la visita.</p>`
        : `<p>El anuncio indica la fecha y hora <time datetime="${escapeHtml(event.startDate)}">${escapeHtml(event.startDate)}</time>, con el huso horario indicado por la fuente. La sede es ${escapeHtml(event.location.name)}, en ${escapeHtml(city)}.</p>`,
      `<h2>Acceso y detalles por confirmar</h2>`,
      ticket
        ? `<p>La fuente enlaza la <a href="${escapeHtml(ticket)}" rel="noopener" target="_blank">información de acceso al evento</a>. Consulta ese canal para conocer disponibilidad y condiciones.</p>`
        : `<p>El registro consultado confirma el evento, la fecha y el recinto, pero no permite verificar precios ni disponibilidad de entradas. Esos detalles deben comprobarse directamente en los canales oficiales; esta nota no afirma que haya boletos a la venta.</p>`,
      `<p>Glamour &amp; Estilo elaboró esta nota de agenda a partir de los datos del <a href="${escapeHtml(eventUrl)}" rel="noopener" target="_blank">anuncio oficial de ${escapeHtml(source.name)}</a>. No es una reseña de asistencia al evento ni una entrevista. Las actualizaciones del organizador pueden modificar la programación.</p>`,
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
      photoSubject: event.name,
      eventFacts: {
        name: event.name,
        date: event.startDate.slice(0, 10),
        city,
        venue: event.location.name,
      },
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
