# Reinicio Controlado del Sistema Editorial — GlamouryEstilo

Reconstrucción desde cero del pipeline de noticias. Se conservan únicamente la base de datos (`articles`, `categories`, `sources`, `personalities`, `ingestion_logs`) y el contenido ya publicado. Todo el motor de ingestión se reemplaza por una arquitectura híbrida.

---

## FASE 1 — Auditoría (mapa actual)

Módulos a desmantelar:

- `src/lib/news-ingest.server.ts` — motor monolítico actual (RSS + scraper + quality gate + imágenes + dedup, todo entrelazado).
- `src/routes/api/public/hooks/ingest-news.ts` — endpoint cron único.
- Cron job `ingest-news-hourly` en `pg_cron` apuntando al endpoint anterior.
- Tabla `sources` — fuentes RSS heredadas, varias rotas (Google News redirects, paywalls).
- Lógica acumulada de fallbacks/quality gates dentro de `news-ingest.server.ts` (stopwords inglés, MIN_CONTENT_CHARS, dedup por imagen, decode base64 Google News, etc.).

---

## FASE 2 — Desactivación

1. Pausar el cron actual: `cron.unschedule('ingest-news-hourly')`.
2. Renombrar `news-ingest.server.ts` → `_legacy/news-ingest.legacy.ts.bak` (fuera del grafo de imports, conservado solo como referencia histórica; no se importa en ningún lado).
3. Borrar el endpoint antiguo `api/public/hooks/ingest-news.ts`.
4. No se borran artículos ya publicados.

---

## FASE 3 — Nueva arquitectura híbrida

### Estructura de carpetas

```text
src/lib/editorial/
├── types.ts              # DraftArticle, PublishResult, ImageCandidate
├── publish.server.ts     # quality gate único + INSERT en articles
├── images.server.ts      # resolución de imagen (oficial → OG → galería personalidad)
├── sources/
│   ├── external.server.ts   # TIPO A: RSS de fuentes verificadas
│   └── rss.server.ts        # helpers RSS puros (parser, extracción)
├── generators/
│   ├── profiles.server.ts   # perfiles de personalidades existentes
│   ├── rankings.server.ts   # rankings (proyección, fashion weeks)
│   ├── guides.server.ts     # guías evergreen (certámenes, pasarelas)
│   └── specials.server.ts   # historia / evolución / análisis
└── orchestrator.server.ts   # decide: ¿hay externo válido? si no → generar propio
```

### TIPO A — Contenido externo verificado

- Solo fuentes oficiales whitelisted (Missosology, Sash Factor, Vogue ES/MX, Hola, sitios de federaciones nacionales).
- **Cero Google News, cero agregadores.** URLs directas al medio.
- Scraping simple: RSS → og:image + article body. Si falla → se descarta silenciosamente, **no se intenta recuperar con cascadas complejas**.

### TIPO B — Contenido editorial propio (generadores deterministas, sin IA)

Plantillas redactadas desde datos verificables en BD (`personalities`, datos estáticos curados):

- **Perfiles**: a partir de filas en `personalities` no publicadas como artículo todavía.
- **Rankings**: top-N por categoría calculados sobre `personalities.sort_order` + tags.
- **Guías**: contenido evergreen plantillado (calendarios de certámenes, glosario de pasarelas, etc.) desde un JSON curado `src/lib/editorial/data/evergreen.ts`.
- **Especiales**: combinaciones de personalities + datos históricos del JSON curado.

Cada generador produce un `DraftArticle` con `content_html` >= 600 caracteres, imagen oficial garantizada (de `personalities.cover_image_url` o assets locales), tags coherentes.

### Orquestador

`runEditorialCycle()` reemplaza a `runIngestion()`:

1. Intenta TIPO A. Cuenta inserciones.
2. Si en la última hora se publicaron < N artículos en una categoría → activa generador TIPO B para esa categoría hasta cubrir el mínimo.
3. Garantiza que el sitio nunca se quede sin contenido nuevo.

### Quality gate único

Una sola función `validateDraft(draft)` que rechaza solo:
- contenido vacío / < 400 caracteres,
- fingerprint duplicado (URL externa o `propio:{slug}`),
- fuente no whitelisted (solo TIPO A).

No re-implementa stopwords de inglés (los generadores TIPO B son español por construcción; TIPO A whitelist ya es español/oficial).

### Sistema de imágenes

`resolveCoverImage(draft)`:

1. TIPO A: `og:image` de la página oficial; si no → primera `<img>` dentro de `<article>` que no sea logo/sprite.
2. TIPO B: imagen oficial de la `personality` referenciada, o asset local curado por categoría (`src/assets/editorial/<category>/<slug>.jpg`).
3. **Nunca** stock genérico, nunca Unsplash, nunca placeholder. Si no hay imagen oficial → el draft no se publica (los generadores TIPO B siempre tienen una garantizada por diseño).

### Endpoint + cron nuevos

- `src/routes/api/public/hooks/editorial-cycle.ts` → POST/GET → `runEditorialCycle()`.
- Cron `editorial-cycle-hourly` cada hora apuntando al nuevo endpoint.

---

## Cambios de UI

Ninguno. El home, `$category`, `articulo.$slug` siguen leyendo de `articles` sin cambios.

---

## Migración de datos

- No se borra nada de `articles`.
- Se añade columna opcional `article_type text default 'external'` con CHECK `in ('external','profile','ranking','guide','special')` para distinguir TIPO A de TIPO B.
- Se añaden grants estándar.

---

## Detalles técnicos

- Todo el código nuevo en `.server.ts` o `.functions.ts` siguiendo las reglas del template.
- El endpoint hook usa `supabaseAdmin` cargado dentro del handler.
- Cron usa la URL estable `project--99f71a17-734c-4383-ba6a-647bb7d9c401.lovable.app`.
- Datos evergreen curados manualmente en un único TS (calendarios oficiales de Miss Universo, Miss México, Mexicana Universal, Fashion Weeks 2025, etc.) — fuente de verdad versionada con el código.

---

## Resultado esperado

- Pipeline limpio, 5 archivos pequeños en vez de uno de 400 líneas.
- Flujo de publicación garantizado: si fallan fuentes externas, los generadores propios mantienen el sitio vivo.
- Imágenes siempre oficiales o curadas.
- Base para que GlamouryEstilo crezca como medio propio.
