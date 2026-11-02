import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
await db.exec(`
CREATE TABLE ge_config(key text PRIMARY KEY,value text);
INSERT INTO ge_config VALUES('cron_secret','fixture-private-only');
CREATE TABLE ge_agenda_sources(id text PRIMARY KEY,enabled boolean,failures integer,next_check_at timestamptz,lease_until timestamptz);
INSERT INTO ge_agenda_sources VALUES
 ('healthy',true,0,now()+interval '30 minutes',NULL),
 ('backoff',true,4,now()+interval '8 hours',NULL),
 ('leased',true,0,now()+interval '30 minutes',now()+interval '5 minutes'),
 ('paused',false,0,now()+interval '30 minutes',NULL);
CREATE SCHEMA cron;CREATE TABLE cron.job(jobname text,schedule text,active boolean);
INSERT INTO cron.job VALUES('v2-agenda','*/30 * * * *',true),('v2-ingest','*/30 * * * *',true),('v2-instagram','0 */2 * * *',true);
CREATE SCHEMA net;CREATE TABLE net.requests(id bigserial PRIMARY KEY,url text,headers jsonb,body jsonb,timeout_milliseconds integer);
CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) RETURNS bigint LANGUAGE sql AS $f$
 INSERT INTO net.requests(url,headers,body,timeout_milliseconds) VALUES($1,$2,$3,$4) RETURNING id;
$f$;
`);
const sql = await readFile("scripts/v2-agenda-run-now.sql", "utf8");
const sourceSnapshot = (await db.query("SELECT * FROM ge_agenda_sources ORDER BY id")).rows;
const jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobname")).rows;
const result = await db.exec(sql);
assert.equal(JSON.stringify(result).includes("fixture-private-only"), false);
const sources = (
  await db.query("SELECT *,next_check_at<=now() AS due FROM ge_agenda_sources ORDER BY id")
).rows;
assert.equal(sources.find((s) => s.id === "healthy").due, true);
for (const id of ["backoff", "leased", "paused"]) {
  const row = sources.find((s) => s.id === id);
  assert.equal(row.due, false);
  const { due, ...actual } = row;
  assert.deepEqual(
    actual,
    sourceSnapshot.find((s) => s.id === id),
  );
}
assert.deepEqual((await db.query("SELECT * FROM cron.job ORDER BY jobname")).rows, jobs);
const requests = (await db.query("SELECT * FROM net.requests")).rows;
assert.equal(requests.length, 1);
assert.equal(requests[0].headers["x-cron-secret"], "fixture-private-only");
assert.equal(requests[0].url, "https://glamouryestilo.com/api/public/hooks/agenda");
assert.equal(requests[0].timeout_milliseconds, 240000);
await db.exec("DELETE FROM ge_config");
await assert.rejects(db.exec(sql), /secreto interno/);
await db.exec("ROLLBACK");
assert.equal((await db.query("SELECT count(*)::int n FROM net.requests")).rows[0].n, 1);
console.log(
  "PASS: one authenticated agenda request; no secret returned; healthy sources advanced; leases, pauses, provider backoff and all schedules preserved; missing secret fails before submission.",
);
await db.close();
