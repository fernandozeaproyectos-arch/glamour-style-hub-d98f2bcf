import websites from "./venue-websites.json";
import type { AgendaDb } from "./db.server";
import { norm } from "./catalog";
import { metroCity } from "./location";

type Website = (typeof websites)[number];
type Configured = {
  url: string;
  country: string;
  city: string | null;
  venue: string | null;
  enabled?: boolean;
};
const venueName = (s: string) => norm(s.replace(/\s*\([^)]*\)/g, ""));
/** Metadata identifies a consultation target, never a working feed or a verified event. */
export function missingCatalogSources(configured: Configured[], catalog: Website[] = websites) {
  const planned: Configured[] = [...configured];
  return catalog.filter((v) => {
    const present = planned.some(
      (s) =>
        s.url === v.url ||
        (s.country === v.country &&
          s.city &&
          metroCity(v.country, s.city) === metroCity(v.country, v.city) &&
          venueName(s.venue || "") === venueName(v.name)),
    );
    if (!present) planned.push({ ...v, venue: v.name });
    return !present;
  });
}
/** Add new catalogue targets after deployment without resetting pauses, errors, leases or cursors. */
export async function registerCatalogSources(db: AgendaDb) {
  const report = { added: 0, errors: [] as string[] };
  const existing = await db.from("ge_agenda_sources").select("url,country,city,venue");
  if (existing.error) {
    report.errors.push(`catalog-source-read-${existing.error.code}`);
    return report;
  }
  const missing = missingCatalogSources(existing.data || []);
  if (!missing.length) return report;
  const added = await db
    .from("ge_agenda_sources")
    .upsert(
      missing.map((v) => ({
        name: v.name,
        url: v.url,
        country: v.country,
        city: v.verifiedCity || v.city,
        venue: v.name.replace(/\s*\([^)]*\)/g, "").trim(),
        timezone: v.timezone,
        format: "auto" as const,
        enabled: true,
      })),
      { onConflict: "url", ignoreDuplicates: true },
    )
    .select("id");
  if (added.error) report.errors.push(`catalog-source-store-${added.error.code}`);
  else report.added = added.data?.length || 0;
  return report;
}
