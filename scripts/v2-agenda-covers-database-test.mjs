import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE ge_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text,image_url text,created_at timestamptz DEFAULT now(),starts_at timestamptz DEFAULT now()+interval '1 month',agenda_visible_until timestamptz,agenda_status text DEFAULT 'scheduled',agenda_fingerprint text);
INSERT INTO ge_events(title,image_url,agenda_fingerprint)VALUES('Doja Dallas','https://upload.wikimedia.org/wikipedia/commons/a/ab/Doja_Cat.jpg','a'),('Doja Houston','https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Doja_Cat.jpg/1280px-Doja_Cat.jpg','b');`);
const sql = await readFile("drizzle/migrations/0016_agenda_distinct_covers.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
const identities = (
  await db.query(
    `SELECT ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Beyonc%C3%A9_Test.jpg/640px-Beyonc%C3%A9_Test.jpg') a,ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/a/ab/Beyoncé_Test.jpg') b`,
  )
).rows[0];
assert.equal(identities.a, identities.b);
assert.equal(
  (
    await db.query(
      "SELECT ge_agenda_image_key('https://images.example.org/photo.jpg?id=42&w=800&utm_source=foo') k",
    )
  ).rows[0].k,
  "url:https://images.example.org/photo.jpg?id=42",
);
assert.equal(
  (
    await db.query(
      "SELECT ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/a/ab/Beyoncé_Test_(cropped).jpg') k",
    )
  ).rows[0].k,
  identities.b,
);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_events")).rows[0].n, 2);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_agenda_cover_registry")).rows[0].n, 1);
assert.equal(
  (await db.query("SELECT count(*)::int n FROM ge_agenda_cover_repair_queue(4)")).rows[0].n,
  1,
);
assert.equal(
  (
    await db.query(
      "SELECT ge_reserve_agenda_photo('c','https://upload.wikimedia.org/wikipedia/commons/a/ab/Doja_Cat.jpg',NULL) ok",
    )
  ).rows[0].ok,
  false,
);
assert.equal(
  (
    await db.query(
      "SELECT ge_reserve_agenda_photo('b','https://example.org/distinct.jpg',(SELECT id FROM ge_events WHERE agenda_fingerprint='b')) ok",
    )
  ).rows[0].ok,
  true,
);
await db.exec(
  "UPDATE ge_events SET image_url='https://example.org/distinct.jpg' WHERE agenda_fingerprint='b';",
);
assert.equal(
  (await db.query("SELECT count(*)::int n FROM ge_agenda_cover_repair_queue(4)")).rows[0].n,
  0,
);
await assert.rejects(
  db.exec(
    "INSERT INTO ge_events(title,image_url,agenda_fingerprint)VALUES('Duplicate','https://example.org/distinct.jpg','c');",
  ),
  /GE_AGENDA_COVER_DUPLICATE/,
);
await assert.rejects(
  db.exec("UPDATE ge_events SET image_url=NULL WHERE agenda_fingerprint='a';"),
  /GE_AGENDA_PHOTO_REQUIRED/,
);
await db.exec("UPDATE ge_events SET agenda_status='cancelled' WHERE agenda_fingerprint='a';");
await db.exec("SET ROLE anon;");
await assert.rejects(db.query("SELECT * FROM ge_agenda_cover_registry"), /permission denied/);
await assert.rejects(
  db.query("SELECT ge_reserve_agenda_photo('attack','https://example.org/x.jpg',NULL)"),
  /permission denied/,
);
console.log(
  "PASS: canonical Commons identity across encoded filenames and thumbnails, repeatable install, existing photos preserved, unique atomic ownership, private repair queue, duplicate-write rejection, no null covers, status updates unaffected.",
);
await db.close();
