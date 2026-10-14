// An isolated real PostgreSQL engine; never connects to production.
const { PGlite } = await import(process.env.AGENDA_TEST_PGLITE_MODULE ?? "@electric-sql/pglite");
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`
 CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; CREATE SCHEMA storage;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('request.jwt.claim.role',true)$$;
 CREATE FUNCTION public.has_role(id uuid,r text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT id='11111111-1111-4111-8111-111111111111'::uuid AND r='admin'$$;
 GRANT USAGE ON SCHEMA auth,storage TO authenticated,anon,service_role;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon,service_role;
 CREATE POLICY old_broad_policy ON storage.objects FOR ALL TO anon,authenticated USING(true) WITH CHECK(true);
 CREATE TABLE articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text,published_at timestamptz DEFAULT now(),is_published boolean DEFAULT false,cover_image_url text);
 CREATE TABLE agenda_venues(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),is_verified boolean);
 CREATE TABLE agenda_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),venue_id uuid REFERENCES agenda_venues(id),verified_at timestamptz DEFAULT now(),is_published boolean DEFAULT false,image_url text);
`);
const sql = await readFile("scripts/covers-install.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
await db.exec(await readFile("scripts/covers-priority.sql", "utf8"));
assert.equal(
  (await db.query("SELECT public FROM storage.buckets WHERE id='managed-covers'")).rows[0].public,
  false,
);
const art = (
  await db.query(
    "INSERT INTO articles(title,is_published,cover_image_url) VALUES('fixture',true,'https://upload.wikimedia.org/wikipedia/commons/0/00/Timbiriche.jpg') RETURNING id",
  )
).rows[0].id;
assert.equal((await db.query("SELECT count(*)::int n FROM cover_jobs")).rows[0].n, 1);
const venue = (await db.query("INSERT INTO agenda_venues(is_verified) VALUES(true) RETURNING id"))
  .rows[0].id;
const event = (
  await db.query("INSERT INTO agenda_events(venue_id,is_published) VALUES($1,true) RETURNING id", [
    venue,
  ])
).rows[0].id;
assert.equal((await db.query("SELECT count(*)::int n FROM cover_jobs")).rows[0].n, 2);
await db.exec(
  "SET ROLE authenticated; SET request.jwt.claim.sub='22222222-2222-4222-8222-222222222222';SET request.jwt.claim.role='authenticated'",
);
assert.equal((await db.query("SELECT count(*)::int n FROM cover_jobs")).rows[0].n, 0);
await assert.rejects(db.query("SELECT * FROM claim_cover_jobs(4)"), /admin required/);
await assert.rejects(
  db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('managed-covers','bad.jpg')"),
  /row-level security/,
);
await db.exec(
  "RESET ROLE;SET request.jwt.claim.sub='11111111-1111-4111-8111-111111111111';SET ROLE authenticated",
);
assert.equal((await db.query("SELECT * FROM claim_cover_jobs(1)")).rows.length, 1);
assert.equal((await db.query("SELECT * FROM claim_cover_jobs(1)")).rows.length, 1);
assert.equal((await db.query("SELECT * FROM claim_cover_jobs(1)")).rows.length, 0);
await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('managed-covers','admin.jpg')");
await db.exec("RESET ROLE");
const hash = "a".repeat(64),
  url = "https://glamouryestilo.com/api/public/covers/" + hash;
await db.query("UPDATE articles SET cover_image_url=$1 WHERE id=$2", [url, art]);
assert.equal(
  (await db.query("SELECT cover_is_published($1) visible", [hash])).rows[0].visible,
  true,
);
await db.query("UPDATE articles SET is_published=false WHERE id=$1", [art]);
assert.equal(
  (await db.query("SELECT cover_is_published($1) visible", [hash])).rows[0].visible,
  false,
);
await db.query("UPDATE agenda_events SET image_url=$1 WHERE id=$2", [url, event]);
assert.equal(
  (await db.query("SELECT cover_is_published($1) visible", [hash])).rows[0].visible,
  true,
);
await db.query("UPDATE agenda_venues SET is_verified=false WHERE id=$1", [venue]);
assert.equal(
  (await db.query("SELECT cover_is_published($1) visible", [hash])).rows[0].visible,
  false,
);
await db.exec("SET request.jwt.claim.sub=''; SET request.jwt.claim.role='anon'; SET ROLE anon");
await assert.rejects(db.query("SELECT * FROM cover_jobs"), /permission denied/);
await assert.rejects(db.query("SELECT * FROM cover_assets"), /permission denied/);
assert.equal((await db.query("SELECT count(*)::int n FROM storage.objects")).rows[0].n, 0);
await assert.rejects(db.query("SELECT cover_is_published($1)", [hash]), /permission denied/);
await db.exec("RESET ROLE");
// Changing a legacy image queues just that record; unchanged updates don't continually reset leases.
await db.query(
  "UPDATE articles SET is_published=true,cover_image_url='https://upload.wikimedia.org/wikipedia/commons/a/ad/Timbiriche.jpg' WHERE id=$1",
  [art],
);
assert.equal(
  (await db.query("SELECT status FROM cover_jobs WHERE entity_id=$1", [art])).rows[0].status,
  "pending",
);
await db.query("UPDATE cover_jobs SET status='needs_review' WHERE entity_id=$1", [art]);
await db.query("UPDATE articles SET title='edited title' WHERE id=$1", [art]);
assert.equal(
  (await db.query("SELECT status FROM cover_jobs WHERE entity_id=$1", [art])).rows[0].status,
  "needs_review",
);
// Urgent recent news and agenda precede the historical archive.
await db.exec("UPDATE cover_jobs SET status='ready'; SET request.jwt.claim.role='service_role'");
const historical = (
  await db.query(
    "INSERT INTO articles(title,published_at,is_published,cover_image_url) VALUES('archive','2000-01-01',true,'https://example.org/old.jpg') RETURNING id",
  )
).rows[0].id;
const recent = (
  await db.query(
    "INSERT INTO articles(title,published_at,is_published,cover_image_url) VALUES('recent',now(),true,'https://example.org/recent.jpg') RETURNING id",
  )
).rows[0].id;
const agenda = (
  await db.query("INSERT INTO agenda_events(venue_id,is_published) VALUES($1,true) RETURNING id", [
    venue,
  ])
).rows[0].id;
assert.equal(
  (await db.query("SELECT entity_id FROM claim_cover_jobs(1)")).rows[0].entity_id,
  recent,
);
assert.equal(
  (await db.query("SELECT entity_id FROM claim_cover_jobs(1)")).rows[0].entity_id,
  agenda,
);
assert.equal(
  (await db.query("SELECT entity_id FROM claim_cover_jobs(1)")).rows[0].entity_id,
  historical,
);
console.log(
  "PASS: repeatable migration, durable queue/leases, private storage, admin-only writes and public visibility bound to published records.",
);
await db.close();
