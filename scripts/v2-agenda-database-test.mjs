import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE public.ge_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_url text UNIQUE,starts_at timestamptz,ends_at timestamptz);
CREATE TABLE public.ge_config(key text,value text);INSERT INTO ge_config VALUES('cron_secret','test-only-fixture');
CREATE TABLE public.articles(id integer);INSERT INTO articles VALUES(1);CREATE TABLE public.agenda_events(id integer);INSERT INTO agenda_events VALUES(1);
CREATE SCHEMA cron;CREATE TABLE cron.job(jobid bigserial PRIMARY KEY,jobname text UNIQUE,schedule text,active boolean,command text);
CREATE FUNCTION cron.schedule(job_name text,schedule text,command text) RETURNS bigint LANGUAGE sql AS $f$INSERT INTO cron.job(jobname,schedule,active,command)VALUES($1,$2,true,$3)RETURNING jobid;$f$;
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL) RETURNS void LANGUAGE sql AS $f$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1;$f$;
INSERT INTO cron.job(jobname,schedule,active,command)VALUES('v2-ingest','*/30 * * * *',true,'news-command'),('retired-agenda','*/30 * * * *',false,$cmd$SELECT 'https://glamouryestilo.com/api/public/hooks/agenda-cycle'$cmd$);`);
const migration = await readFile("drizzle/migrations/0013_v2_international_agenda.sql", "utf8");
const seed = await readFile("scripts/v2-agenda-inventory.sql", "utf8");
await db.exec("BEGIN;" + migration + seed + "COMMIT;");
await db.exec("BEGIN;" + migration + seed + "COMMIT;");
const counts = (
  await db.query(
    "SELECT count(*)::int venues,count(distinct country)::int countries,count(distinct(country,city))::int cities,count(*) FILTER(WHERE status='verified')::int verified FROM ge_agenda_venues",
  )
).rows[0];
assert.deepEqual(counts, { venues: 304, countries: 17, cities: 50, verified: 0 });
const run1 = "11111111-1111-4111-8111-111111111111",
  run2 = "22222222-2222-4222-8222-222222222222";
const first = await db.query("SELECT id FROM ge_claim_agenda_sources($1,24)", [run1]);
const second = await db.query("SELECT id FROM ge_claim_agenda_sources($1,24)", [run2]);
assert.equal(first.rows.length, 24);
assert.equal(second.rows.length, 2);
assert.equal(
  (await db.query("SELECT id FROM ge_claim_agenda_sources($1,24)", [run2])).rows.length,
  0,
);
assert.equal(new Set([...first.rows, ...second.rows].map((r) => r.id)).size, 26);
await db.query(
  "UPDATE ge_agenda_sources SET lease_until=clock_timestamp()-interval '1 minute' WHERE id=$1",
  [first.rows[0].id],
);
const reclaimed = await db.query("SELECT id FROM ge_claim_agenda_sources($1,1)", [run2]);
assert.equal(reclaimed.rows.length, 1);
const stale = await db.query(
  "UPDATE ge_agenda_sources SET lease_id=NULL WHERE id=$1 AND lease_id=$2 RETURNING id",
  [reclaimed.rows[0].id, run1],
);
assert.equal(stale.rows.length, 0);
await db.exec(
  "INSERT INTO ge_events(source_url,agenda_fingerprint)VALUES('https://venue.example.org/show','one'),('https://venue.example.org/show','two');",
);
await assert.rejects(
  db.exec(
    "INSERT INTO ge_events(source_url,agenda_fingerprint)VALUES('https://venue.example.org/show','one');",
  ),
  /duplicate key/,
);
await db.exec("SET ROLE authenticated;");
await assert.rejects(db.exec("SELECT * FROM ge_agenda_sources"), /permission denied/);
await assert.rejects(
  db.query("SELECT id FROM public.ge_claim_agenda_sources($1,1)", [run1]),
  /permission denied/,
);
await db.exec("RESET ROLE;");
const schedule = await readFile("scripts/v2-agenda-schedule.sql", "utf8");
await db.exec(schedule);
await db.exec(schedule);
const jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobid")).rows;
assert.equal(jobs.length, 3);
assert.equal(jobs[0].command, "news-command");
assert.equal(jobs[1].active, false);
assert.match(jobs[1].command, /agenda-cycle/);
assert.equal(jobs[2].jobname, "v2-agenda");
assert.equal(jobs[2].schedule, "*/30 * * * *");
const health = (await db.query("SELECT public.ge_agenda_schedule_status() AS health")).rows[0]
  .health;
assert.deepEqual(health, { jobs: 1, active: true, schedule: "*/30 * * * *" });
assert.equal("command" in health, false);
assert.equal((await db.query("SELECT count(*)::int n FROM articles")).rows[0].n, 1);
assert.equal((await db.query("SELECT count(*)::int n FROM agenda_events")).rows[0].n, 1);
console.log(
  "PASS: 304 venues / 50 cities / 17 countries retained; seed idempotence; exclusive source leases and expiry; stale releases refused; multiple performances per official URL; fingerprint deduplication; private source data; one half-hour agenda job; news and retired backup untouched.",
);
await db.close();
