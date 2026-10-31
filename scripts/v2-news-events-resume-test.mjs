import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`CREATE SCHEMA cron;CREATE SCHEMA net;
CREATE TABLE ge_config(key text PRIMARY KEY,value text,updated_at timestamptz DEFAULT now());
INSERT INTO ge_config VALUES('cron_secret','fixture-secret',now());
CREATE TABLE ge_agenda_sources(enabled boolean);INSERT INTO ge_agenda_sources VALUES(false),(true);
CREATE TABLE cron.job(jobid bigserial PRIMARY KEY,jobname text UNIQUE,schedule text,command text,active boolean);
CREATE FUNCTION cron.schedule(job_name text,schedule text,command text)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO cron.job(jobname,schedule,command,active)VALUES($1,$2,$3,true)RETURNING jobid;$f$;
CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL)RETURNS void LANGUAGE sql AS $f$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active)WHERE jobid=$1;$f$;
CREATE TABLE net.requests(id bigserial PRIMARY KEY,url text,headers jsonb,body jsonb);
CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)RETURNS bigint LANGUAGE sql AS $f$INSERT INTO net.requests(url,headers,body)VALUES($1,$2,$3)RETURNING id;$f$;
INSERT INTO cron.job(jobname,schedule,command,active)VALUES
 ('v2-ingest','17 */4 * * *','old-news-command',true),
 ('v2-agenda','*/30 * * * *','old-agenda-command',false),
 ('news-duplicate','* * * * *',$c$SELECT 'https://glamouryestilo.com/api/public/hooks/ingest'$c$,true),
 ('agenda-duplicate','* * * * *',$c$SELECT 'https://glamouryestilo.com/api/public/hooks/agenda?secret=fixture'$c$,true),
 ('v2-instagram','0 */2 * * *','instagram-unchanged',true),
 ('old-agenda','*/30 * * * *',$c$SELECT 'https://glamouryestilo.com/api/public/hooks/agenda-cycle'$c$,true);`);
const sql = await readFile("scripts/v2-news-events-resume.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
const jobs = (await db.query("SELECT * FROM cron.job")).rows;
for (const name of ["v2-ingest", "v2-agenda"]) {
  const job = jobs.find((j) => j.jobname === name);
  assert.equal(job.active, true);
  assert.equal(job.schedule, "*/30 * * * *");
  assert.match(job.command, /timeout_milliseconds := 240000/);
}
for (const name of ["news-duplicate", "agenda-duplicate"])
  assert.equal(jobs.find((j) => j.jobname === name).active, false);
assert.equal(jobs.find((j) => j.jobname === "v2-instagram").command, "instagram-unchanged");
assert.equal(jobs.find((j) => j.jobname === "old-agenda").active, true);
assert.equal((await db.query("SELECT count(*)::int n FROM net.requests")).rows[0].n, 4);
assert.equal(
  (await db.query("SELECT count(*)::int n FROM ge_agenda_sources WHERE NOT enabled")).rows[0].n,
  1,
);
await db.exec(
  "DELETE FROM cron.job WHERE jobname IN ('v2-ingest','v2-agenda','news-duplicate','agenda-duplicate');",
);
await db.exec(sql);
assert.equal(
  (
    await db.query(
      "SELECT count(*)::int n FROM cron.job WHERE jobname IN ('v2-ingest','v2-agenda')",
    )
  ).rows[0].n,
  2,
);
await db.exec(`CREATE TABLE ge_articles(status text,created_at timestamptz);CREATE TABLE ge_events(created_at timestamptz);
CREATE TABLE ge_ingest_runs(ran_at timestamptz,items_seen integer,generated integer,target integer,errors text[]);
CREATE TABLE ge_agenda_runs(started_at timestamptz,finished_at timestamptz,status text,report jsonb);
CREATE TABLE net._http_response(id bigint,status_code integer,timed_out boolean,error_msg text,content text);`);
const checks = await db.query(await readFile("scripts/v2-news-events-check.sql", "utf8"));
assert.equal(checks.rows[0].estado_automatizacion.programacion.length, 2);
assert.ok(!JSON.stringify(checks.rows).includes("fixture-secret"));
console.log(
  "PASS: four-hour news corrected, both half-hour jobs enabled, duplicates stopped, two immediate requests, no end date, idempotent creation, paused sources and Instagram preserved; diagnostics contain no secrets.",
);
await db.close();
