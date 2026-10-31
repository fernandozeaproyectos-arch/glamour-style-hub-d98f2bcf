import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE ge_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text,image_url text,created_at timestamptz DEFAULT now(),starts_at timestamptz DEFAULT now()+interval '1 month',agenda_visible_until timestamptz,agenda_status text DEFAULT 'scheduled',agenda_fingerprint text);
INSERT INTO ge_events(title,image_url,agenda_fingerprint)VALUES('Doja Dallas','https://example.org/cover.jpg','a'),('Doja Houston','https://example.org/cover.jpg','b');`);
const recovery = await readFile("scripts/v2-agenda-covers-prerequisites.sql", "utf8");
await db.exec(recovery);
await db.exec(recovery);
await db.exec(await readFile("drizzle/migrations/0016_agenda_distinct_covers.sql", "utf8"));
await db.exec("DROP TABLE ge_agenda_cover_reviews;");
await assert.rejects(
  db.query("SELECT * FROM ge_agenda_cover_repair_queue(4)"),
  /ge_agenda_cover_reviews.*does not exist/,
);
await db.exec(recovery);
assert.equal(
  (await db.query("SELECT count(*)::int n FROM ge_agenda_cover_repair_queue(4)")).rows[0].n,
  1,
);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_events")).rows[0].n, 2);
await db.exec("SET ROLE anon;");
await assert.rejects(db.query("SELECT * FROM ge_agenda_cover_reviews"), /permission denied/);
await db.exec("RESET ROLE;");
console.log(
  "PASS: reproduces missing cover_reviews, recovery restores queue without changing events, supports fresh/repeated installation and preserves private permissions.",
);
await db.close();
