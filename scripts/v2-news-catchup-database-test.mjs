// Isolated PostgreSQL test: no production credentials or network access.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE public.ge_articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text,created_at timestamptz DEFAULT now());`);
await db.exec(
  "BEGIN;" +
    (await readFile("drizzle/migrations/0012_v2_publication_limits.sql", "utf8")) +
    "COMMIT;",
);
const sql = await readFile("drizzle/migrations/0014_news_catchup_20261030.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
for (const [at, expected] of [
  ["2026-10-30T04:59:59Z", 50],
  ["2026-10-30T05:00:00Z", 65],
  ["2026-10-31T04:59:59Z", 65],
  ["2026-10-31T05:00:00Z", 50],
  ["2027-10-30T12:00:00Z", 50],
]) {
  assert.equal(
    (await db.query("SELECT ge_news_daily_limit($1::timestamptz) n", [at])).rows[0].n,
    expected,
  );
}
// Only the clock is substituted in this test to exercise the actual trigger at both sides of midnight.
await db.exec(sql.replaceAll("clock_timestamp()", "TIMESTAMPTZ '2026-10-31T04:30:00Z'"));
await db.exec(
  "INSERT INTO ge_publication_slots SELECT gen_random_uuid(),'2026-10-30T06:00:00Z'::timestamptz FROM generate_series(1,60);",
);
for (let i = 0; i < 5; i++) await db.exec("INSERT INTO ge_articles(status) VALUES('published');");
await assert.rejects(
  db.exec("INSERT INTO ge_articles(status) VALUES('published');"),
  /GE_PUBLICATION_LIMIT/,
);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_publication_slots")).rows[0].n, 65);
await db.exec(sql.replaceAll("clock_timestamp()", "TIMESTAMPTZ '2026-10-31T06:00:00Z'"));
// Yesterday's 65 do not consume today's quota; today's 50 do exhaust it even outside the rolling window.
await db.exec("INSERT INTO ge_articles(status) VALUES('published');");
await db.exec(
  "UPDATE ge_publication_slots SET published_at='2026-10-31T05:01:00Z' WHERE published_at='2026-10-31T06:00:00Z';",
);
await db.exec(
  "INSERT INTO ge_publication_slots SELECT gen_random_uuid(),'2026-10-31T05:01:00Z'::timestamptz FROM generate_series(1,49);",
);
await assert.rejects(
  db.exec("INSERT INTO ge_articles(status) VALUES('published');"),
  /GE_PUBLICATION_LIMIT.*50/,
);
await db.exec("SET ROLE authenticated;");
await assert.rejects(db.query("SELECT ge_news_daily_limit(now())"), /permission denied/);
await db.exec("RESET ROLE;");
console.log(
  "PASS: dated exception allows exactly five over 60, expires at Bogotá midnight, restores 50, preserves history and private permissions.",
);
await db.close();
