# Project rules

## Arquitectura vigente (2.0, desde 2026-10-30)

- La web es la versión 2.0 (ZIP del usuario) portada de Next.js a TanStack Start. Todo el código vive en `src/lib/v2/`, `src/components/v2/` y `src/routes/`; los datos viven en tablas `ge_*` (ge*articles, ge_categories, ge_events, ge_feeds, ge_ingest_runs, ge_magazines, ge_config). Las tablas antiguas (articles, agenda*_, cover\__, etc.) están retiradas pero conservadas intactas como respaldo en vivo: no usarlas ni borrarlas.
- Respaldo de la versión anterior: etiqueta git `backup-pre-v2-2026-10-30-c2adbb3` + volcado `glamouryestiloof_261030.backup` (verificado con restauración de prueba).
- Capa de datos: `src/lib/v2/db.server.ts` (dbRead = publishable, dbWrite = service role vía import dinámico). Nunca postgres.js ni DATABASE_URL.
- Motor editorial determinista sin IA en `src/lib/v2/ingest/` (parser RSS/Atom propio en `rss.ts`, redacción por plantillas en `rewriter.ts` + `glosario.ts`). Nada de rss-parser ni llamadas de IA.
- Admin: cookie firmada HMAC con ADMIN_PASSWORD (`src/lib/v2/auth.server.ts`); las escrituras pasan por server functions con `requireAdmin()`. La cookie `ge_admin=1` de la versión Next era insegura y no debe volver.
- Cron: noticias y agenda tienen tareas independientes, `v2-ingest` y `v2-agenda`. El código prepara una revisión cada 30 minutos; la programación real se comprueba en la base, no se supone por el código. Ambas reutilizan el secreto privado de `ge_config` (o CRON_SECRET en el hook). No crear duplicados ni cambiar tareas retiradas por coincidencias parciales del endpoint.
- Portadas: toda noticia y evento publicado exige imagen verificada (HTTP 200 + content-type imagen); `assets.soycarmin.com` está bloqueado por hotlink-protection contra navegadores reales (HOTLINK_BLOCKED_DOMAINS en engine.ts). Recorte estándar `object-position: 50% 22%` (rostros en el tercio superior).
- Revista quincenal: `src/lib/v2/revista.ts` genera el número desde ge_articles y lo persiste en ge_magazines; flipbook propio sin dependencias.

## Reglas heredadas que siguen vigentes

- Keep the editorial engine deterministic and free of AI calls; source trust, topic priority, attribution, and cover selection are rule-based so publishing remains auditable.
- Publish at most 50 articles daily (owner-approved one-day exception: 65 on 2026-10-30 America/Bogota only, expiring automatically at midnight); no filler or fabricated facts. Agenda entries can be published only with verified venues, source evidence and confirmed local dates.
- Use relevant real photographs with honest captions; a typographic card must never be presented as a news photograph. Never imply a future event was photographed or attended.
- Agenda press-image selection requires exact event associations; generic listing sharing images are excluded to prevent unrelated or repeated covers.

## Agenda internacional 2.0

- Autorización permanente del propietario (2026-11-02): publicar eventos verificados automáticamente cada 30 minutos, sin fecha final y sin cupo diario de eventos ni nuevas confirmaciones. La meta es superar 30 eventos próximos por ciudad y recinto, priorizando México; alcanzar 31 no detiene la ingesta. Los límites técnicos por pasada solo reparten trabajo entre ciclos. Conservar validación de fuentes, fechas, fotografías distintas y deduplicación; esta autorización no cambia el límite de noticias ni Instagram.

