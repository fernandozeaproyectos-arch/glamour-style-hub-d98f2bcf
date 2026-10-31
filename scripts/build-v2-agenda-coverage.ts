import { readFile, writeFile } from "node:fs/promises";
import websites from "../src/lib/v2/agenda/venue-websites.json";
const quote = (value: string) => "'" + value.replace(/'/g, "''") + "'";
const known = websites
  .map((v) => {
    const clean = v.name.replace(/\s*\([^)]*\)/g, "").trim();
    return `INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES(${[v.name, v.url, v.country, v.city, clean, v.timezone].map(quote).join(",")}) ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website=${quote(v.url)},discovery_evidence_url=${quote(v.evidenceUrl)},
 discovery_checked_at=${quote(v.checkedAt)}::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url=${quote(v.url)} AND v.country=${quote(v.country)} AND v.city=${quote(v.city)} AND v.name=${quote(v.name)};`;
  })
  .join("\n");
const sql = `-- AGENDA INTERNACIONAL: inventario completo, búsqueda de fuentes y cobertura por recinto.
-- Ejecutar completo en el SQL Editor del proyecto 2.0. No borra eventos ni cambia cron/news/Instagram.
-- Los sitios proceden de metadata pública de identidad; se validarán como fuentes al leerlos.
BEGIN;
${await readFile("drizzle/migrations/0013_v2_international_agenda.sql", "utf8")}
${await readFile("drizzle/migrations/0016_agenda_distinct_covers.sql", "utf8")}
${await readFile("drizzle/migrations/0017_agenda_venue_discovery.sql", "utf8")}
${await readFile("scripts/v2-agenda-inventory.sql", "utf8")}
${known}
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT count(*) AS recintos,count(distinct country) AS paises,count(distinct(country,city)) AS ciudades,
 count(*) FILTER(WHERE discovery_source_id IS NOT NULL) AS con_fuente_enlazada,
 count(*) FILTER(WHERE discovery_source_id IS NULL AND status<>'inactive') AS pendientes_busqueda
FROM public.ge_agenda_venues;
SELECT public.ge_agenda_schedule_status() AS tarea_agenda;
-- Cada recinto permanece visible en la auditoría, incluidos los que siguen sin eventos.
SELECT value->>'country_name' AS pais,value->>'city' AS ciudad,value->>'name' AS recinto,
 (value->>'events')::int AS eventos_proximos,value->>'discovery_state' AS estado,
 coalesce(value->>'discovery_error',value->>'source_last_error') AS pendiente
FROM jsonb_array_elements(public.ge_agenda_coverage_status()) ORDER BY pais,ciudad,recinto;
`;
await writeFile("scripts/v2-agenda-zones-install.sql", sql);
console.log(
  `Complete installer built; ${websites.length} identity-checked website targets, existing configured sources retained.`,
);
