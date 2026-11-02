/** Read-only audit of configured official targets. Never inserts events or changes cron. */
import { writeFile } from "node:fs/promises";
import websites from "../src/lib/v2/agenda/venue-websites.json";
import { sourceSeeds, type AgendaSource } from "../src/lib/v2/agenda/catalog";
import { collectAgendaSource } from "../src/lib/v2/agenda/collect.server";

const output = process.argv[2] || "/tmp/agenda-source-audit.json";
const country = process.argv[3];
const targets: AgendaSource[] = [
  ...sourceSeeds.map(([name, url, country, city, venue, timezone]) => ({
    name,
    url,
    country,
    city: city || null,
    venue: venue || null,
    timezone,
  })),
  ...websites.map((v) => ({
    name: v.name,
    url: v.url,
    country: v.country,
    city: v.verifiedCity || v.city,
    venue: v.name.replace(/\s*\([^)]*\)/g, "").trim(),
    timezone: v.timezone,
  })),
]
  .filter((v, i, all) => all.findIndex((s) => s.url === v.url) === i)
  .filter((v) => !country || v.country === country)
  .sort((a, b) => Number(b.country === "MX") - Number(a.country === "MX"))
  .map((v, i) => ({
    ...v,
    id: "readonly-" + i,
    format: "auto",
    enabled: true,
    cursor: 0,
    failures: 0,
  }));

const rows: unknown[] = [];
let index = 0;
// Serialise output writes as well as bounding outbound work.
let saving = Promise.resolve();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (index < targets.length) {
      const source = targets[index++];
      let result: unknown;
      try {
        result = await collectAgendaSource(source, Date.now() + 40000);
      } catch (e) {
        result = { error: e instanceof Error ? e.message : String(e) };
      }
      rows.push({ source, checkedAt: new Date().toISOString(), result });
      const snapshot = JSON.stringify(rows, null, 2);
      saving = saving.then(() => writeFile(output, snapshot));
      await saving;
      const r = result as { candidates?: unknown[]; error?: string; issues?: string[] };
      console.log(
        JSON.stringify({
          country: source.country,
          name: source.name,
          candidates: r.candidates?.length || 0,
          error: r.error || null,
          issues: r.issues || [],
        }),
      );
    }
  }),
);
console.log(JSON.stringify({ output, checked: rows.length }));