- El módulo `src/lib/v2/agenda/` usa solo tablas `ge_*`, RSS/Atom, calendarios y hechos estructurados de carteleras. Nunca convertir `pubDate` de un RSS en la fecha de un evento. Las fechas sin hora no deben mostrar una hora inventada.
- Conservar los 17 países, 50 ciudades y 304 recintos suministrados como inventario; candidato no significa verificado. Pueden descubrirse recintos adicionales. Las fuentes configuradas no se anuncian como cobertura comprobada hasta una lectura real y una publicación válida.
- La agenda tiene su propio cron y reservas de fuentes; no depende del cupo ni del ciclo de noticias. Los reintentos deben ser idempotentes. Las filas manuales se conservan y cada fuente solo actualiza las suyas.
- Para nuevas portadas del colector: licencia abierta y crédito comprobados, identidad exacta del artista o fotografía arquitectónica del recinto claramente etiquetada. No usar el concierto de otra banda como foto del recinto. El propietario exige una fotografía distinta por evento, incluso para funciones del mismo artista. Sustituir las repetidas solo cuando haya otra fotografía pertinente y verificada; nunca borrar la portada o fabricar variaciones para aparentar unicidad.
- Verificar el despliegue, el SQL y una ejecución automática por separado. El panel debe mostrar los errores y el cron real sin exponer secretos.

## Instagram 2.0

- Publicación autorizada únicamente en @glamouryestilo.official mediante OAuth oficial de Instagram; no usar contraseñas de Instagram ni tokens en el cliente.
- Una noticia cada dos horas, post JPEG 1080×1350 y Story 1080×1920. Foto completa sin recortar; título grande Cormorant Garamond dorado sobre negro degradado y glamouryestilo.com debajo. Hashtags deterministas relacionados con el tema.
- Cola y reservas privadas en ge*instagram*\*, configuración privada en ge_config. Conservar IDs y resultados inciertos para conciliarlos sin duplicar. No publicar noticias retiradas ni modificar el contenido del portal.
- Comprobar instalación, OAuth, cron y publicación real por separado. El código o las pruebas simuladas no demuestran conexión efectiva con la cuenta.

- Reservar cada fotografía con ge_reserve_agenda_photo y su identidad de archivo original. Las miniaturas, parámetros de tamaño y variantes “cropped” del mismo archivo no cuentan como fotos distintas. El trigger de la migración 0016 impide nuevas repeticiones, conservando las anteriores hasta reparar cada una.

## Cobertura y ubicación de agenda

- La migración 0017 incorpora todos los recintos activos a la búsqueda de sitios oficiales/RSS, con reservas por ciudad. Enlazar un sitio mediante metadatos no demuestra cobertura real: el panel cuenta eventos futuros guardados por recinto. Respetar HTTP 429 y la espera indicada; no saturar proveedores.
- Portada y agenda priorizan ubicación aproximada facilitada por la infraestructura (Request.cf/cabeceras geográficas), sin guardar IP. No inferir ciudad de Accept-Language. Conservar filtros manuales y alternativa internacional; respuestas personalizadas privadas sin caché compartida. La detección real del alojamiento se comprueba por separado de los fixtures.

## Prioridades editoriales aprobadas · 2026-11-05

- Noticias: México, Latinoamérica, Estados Unidos/Hollywood, Europa y resto del mundo, en ese orden. Priorizar el tema del titular sobre el país del medio; el país del feed es una señal de respaldo, no prueba de la nacionalidad del protagonista. Los cotilleos locales europeos sin vínculo latinoamericano, Hollywood o relevancia internacional no deben desplazar las prioridades del portal.
- Seguir el ranking temático completo de `docs/editorial-priorities-20261105.md` y su módulo determinista `src/lib/v2/ingest/editorial-priority.ts`. Comparar candidatos RSS antes de publicar; no depender del orden de llegada ni forzar una pieza de cada categoría. Puede haber varias noticias de celebridades en la misma edición cuando sean las más pertinentes y diferentes.
- Objetivo de 40–50 noticias verificadas/día, máximo 50; conservar hasta cinco por ejecución de 30 minutos y no fabricar volumen. La agenda sigue independiente, con eventos verificados y sin cupo diario. Esta política no cambia por sí sola fuentes activas, cron, permisos ni Instagram.

### Alcance actualizado por el propietario · 2026-11-06

