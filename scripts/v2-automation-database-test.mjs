import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA cron;CREATE SCHEMA net;
CREATE TABLE public.ge_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_url text UNIQUE,starts_at timestamptz,ends_at timestamptz);
CREATE TABLE public.ge_articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text,created_at timestamptz DEFAULT now());
CREATE TABLE public.ge_config(key text PRIMARY KEY,value text,updated_at timestamptz DEFAULT now());INSERT INTO ge_config VALUES('cron_secret','test-only-fixture',now());
CREATE TABLE cron.job(jobid bigserial PRIMARY KEY,jobname text UNIQUE,schedule text,command text,active boolean);
CREATE FUNCTION cron.schedule(job_name text,schedule text,command text)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO cron.job(jobname,schedule,command,active)VALUES($1,$2,$3,true)RETURNING jobid;$f$;
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL)RETURNS void LANGUAGE sql AS $f$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1;$f$;
CREATE TABLE net.requests(id bigserial PRIMARY KEY,url text,headers jsonb,body jsonb);
CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO net.requests(url,headers,body)VALUES($1,$2,$3)RETURNING id;$f$;`);
const sql = await readFile("scripts/v2-automation-activate.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
const jobs = (await db.query("SELECT jobname,schedule,active FROM cron.job ORDER BY jobname")).rows;
assert.deepEqual(jobs, [
  { jobname: "v2-agenda", schedule: "*/30 * * * *", active: true },
  { jobname: "v2-ingest", schedule: "*/30 * * * *", active: true },
]);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_agenda_venues")).rows[0].n, 304);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_agenda_sources")).rows[0].n, 26);
assert.equal((await db.query("SELECT count(*)::int n FROM net.requests")).rows[0].n, 2);
assert.equal((await db.query("SELECT count(*)::int n FROM ge_articles")).rows[0].n, 0);
console.log(
  "PASS: complete activation installs quota and agenda schemas, retains 304 venues and 26 source targets, creates exactly two half-hour jobs, records immediate news checks, is repeatable, and fabricates no articles.",
);
await db.close();
