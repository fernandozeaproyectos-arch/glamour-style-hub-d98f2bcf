import { z } from "zod";
import { escapeHtml, publicHttpsUrl, sameSourceOrigin, sensitiveTopic } from "../policy";
import type { DraftArticle } from "../types";
import type { RegisteredSource } from "./official-sources";

const text = z
  .string()
  .trim()
  .min(2)
  .max(200)
  .refine((v) => !/[<>]/.test(v));
const eventSchema = z.object({
  "@type": z.union([
    z.literal("MusicEvent"),
    z.literal("Event"),
    z.array(z.string()).refine((v) => v.includes("MusicEvent") || v.includes("Event")),
  ]),
  name: text,
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/)
    .refine(
      (v) =>
        Number.isFinite(Date.parse(v)) &&
        new Date(`${v.slice(0, 10)}T00:00:00Z`).toISOString().startsWith(v.slice(0, 10)),
    ),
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
  image: z.union([z.string(), z.array(z.string())]).optional(),
});

function nodes(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object") return [];
  const node = value as Record<string, unknown>;
  return [node, ...nodes(node["@graph"]), ...nodes(node.itemListElement), ...nodes(node.item)];
}

/** No description, quotes or third-party article text is reused. */
export function eventDraftsFromHtml(
  html: string,
  url: string,
  source: RegisteredSource,
  now = new Date(),
): DraftArticle[] {
  if (source.type !== "official" || !sameSourceOrigin(url, source.rss)) return [];
  const values: unknown[] = [];
  for (const match of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      values.push(...nodes(JSON.parse(match[1])));
    } catch {
      /* invalid block cannot confirm facts */
    }
  }
  const drafts: DraftArticle[] = [];
  const seen = new Set<string>();
  for (const value of values) {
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
    if (!parsed.success) continue;
    const event = parsed.data;
    // Unknown statuses are not silently treated as scheduled events.
    if (event.eventStatus && !/^https?:\/\/schema\.org\/EventScheduled$/.test(event.eventStatus))
      continue;
    const eventTime = Date.parse(event.startDate);
    if (eventTime < now.getTime() || eventTime > now.getTime() + 366 * 86_400_000) continue;
    if (sensitiveTopic(event.name)) continue;
    const country =
      typeof event.location.address.addressCountry === "string"
        ? event.location.address.addressCountry
        : event.location.address.addressCountry.name;
    const city = event.location.address.addressLocality;
    const title = `${event.name}: fecha y recinto en ${city}`;
    const lead = `${source.name} anuncia ${event.name} en ${event.location.name}, en ${city}, ${country}.`;
    const rawOffers = event.offers
      ? Array.isArray(event.offers)
        ? event.offers
        : [event.offers]
      : [];
    // Ticket links also require a reviewed origin; arbitrary links are omitted.
    const ticket = rawOffers.find((offer) => sameSourceOrigin(offer.url, source.rss))?.url;
    const image = typeof event.image === "string" ? event.image : event.image?.[0];
    const identity = `${url}#event=${encodeURIComponent(event.name)}&date=${encodeURIComponent(event.startDate)}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const htmlBody = [
      `<p>${escapeHtml(lead)}</p>`,
      `<h2>Fecha y lugar confirmados</h2>`,
      `<p>La fecha y hora anunciadas son ${escapeHtml(event.startDate)} (con el huso horario indicado por la fuente). El recinto es ${escapeHtml(event.location.name)} y la ciudad es ${escapeHtml(city)}, ${escapeHtml(country)}.</p>`,
      `<h2>Información para asistir</h2>`,
      ticket
        ? `<p>La fuente enlaza la <a href="${escapeHtml(ticket)}" rel="noopener" target="_blank">información de acceso al evento</a>. Consulta ese canal para conocer disponibilidad y condiciones.</p>`
        : `<p>Los datos verificados para esta nota son el nombre del evento, su fecha y su ubicación. Consulta el anuncio oficial para confirmar condiciones de acceso; esta nota no confirma precios ni disponibilidad de entradas.</p>`,
      `<p>Nota automática de Glamour &amp; Estilo elaborada a partir de datos estructurados de <a href="${escapeHtml(url)}" rel="noopener" target="_blank">${escapeHtml(source.name)}</a>. No es una reseña de asistencia al evento.</p>`,
    ].join("\n");
    drafts.push({
      type: "external",
      title,
      excerpt: lead.slice(0, 300),
      contentHtml: htmlBody,
      categorySlug: source.category,
      tags: ["Conciertos", city, country].filter((v) => v.length <= 40),
      coverImageUrl: image && publicHttpsUrl(image) ? image : "",
      coverImageAlt: event.name,
      fingerprintInput: identity,
      sourceName: source.name,
      sourceUrl: url,
      sourceType: "official",
      publicationMode: "official_brief",
      author: "Glamour & Estilo",
      evidence: { kind: "structured_event", url, checkedAt: now.toISOString() },
      imagePermission: source.imagePermission,
      reviewReason: !source.imagePermission || !image ? "imagen-autorizada-pendiente" : undefined,
    });
  }
  return drafts;
}
