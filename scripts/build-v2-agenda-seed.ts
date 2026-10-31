/** Rebuild the idempotent SQL inventory after the user updates the supplied catalog. */
import { readFile, writeFile } from "node:fs/promises";
import { inventory, norm, sourceSeeds } from "../src/lib/v2/agenda/catalog";
const quote = (v: string) => "'" + v.replace(/'/g, "''") + "'";
const venueRows = inventory.flatMap((city) =>
  city.venues.map((venue) =>
    [
      city.country,
      city.country_name,
      city.city,
      venue.name,
      norm(venue.name.replace(/\s*\([^)]*\)/g, "")),
      city.timezone,
      venue.status,
    ]
      .map(quote)
      .join(","),
  ),
);
const sources = sourceSeeds.map(([name, url, country, city, venue, timezone]) =>
  [name, url, country, city || null, venue || null, timezone]
    .map((v) => (v === null ? "NULL" : quote(v)))
    .join(","),
);
const sql = `-- 17 países, 50 ciudades, 304 recintos suministrados; no son verificaciones de cobertura.\nINSERT INTO public.ge_agenda_venues(country,country_name,city,name,venue_key,timezone,status) VALUES\n${venueRows.map((r) => "(" + r + ")").join(",\n")}\nON CONFLICT(country,city,venue_key) DO NOTHING;\n\n-- Targets configured for the first real check; no success is claimed at installation.\nINSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone) VALUES\n${sources.map((r) => "(" + r + ")").join(",\n")}\nON CONFLICT(url) DO NOTHING;\n`;
await writeFile("scripts/v2-agenda-inventory.sql", sql);
await writeFile(
  "scripts/v2-agenda-activate.sql",
  "BEGIN;\n" +
    (await readFile("drizzle/migrations/0013_v2_international_agenda.sql", "utf8")) +
    "\n" +
    sql +
    "\nCOMMIT;\n" +
    (await readFile("scripts/v2-agenda-schedule.sql", "utf8")),
);
const recovery =
  "-- Instalación de cupos + reactivación + solicitud inmediata. No elimina noticias.\nBEGIN;\n" +
  (await readFile("drizzle/migrations/0012_v2_publication_limits.sql", "utf8")) +
  "\n" +
  (await readFile("drizzle/migrations/0014_news_catchup_20261030.sql", "utf8")) +
  "\nCOMMIT;\n" +
  (await readFile("scripts/v2-rss-reactivate.sql", "utf8"));
await writeFile("scripts/v2-rss-recovery.sql", recovery);
await writeFile(
  "scripts/v2-automation-activate.sql",
  "-- ACTIVACIÓN 2.0: agenda independiente + recuperación del RSS de noticias.\n-- Ejecutar después de publicar la versión actual en Lovable.\n-- Máximo habitual 50/día; excepción autorizada de 65 solo el 30 de octubre de 2026 Bogotá. Reutiliza los secretos existentes.\n\n" +
    (await readFile("scripts/v2-agenda-activate.sql", "utf8")) +
    "\n\n" +
    recovery,
);
console.log(
  `Agenda: ${inventory.length} ciudades, ${venueRows.length} recintos y ${sources.length} fuentes configuradas.`,
);
