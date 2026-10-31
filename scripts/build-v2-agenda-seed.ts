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
console.log(
  `Agenda: ${inventory.length} ciudades, ${venueRows.length} recintos y ${sources.length} fuentes configuradas.`,
);
