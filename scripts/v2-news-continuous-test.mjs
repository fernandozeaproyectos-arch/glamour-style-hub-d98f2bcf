import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE TABLE ge_articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text,created_at timestamptz DEFAULT now());
 CREATE TABLE ge_config(key text,value text);INSERT INTO ge_config VALUES('cron_secret','test-fixture');
 CREATE SCHEMA cron;CREATE TABLE cron.job(jobid bigint,jobname text,schedule text,command text,active boolean);
 INSERT INTO cron.job VALUES(1,'v2-ingest','0 * * * *','old-news',false),(2,'v2-agenda','*/30 * * * *','unchanged-agenda',true);
 CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT NULL,command text DEFAULT NULL,active boolean DEFAULT NULL) RETURNS void LANGUAGE sql AS $$UPDATE cron.job SET schedule=coalesce($2,cron.job.schedule),command=coalesce($3,cron.job.command),active=coalesce($4,cron.job.active) WHERE jobid=$1$$;
 CREATE SCHEMA net;CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint; $$;`);
  await db.exec(
    "BEGIN;" +
      (await readFile("drizzle/migrations/0012_v2_publication_limits.sql", "utf8")) +
      "COMMIT;",
  );
  await db.exec(
    "INSERT INTO ge_publication_slots SELECT gen_random_uuid(),clock_timestamp()-interval '31 minutes' FROM generate_series(1,75)",
  );
  const sql = await readFile("scripts/v2-news-continuous.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  assert.equal((await db.query("SELECT ge_news_daily_limit() AS n")).rows[0].n, null);
  for (let n = 0; n < 5; n++) await db.exec("INSERT INTO ge_articles(status) VALUES('published')");
  await assert.rejects(
    db.exec("INSERT INTO ge_articles(status) VALUES('published')"),
    /GE_PUBLICATION_LIMIT/,
  );
  assert.equal(
    (await db.query("SELECT count(*)::int AS n FROM ge_publication_slots")).rows[0].n,
    80,
  );
  const jobs = (await db.query("SELECT * FROM cron.job ORDER BY jobid")).rows;
  assert.equal(jobs.length, 2);
  assert.equal(jobs[0].active, true);
  assert.equal(jobs[0].schedule, "*/30 * * * *");
  assert.equal(jobs[1].command, "unchanged-agenda");
  console.log(
    "PASS: no daily quota beyond 75; atomic five per rolling half hour; ledger preserved; one existing cron reactivated indefinitely; agenda unchanged; repeatable SQL.",
  );
} finally {
  await db.close();
}
