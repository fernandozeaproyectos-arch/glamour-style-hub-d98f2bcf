// Run with PGLITE_MODULE pointing to an external, test-only PGlite installation.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE public.ge_articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text,created_at timestamptz DEFAULT now(),slug text UNIQUE);
CREATE TABLE public.ge_ingest_runs(ran_at timestamptz,items_seen integer,generated integer,target integer,errors text[]);
CREATE TABLE public.ge_config(key text,value text);
INSERT INTO public.ge_config VALUES('cron_secret','test-only-not-a-production-secret');
CREATE SCHEMA cron;
CREATE TABLE cron.job(jobid bigint,jobname text,schedule text,active boolean,command text);
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL) RETURNS void LANGUAGE sql AS $f$
 UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active) WHERE jobid=$1;$f$;
INSERT INTO cron.job VALUES(1,'v2-ingest','17 */4 * * *',true,'SELECT /api/public/hooks/ingest'),(2,'agenda','*/30 * * * *',true,'agenda-command');`);
const sql = await readFile("drizzle/migrations/0012_v2_publication_limits.sql", "utf8");
await db.exec("BEGIN;" + sql + "COMMIT;");
await db.exec("BEGIN;" + sql + "COMMIT;");
for (let i = 0; i < 5; i++)
  await db.query("INSERT INTO ge_articles(status,slug) VALUES('published',$1)", ["story-" + i]);
await assert.rejects(
  db.query("INSERT INTO ge_articles(status,slug) VALUES('published','sixth')"),
  /GE_PUBLICATION_LIMIT/,
);
assert.equal((await db.query("SELECT count(*)::int AS n FROM ge_articles")).rows[0].n, 5);
assert.equal((await db.query("SELECT count(*)::int AS n FROM ge_publication_slots")).rows[0].n, 5);
// Ignored upsert conflicts must not consume phantom publication slots.
await db.exec(
  "INSERT INTO ge_articles(status,slug) VALUES('published','story-0') ON CONFLICT DO NOTHING;",
);
assert.equal((await db.query("SELECT count(*)::int AS n FROM ge_publication_slots")).rows[0].n, 5);
await db.exec("DELETE FROM ge_articles WHERE slug='story-0';");
await assert.rejects(
  db.query("INSERT INTO ge_articles(status,slug) VALUES('published','replacement')"),
  /GE_PUBLICATION_LIMIT/,
);
await db.exec(
  "UPDATE ge_publication_slots SET published_at=clock_timestamp()-interval '31 minutes';",
);
await db.exec("INSERT INTO ge_articles(status,slug) VALUES('published','after-window');");
await db.exec(
  "INSERT INTO ge_publication_slots SELECT gen_random_uuid(),clock_timestamp()-interval '31 minutes' FROM generate_series(1,44);",
);
assert.equal((await db.query("SELECT count(*)::int AS n FROM ge_publication_slots")).rows[0].n, 50);
await assert.rejects(
  db.query("INSERT INTO ge_articles(status,slug) VALUES('published','fifty-first')"),
  /GE_PUBLICATION_LIMIT/,
);
await db.exec("SET ROLE authenticated;");
await assert.rejects(db.query("SELECT * FROM ge_publication_slots"), /permission denied/);
await db.exec("RESET ROLE;");
const schedule = await readFile("scripts/v2-ingest-schedule.sql", "utf8");
await db.exec(schedule);
await db.exec(schedule);
let jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobid")).rows;
assert.equal(jobs.length, 2);
assert.equal(jobs[0].schedule, "*/30 * * * *");
assert.match(jobs[0].command, /timeout_milliseconds := 240000/);
assert.equal(jobs[1].command, "agenda-command");
await db.exec(
  "INSERT INTO cron.job VALUES(3,'duplicate','* * * * *',true,'/api/public/hooks/ingest');",
);
await assert.rejects(db.exec(schedule), /exactamente una tarea/);
await db.exec("ROLLBACK;");
console.log(
  "PASS: atomic 5/30min and 50/Bogotá-day quotas, repeatable install, no duplicate-upsert slots, no deletion refunds, private ledger, idempotent single cron update, duplicate detection, unrelated jobs untouched.",
);
await db.close();
