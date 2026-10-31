/** Read-only discovery: query public venue metadata; never write the production DB. */
import { readFile, writeFile } from "node:fs/promises";
import { inventory } from "../src/lib/v2/agenda/catalog";
import { discoverVenueWebsite, type VenueWebsite } from "../src/lib/v2/agenda/discover.server";

type Row = {
  country: string;
  city: string;
  name: string;
  timezone: string;
  result: VenueWebsite | null;
  error: string | null;
  checkedAt: string;
};
const path = process.argv[2] || "/tmp/glamour-venue-discovery.json";
const limit = Number(process.argv[3] || 1000);
let rows: Row[] = [];
try {
  rows = JSON.parse(await readFile(path, "utf8"));
} catch {
  /* new audit */
}
const keys = new Set(rows.map((r) => [r.country, r.city, r.name].join("|")));
const venues = inventory
  .flatMap((c) =>
    c.venues
      .filter((v) => v.status !== "inactive")
      .map((v) => ({
        country: c.country,
        city: c.city,
        name: v.name,
        timezone: c.timezone,
      })),
  )
  .filter((v) => !keys.has([v.country, v.city, v.name].join("|")))
  .slice(0, limit);
let index = 0;
let stopped = false;
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (index < venues.length && !stopped) {
      const venue = venues[index++];
      let result: VenueWebsite | null = null,
        error: string | null = null;
      try {
        result = await discoverVenueWebsite(venue, Date.now() + 25000);
      } catch (e) {
        error = String(e);
        if (/http-429|provider-cooldown/.test(error)) stopped = true;
      }
      rows.push({
        ...venue,
        result,
        error: result ? null : error || "official-website-identity-or-city-not-confirmed",
        checkedAt: new Date().toISOString(),
      });
      await writeFile(path, JSON.stringify(rows, null, 2));
      if (rows.length % 15 === 0 || index >= venues.length)
        console.log(
          JSON.stringify({ checked: rows.length, linked: rows.filter((r) => r.result).length }),
        );
    }
  }),
);
console.log(
  JSON.stringify({
    file: path,
    checked: rows.length,
    linked: rows.filter((r) => r.result).length,
    errors: rows.filter((r) => r.error?.startsWith("Error")).length,
  }),
);
