# Glamour & Estilo 2.0: SEO y revisión del RSS

Dominio canónico: **https://glamouryestilo.com**. Este cambio trabaja exclusivamente sobre `ge_*` y la versión 2.0. No restaura tablas ni procesos retirados de la versión anterior.

## Cambios SEO

- Metadatos renderizados en servidor: título, descripción, canónica, Open Graph y Twitter para portada, noticias, categorías, agenda y revista.
- Imagen social de marca existente `/og-default.jpg` cuando la página no tiene fotografía; las noticias y eventos mantienen sus fotos.
- Identidad `NewsMediaOrganization` y `WebSite`, `NewsArticle`, breadcrumbs y colecciones. Los eventos ya no inventan un organizador, entradas disponibles o una fecha de venta.
- `robots.txt` estático y su ruta coinciden. Solo anuncian sitemaps que existen. Admin e impresión pueden ser rastreados para que Google vea su `noindex`; las API quedan excluidas.
- `/sitemap.xml` es un índice con particiones de 1.000 URL y datos de la base pública actual. Contiene noticias publicadas, categorías, revista y eventos, sin borradores ni publicaciones futuras. Los errores de base devuelven 503, no un sitemap vacío con éxito falso.
- `/sitemap-news.xml` contiene únicamente noticias de las últimas 48 horas, con título y fecha real. Estar incluido no garantiza aparecer en Google News.
- Paginación navegable e indexable de categorías con canónica propia para cada página. Fuera de rango: 404.
- Cabeceras `X-Robots-Tag` para administración, API, impresión y errores; redirección permanente de HTTP/www al dominio HTTPS sin www.
- RSS público con XML consistente, fechas reales y miniaturas Media RSS. La foto principal de portada tiene prioridad; las secundarias se cargan con demora.

## Resultado de la auditoría RSS (30 de octubre de 2026, Bogotá)

Se comprobaron, con lecturas públicas reales, 25 fuentes activas y noticias creadas a las 18:31–18:32 de Bogotá. En esa tanda aparecieron **60 noticias**, con categorías repetidas. Por tanto el motor sí insertaba noticias, pero no cumplía la regla solicitada de cinco por tanda y una por categoría.

La migración instalada en el repositorio programaba `v2-ingest` con `17 */4 * * *`, cada cuatro horas; esto NO prueba que siga siendo la configuración actual del cron. Las ejecuciones y `cron.job` no están accesibles mediante la lectura pública disponible. No se han leído secretos ni disparado publicaciones en producción desde este entorno.

También se confirmó una diferencia de fechas: el artículo que encabeza la portada figuraba a las 14:49 de Bogotá, aunque se insertó a las 18:31. El motor guardaba la fecha del RSS como fecha de publicación propia. Para las nuevas inserciones se usa la hora real de publicación en Glamour & Estilo; la fecha RSS continúa controlando el filtro de antigüedad de 48 horas. Los artículos existentes no se alteran.

La corrección preparada:

- Revisión cada 30 minutos, hasta cinco publicaciones de categorías distintas.
- Hay **seis categorías**. Cinco se seleccionan por edición y la sexta rota en las siguientes. Si una sección no tiene candidato válido, no se rellena repitiendo otra.
- Fuentes rotadas para evitar que siempre domine la primera.
- Máximo 50 al día, zona America/Bogota. Al agotarse el cupo, las revisiones no publican más. Cinco por media hora todo el día equivaldrían a 240; ese volumen no sustituye el límite de 50 autorizado.
- Inserciones confirmadas y errores reales, sin contabilizar un error de base como duplicado.
- Registro SQL de cupos inmutable ante borrados, con bloqueo transaccional: máximo cinco en cualquier ventana de 30 minutos y 50 por día de Bogotá incluso con llamadas simultáneas. No requiere nuevas claves.
- El proceso sigue siendo el reescritor determinista RSS existente. No se convirtió en una investigación periodística independiente ni en un modelo de IA. Comprobar que una foto responde HTTP 200 no demuestra por sí solo permiso de reutilización; esa validación editorial sigue siendo una limitación del motor actual.

## Activación en producción

1. Publicar en Lovable el commit que contiene estos cambios, desde la rama conectada `codex/editorial-verificado-20261008`.
2. Ejecutar **una vez** `scripts/v2-ingest-activate.sql` en el SQL Editor del proyecto actual. Instala la migración `0012` y actualiza **la tarea existente** a `*/30 * * * *`, reutilizando su secreto privado. Si hay cero o varias tareas, se detiene en vez de crear duplicados. No modifica agenda, portadas, Instagram ni tareas antiguas por su cuenta.
3. Comprobar los datos al final del script y una ejecución real posterior. El código local y la carga a GitHub no prueban el despliegue ni la ejecución del SQL. Si ya se agotaron 50 publicaciones ese día, debe esperar al siguiente día de Bogotá para generar nuevas.
4. En Google Search Console, verificar la propiedad del dominio mediante su método oficial y enviar `https://glamouryestilo.com/sitemap.xml`. El índice ya incluye el sitemap de noticias. La verificación y los informes de Google necesitan acceso de su propietario; no están incluidos en una subida de código.
5. Inspeccionar portada y una noticia con la prueba de URL de Search Console y probar sus datos estructurados con Rich Results Test. Google decide la indexación, la elegibilidad de resultados enriquecidos y el posicionamiento.

No se modificaron datos, contraseñas, feeds activos ni tareas en producción desde Codex. No hace falta migrar tablas para el SEO; el SQL es para los cupos y la frecuencia del RSS.

## Verificación y mantenimiento

- TypeScript: `node_modules/.bin/tsc --noEmit`.
- SEO y RSS: `bun test scripts/v2-seo.test.tsx scripts/v2-ingest.test.ts scripts/v2-ingest-engine.test.ts`.
- SQL aislado: instalar PGlite fuera del repositorio y ejecutar `PGLITE_MODULE=/ruta/al/modulo/pglite/dist/index.js node scripts/v2-ingest-database-test.mjs`.
- Compilación: `npm run build`.
- Smoke test HTTP de lectura: `python scripts/v2-seo-smoke.py --base https://glamouryestilo.com` tras publicar.
- No prometer primeras posiciones: el SEO técnico permite rastrear e interpretar la web, pero la originalidad, utilidad, calidad editorial y reputación de sus contenidos también importan.
