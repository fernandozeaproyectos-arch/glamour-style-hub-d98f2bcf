import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(
    `CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  const sql = await readFile(new URL("../scripts/v2-models-install.sql", import.meta.url), "utf8");
  await db.exec(sql);
  await db.exec(sql);
  assert.equal(
    (await db.query(`SELECT public FROM storage.buckets WHERE id='ge-model-applications'`)).rows[0]
      .public,
    false,
  );
  await db.exec("SET ROLE anon");
  await assert.rejects(db.query("SELECT * FROM public.ge_model_applications"), /permission denied/);
  await assert.rejects(
    db.query(`SELECT public.ge_claim_model_application('test')`),
    /permission denied/,
  );
  await assert.rejects(
    db.query(`SELECT public.ge_claim_model_video_upload(repeat('a',64))`),
    /permission denied/,
  );
  await db.exec("RESET ROLE;SET ROLE service_role");
  for (let i = 0; i < 3; i++)
    assert.equal(
      (await db.query(`SELECT public.ge_claim_model_video_upload(repeat('a',64)) AS allowed`))
        .rows[0].allowed,
      true,
    );
  assert.equal(
    (await db.query(`SELECT public.ge_claim_model_video_upload(repeat('a',64)) AS allowed`)).rows[0]
      .allowed,
    false,
  );
  await db.exec("RESET ROLE");
  assert.equal(
    Number(
      (
        await db.query(
          `SELECT file_size_limit FROM storage.buckets WHERE id='ge-model-applications'`,
        )
      ).rows[0].file_size_limit,
    ),
    2147483648,
  );
  await db.exec("SET ROLE service_role");
  assert.equal(
    (await db.query(`SELECT public.ge_claim_model_application('test') AS allowed`)).rows[0].allowed,
    true,
  );
  assert.equal(
    (await db.query(`SELECT public.ge_claim_model_application('test') AS allowed`)).rows[0].allowed,
    false,
  );
  await db.query(
    `INSERT INTO public.ge_model_applications(name,city,email,height_cm,size,photos,consented_at) VALUES ('Test','León','test@example.com',175,'M',ARRAY['a','b','c','d'],now())`,
  );
  assert.equal(
    (await db.query("SELECT count(*)::int AS n FROM public.ge_model_applications")).rows[0].n,
    1,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.ge_model_applications(name,city,email,height_cm,size,photos,consented_at) VALUES ('Test','León','test@example.com',175,'M',ARRAY['a'],now())`,
    ),
    /check constraint/,
  );
  console.log(
    "PASS: installation is repeatable; private bucket; anonymous reads and claims rejected; service receives applications; duplicate claims and fewer than four photos rejected.",
  );
} finally {
  await db.close();
}
