import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(
    `CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE TABLE ge_articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text);CREATE TABLE ge_publication_slots(article_id uuid PRIMARY KEY,published_at timestamptz NOT NULL);CREATE TABLE ge_config(key text,value text);INSERT INTO ge_config VALUES('cron_secret','fixture');CREATE SCHEMA net;CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint $$;`,
  );
  const sql = await readFile("scripts/v2-news-half-hour-fix.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  // Five notes from the previous interval still lie inside a rolling 30-minute window.
  await db.exec(
    `INSERT INTO ge_publication_slots SELECT gen_random_uuid(),date_bin(interval '30 minutes',clock_timestamp(),TIMESTAMPTZ '2000-01-01 00:00:00+00')-interval '1 second' FROM generate_series(1,5)`,
  );
  for (let i = 0; i < 5; i++) await db.exec("INSERT INTO ge_articles(status) VALUES('published')");
  await assert.rejects(
    db.exec("INSERT INTO ge_articles(status) VALUES('published')"),
    /GE_PUBLICATION_LIMIT/,
  );
  assert.equal(
    (await db.query("SELECT count(*)::int AS n FROM ge_publication_slots")).rows[0].n,
    10,
  );
  console.log(
    "PASS: previous interval seconds do not block next edition; sixth in same interval rejected; ledger preserved; repeatable fix.",
  );
} finally {
  await db.close();
}
