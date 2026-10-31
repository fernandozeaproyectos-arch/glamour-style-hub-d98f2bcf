import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
CREATE TABLE ge_articles(id uuid PRIMARY KEY);CREATE TABLE ge_config(key text PRIMARY KEY,value text);
INSERT INTO ge_config VALUES('cron_secret','test-only');CREATE SCHEMA storage;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE SCHEMA cron;CREATE TABLE cron.job(jobid bigserial PRIMARY KEY,jobname text UNIQUE,schedule text,command text,active boolean);
CREATE FUNCTION cron.schedule(job_name text,schedule text,command text)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO cron.job(jobname,schedule,command,active)VALUES($1,$2,$3,true)RETURNING jobid;$f$;
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL)RETURNS void LANGUAGE sql AS $f$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1;$f$;
INSERT INTO cron.job(jobname,schedule,command,active)VALUES('v2-agenda','*/30 * * * *','agenda',true),('v2-ingest','*/30 * * * *','news',true),('instagram-cycle','* * * * *','legacy-instagram',true);`);
const sql = await readFile("drizzle/migrations/0015_v2_instagram.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
const schedule = await readFile("scripts/v2-instagram-activate.sql", "utf8");
await db.exec(schedule);
await db.exec(schedule);
const jobs = (await db.query("SELECT jobname,schedule,active FROM cron.job ORDER BY jobname")).rows;
assert.equal(jobs.find((j) => j.jobname === "v2-instagram").schedule, "0 */2 * * *");
assert.equal(jobs.find((j) => j.jobname === "instagram-cycle").active, false);
assert.equal(jobs.find((j) => j.jobname === "v2-agenda").active, true);
assert.equal(jobs.find((j) => j.jobname === "v2-ingest").active, true);
assert.equal(
  (await db.query("SELECT value FROM ge_config WHERE key='instagram_enabled'")).rows[0].value,
  "false",
);
assert.equal(
  (await db.query("SELECT ge_claim_instagram_edition(gen_random_uuid()) claimed")).rows[0].claimed,
  true,
);
assert.equal(
  (await db.query("SELECT ge_claim_instagram_edition(gen_random_uuid()) claimed")).rows[0].claimed,
  false,
);
await db.exec("UPDATE ge_instagram_control SET lease_until=now()-interval '1 minute';");
assert.equal(
  (await db.query("SELECT ge_claim_instagram_edition(gen_random_uuid()) claimed")).rows[0].claimed,
  false,
);
const aligned = (
  await db.query(
    "SELECT extract(minute FROM next_due_at)::int m,extract(second FROM next_due_at)::int s FROM ge_instagram_control",
  )
).rows[0];
assert.equal(aligned.m, 0);
assert.equal(aligned.s, 0);
await db.exec("SET ROLE authenticated;");
await assert.rejects(db.query("SELECT * FROM ge_instagram_jobs"), /permission denied/);
await assert.rejects(
  db.query("SELECT ge_claim_instagram_edition(gen_random_uuid())"),
  /permission denied/,
);
console.log(
  "PASS: private ledger and claims, one two-hour job, no drift-induced skipped editions, legacy Instagram paused, news/agenda preserved, repeatable install, publishing disabled until OAuth.",
);
await db.close();
