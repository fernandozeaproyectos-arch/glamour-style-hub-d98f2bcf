const { PGlite } = await import(process.env.AGENDA_TEST_PGLITE_MODULE ?? "@electric-sql/pglite");
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION public.has_role(id uuid,r text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT id='11111111-1111-4111-8111-111111111111'::uuid AND r='admin' $$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;
`);
const repo = process.cwd();
await db.exec(await readFile(repo + "/scripts/agenda-install.sql", "utf8"));
await db.exec(await readFile(repo + "/scripts/agenda-install.sql", "utf8"));
await db.exec(await readFile(repo + "/scripts/agenda-inventory.sql", "utf8"));
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_cities")).rows[0].n, 121);
const venue = (await db.query("SELECT id FROM agenda_venues WHERE name='Auditorio Nacional'"))
  .rows[0].id;
const payload = {
  event: {
    slug: "fixture-prueba-no-produccion",
    identity_key: "fixture:show-2026",
    venue_id: venue,
    name: "Evento de prueba",
    category: "concert",
    description:
      "Descripción de prueba utilizada únicamente en una base de datos aislada para comprobar la agenda y sus controles de acceso.",
    status: "confirmed",
    is_published: true,
    source_url: "https://official.example.org/event",
    verified_at: "2026-10-13T10:00:00Z",
  },
  occurrences: [
    {
      source_key: "function-1",
      local_date: "2026-11-21",
      local_time: "20:00:00",
      time_zone: "America/Mexico_City",
      status: "confirmed",
      price_min: 650,
      price_max: 3200,
      currency: "MXN",
      source_url: "https://official.example.org/event",
      verified_at: "2026-10-13T10:00:00Z",
    },
  ],
};
await assert.rejects(
  db.query("SELECT agenda_save_event($1::jsonb)", [JSON.stringify(payload)]),
  /Recinto/,
);
await db.query(
  "UPDATE agenda_venues SET address='Dirección ficticia solo de prueba aislada',website='https://official.example.org',is_verified=true,verified_at=now() WHERE id=$1",
  [venue],
);
const id = (await db.query("SELECT agenda_save_event($1::jsonb) AS id", [JSON.stringify(payload)]))
  .rows[0].id;
assert.equal(
  (await db.query("SELECT agenda_save_event($1::jsonb) AS id", [JSON.stringify(payload)])).rows[0]
    .id,
  id,
);
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_events")).rows[0].n, 1);
payload.occurrences[0].local_date = "2026-11-22";
payload.occurrences[0].status = "rescheduled";
payload.event.status = "rescheduled";
await db.query("SELECT agenda_save_event($1::jsonb)", [JSON.stringify(payload)]);
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_changes")).rows[0].n, 2);
const found = await db.query("SELECT agenda_search_events($1::jsonb) AS item", [
  JSON.stringify({ from: "2026-11-01", to: "2026-11-30", country: "MX" }),
]);
assert.equal(found.rows.length, 1);
assert.equal(found.rows[0].item.occurrences[0].local_date, "2026-11-22");
assert.equal(
  (
    await db.query("SELECT agenda_search_events($1::jsonb)", [
      JSON.stringify({ from: "2026-11-01", free: true }),
    ])
  ).rows.length,
  0,
);
await db.exec("SET ROLE anon");
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_events")).rows[0].n, 1);
await assert.rejects(db.query("SELECT * FROM agenda_sources"), /permission denied/);
await db.exec("RESET ROLE");
payload.event.is_published = false;
await db.query("SELECT agenda_save_event($1::jsonb)", [JSON.stringify(payload)]);
await db.exec("SET ROLE anon");
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_events")).rows[0].n, 0);
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_occurrences")).rows[0].n, 0);
await db.exec("RESET ROLE");
await db.exec(
  "SET ROLE authenticated; SET request.jwt.claim.sub='22222222-2222-4222-8222-222222222222'",
);
await assert.rejects(
  db.query("SELECT agenda_save_event($1::jsonb)", [JSON.stringify(payload)]),
  /Acceso editorial/,
);
await db.exec(
  "RESET ROLE; SET request.jwt.claim.sub='11111111-1111-4111-8111-111111111111'; SET ROLE authenticated",
);
await db.query("SELECT agenda_save_event($1::jsonb)", [JSON.stringify(payload)]);
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_events")).rows[0].n, 1);
await db.exec("RESET ROLE");

// Coverage aggregates are independent of the editor's bounded record list.
const coverage = await db.query("SELECT agenda_coverage() AS row");
assert.equal(coverage.rows.length, 121);
const sourceId = (
  await db.query(
    "INSERT INTO agenda_sources(name,url,enabled) VALUES('Fuente de prueba','https://official.example.org/',false) RETURNING id",
  )
).rows[0].id;
await db.query(
  "INSERT INTO agenda_source_pages(source_id,url) VALUES($1,'https://official.example.org/event/1') ON CONFLICT(source_id,url) DO NOTHING",
  [sourceId],
);
await db.query(
  "INSERT INTO agenda_source_pages(source_id,url) VALUES($1,'https://official.example.org/event/1') ON CONFLICT(source_id,url) DO NOTHING",
  [sourceId],
);
assert.equal((await db.query("SELECT count(*)::int AS n FROM agenda_source_pages")).rows[0].n, 1);
await db.exec("SET ROLE anon");
await assert.rejects(db.query("SELECT * FROM agenda_source_pages"), /permission denied/);
await db.exec("RESET ROLE");
await db.exec(await readFile(repo + "/scripts/agenda-pilot.sql", "utf8"));
assert.equal(
  (await db.query("SELECT count(*)::int AS n FROM agenda_events WHERE is_published")).rows[0].n,
  2,
);
assert.equal(
  (
    await db.query(
      "SELECT count(*)::int AS n FROM agenda_occurrences o JOIN agenda_events e ON e.id=o.event_id WHERE e.is_published",
    )
  ).rows[0].n,
  6,
);

// Validate the one-step installer and the news ceiling on real PostgreSQL.
await db.exec(
  `CREATE TABLE public.articles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),is_published boolean NOT NULL DEFAULT false,published_at timestamptz NOT NULL DEFAULT now());`,
);
await db.exec(await readFile(repo + "/scripts/agenda-activate.sql", "utf8"));
await db.exec(await readFile(repo + "/scripts/agenda-activate.sql", "utf8"));
for (let i = 0; i < 50; i++)
  await db.query("INSERT INTO public.articles(is_published) VALUES(true)");
await assert.rejects(
  db.query("INSERT INTO public.articles(is_published) VALUES(true)"),
  /Límite diario/,
);
await db.query("INSERT INTO public.articles(is_published) VALUES(false)");
await assert.rejects(
  db.query("UPDATE public.articles SET is_published=true WHERE NOT is_published"),
  /Límite diario/,
);
assert.equal(
  (await db.query("SELECT publication_count FROM editorial_daily_publications")).rows[0]
    .publication_count,
  50,
);
console.log(
  "PASS: installation twice; 121 cities; verified venue gate; idempotent update; change history; date/country/free filters; public RLS; private functions RLS; administrator write and non-admin denial; exact coverage; deduplicated private crawl queue; two real pilot events/six functions; combined installer twice; limit 50; draft publication ceiling and rollback.",
);
await db.close();
