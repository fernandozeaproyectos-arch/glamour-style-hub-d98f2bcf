import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE ge_events(id uuid PRIMARY KEY,title text,image_url text,created_at timestamptz,starts_at timestamptz,agenda_fingerprint text,
agenda_visible_until timestamptz,agenda_status text DEFAULT 'scheduled',agenda_image_credit text,agenda_image_license text,agenda_image_source text,agenda_image_caption text);`);
const snapshot = JSON.parse(
  await readFile("scripts/fixtures/agenda-cover-snapshot-20261031.json", "utf8"),
);
await db.query(
  `INSERT INTO ge_events(id,title,image_url,created_at,starts_at,agenda_fingerprint) SELECT id,title,image_url,created_at,starts_at,agenda_fingerprint FROM jsonb_to_recordset($1::jsonb)AS x(id uuid,title text,image_url text,created_at timestamptz,starts_at timestamptz,agenda_fingerprint text)`,
  [JSON.stringify(snapshot)],
);
const sql = await readFile("scripts/v2-agenda-distinct-covers-install.sql", "utf8");
await db.exec(sql);
let rows = (await db.query("SELECT * FROM ge_events")).rows;
assert.equal(rows.length, 42);
assert.equal(
  rows.filter((r) => r.image_url !== snapshot.find((s) => s.id === r.id).image_url).length,
  12,
);
assert.equal(
  (await db.query("SELECT count(DISTINCT ge_agenda_image_key(image_url))::int n FROM ge_events"))
    .rows[0].n,
  42,
);
for (const row of rows) {
  const prior = snapshot.find((s) => s.id === row.id);
  assert.equal(row.title, prior.title);
  assert.equal(new Date(row.starts_at).toISOString(), new Date(prior.starts_at).toISOString());
  if (row.image_url !== prior.image_url) {
    assert.ok(row.agenda_image_license);
    assert.ok(row.agenda_image_credit);
  }
}
await db.exec(sql);
rows = (await db.query("SELECT * FROM ge_events")).rows;
assert.equal(rows.length, 42);
assert.equal(
  (await db.query("SELECT count(DISTINCT ge_agenda_image_key(image_url))::int n FROM ge_events"))
    .rows[0].n,
  42,
);
console.log(
  "PASS: production snapshot retains 42 events with 42 distinct image identities after exactly 12 verified replacements; licenses and credits retained, event titles/dates untouched, repeatable migration and guarded backfill.",
);
await db.close();