Este ajuste sustituye el ranking amplio anterior para noticias nuevas: únicamente cantantes, celebridades latinoamericanas (México, Sudamérica, Centroamérica y Caribe latino), La Casa de los Famosos y actualidad de espectáculos/chismes atribuidos a fuentes. Miss Universo y los demás certámenes internacionales siguen autorizados, aunque se celebren fuera de Latinoamérica. Hollywood sin protagonistas latinoamericanos y piezas genéricas de moda, belleza, gastronomía, turismo o bienestar dejan de entrar en la selección. El país del medio, por sí solo, no acredita que el protagonista sea latinoamericano. Conservar límites y verificaciones; la agenda sigue independiente.

### Política vigente · 2026-11-07 (sustituye el alcance limitado anterior)

El propietario volvió a autorizar el ranking temático amplio completo: celebridades mexicanas y latinoamericanas primero; celebridades de Hollywood, cantantes, conciertos, certámenes, entretenimiento, moda, premios, belleza, festivales, cine/series, influencers, modelos, diseñadores, música, bienestar, realeza/viajes y liderazgo femenino después, por relevancia. Orden geográfico: México → Latinoamérica → Estados Unidos/Hollywood → resto del mundo. Europa no tiene un nivel preferente. Excluir cotilleo local europeo y contenido de compras de baja relevancia. La portada aplica la prioridad a noticias recientes ya publicadas; no elimina notas ni cambia fechas. Mantener publicación continua cada 30 minutos, controles y cupo de 50 noticias/día vigente; agenda independiente sin cupo diario.

### Autorización permanente: sin cupo diario de noticias · 2026-11-07

El propietario eliminó expresamente el límite diario para hoy y para todas las ejecuciones futuras. Esta instrucción sustituye todas las referencias anteriores a 50/65 noticias diarias. Mantener la tarea RSS activa cada 30 minutos, sin fecha final, hasta cinco noticias por ejecución y el control atómico de cinco por ventana móvil de 30 minutos. No pausar ni desactivar la programación por un fallo o falta de candidatos; informar la causa y continuar en la siguiente ejecución. Conservar la prioridad México/Latinoamérica, verificación y deduplicación. El código y el trigger de base deben actualizarse juntos mediante `scripts/v2-news-continuous.sql`; los scripts antiguos que reinstalan 50/día quedan históricos y no deben ejecutarse para reactivar el motor.

### Corrección de cadencia · 2026-11-07

El control de cinco noticias debe usar intervalos fijos :00/:30, alineados con el cron, en lugar de una ventana móvil que puede bloquear la siguiente pasada por segundos de desfase. Se mantiene el bloqueo atómico de la sexta inserción dentro de un mismo intervalo y no existe límite diario. Aplicar `scripts/v2-news-half-hour-fix.sql` en producción; no necesita un nuevo despliegue del frontend.

### Enfoque musical y auditoría · 2026-11-14

El propietario pidió auditar artistas y cantantes especialmente en CDMX y Guadalajara para reducir huecos. Dentro de la prioridad México/Latinoamérica, reforzar titulares musicales y conciertos con referencias explícitas a estas zonas y sus recintos. Conservar certámenes y controles, sin cupo diario. Informe de evidencia y publicaciones: `docs/auditoria-artistas-cdmx-guadalajara-20261114.md`. La auditoría localizó cero RSS especializados en ese nicho; ajustar el ranking no equivale a instalar nuevas fuentes ni completar toda la cartelera. Contar Zapopan/Tlajomulco en Guadalajara metropolitana para cobertura, conservando el municipio físico de cada evento.

- Conservar la regla de portada incorporada en Lovable el 2026-11-14: las noticias elegibles se muestran por fecha de publicación descendente. El refuerzo musical opera al seleccionar nuevas inserciones; no reordena noticias antiguas por encima de las recientes.

### Higiene del texto fuente · 2026-11-16

- `src/lib/v2/ingest/source-content.ts` debe excluir formularios, navegación, recomendaciones y marcadores de registro antes de redactar. Elegir contenedores editoriales y comparar RSS/página después de limpiar; nunca usar el titular como cuerpo de respaldo. Un candidato sin material útil se cuenta como `skippedNoBody` y no interrumpe las demás noticias ni el cron. Ver regresión `scripts/v2-source-content.test.ts` e intervención en `docs/source-content-cleanup-20261116.md`.
