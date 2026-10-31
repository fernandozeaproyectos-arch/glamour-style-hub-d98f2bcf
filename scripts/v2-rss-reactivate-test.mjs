import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE SCHEMA cron;CREATE SCHEMA net;
CREATE TABLE public.ge_config(key text PRIMARY KEY,value text,updated_at timestamptz DEFAULT now());INSERT INTO ge_config VALUES('cron_secret','test-only-fixture',now());
CREATE TABLE public.ge_articles(status text,created_at timestamptz DEFAULT now());
CREATE TABLE cron.job(jobid bigserial PRIMARY KEY,jobname text UNIQUE,schedule text,command text,active boolean);
CREATE FUNCTION cron.schedule(job_name text,schedule text,command text)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO cron.job(jobname,schedule,command,active)VALUES($1,$2,$3,true)RETURNING jobid;$f$;
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL)RETURNS void LANGUAGE sql AS $f$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1;$f$;
CREATE TABLE net.requests(id bigserial PRIMARY KEY,url text,headers jsonb,body jsonb);
CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO net.requests(url,headers,body)VALUES($1,$2,$3)RETURNING id;$f$;
INSERT INTO cron.job(jobname,schedule,command,active)VALUES('agenda','*/30 * * * *','agenda-unchanged',true),('old-v1','* * * * *','/api/public/hooks/editorial-cycle',false);`);
const sql = await readFile("scripts/v2-rss-reactivate.sql", "utf8");
await db.exec(sql);
let jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobid")).rows;
assert.equal(jobs.length, 3);
assert.equal(jobs[2].active, true);
assert.equal(jobs[2].schedule, "*/30 * * * *");
await db.exec(
  "UPDATE cron.job SET active=false WHERE jobname='v2-ingest';INSERT INTO cron.job(jobname,schedule,command,active)VALUES('duplicate','* * * * *',$cmd$SELECT 'https://glamouryestilo.com/api/public/hooks/ingest'$cmd$,true);",
);
await db.exec(sql);
jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobid")).rows;
assert.equal(jobs.length, 4);
assert.equal(jobs[2].active, true);
assert.equal(jobs[3].active, false);
assert.equal(jobs[0].command, "agenda-unchanged");
assert.equal(jobs[1].active, false);
assert.equal((await db.query("SELECT count(*)::int n FROM net.requests")).rows[0].n, 2);
assert.equal(
  (await db.query("SELECT value FROM ge_config WHERE key='rss_reactivation_request_id'")).rows[0]
    .value,
  "2",
);
console.log(
  "PASS: missing job created, paused job reactivated, cadence 30min, duplicates disabled without deletion, immediate request recorded, agenda and retired jobs unchanged.",
);
await db.close();
