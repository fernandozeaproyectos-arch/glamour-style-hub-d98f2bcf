# Roadmap — Reemplazo total por Glamour & Estilo 2.0

Autorización: máximo 26 créditos (consumo estimado acumulado: ~5). Respaldo verificado antes de tocar nada.

## Hecho
- [x] Respaldo de código: etiqueta `backup-pre-v2-2026-10-30-c2adbb3` + ZIP entregado
- [x] Respaldo de BD: `glamouryestiloof_261030.backup` verificado con restauración real de prueba (1.234 artículos, 309 eventos, usuarios incluidos)
- [x] Decisión del usuario: REEMPLAZO TOTAL (datos y motor de la 2.0; automatizaciones actuales se detienen)

## Pendiente
- [ ] Migración BD: eliminar tablas antiguas que chocan (articles, categories), crear esquema 2.0 (articles, categories, events, feeds, ingest_runs, magazines) con GRANTs + RLS
- [ ] Importar datos del volcado 2.0 (1.115 artículos, 6 categorías, 13 eventos, 35 fuentes, 1 revista)
- [ ] Desactivar tareas automáticas antiguas (news-inbox, rss-engine, agenda-cycle, cover-cycle, instagram-scheduler, newsletter-weekly, publish-edition, editorial-cycle, backfill-covers)
- [ ] Programar nueva tarea de ingesta 2.0 (cada 30 min, clave existente)
- [ ] Portar código: Next.js → TanStack Start (portada, noticia, categoría, agenda, revista flipbook, admin, feed.xml, sitemap, robots)
- [ ] Capa de datos: postgres.js → cliente Lovable Cloud (lecturas públicas / escrituras admin)
- [ ] Motor de ingesta RSS determinista (sin IA) adaptado a workerd (sin rss-parser; parser XML propio)
- [ ] Secreto ADMIN_PASSWORD (pedir al usuario por formulario seguro)
- [ ] Verificación: build, portada, noticia, agenda, admin, ingesta real
- [ ] NO publicar: el usuario revisa la vista previa primero

## Notas
- Fotos de la 2.0 son URLs externas (no archivos); el diseño usa `referrer: no-referrer` y recorte `object-position: 50% 22%`.
- Tablas antiguas no conflictivas (instagram_token, newsletter, talento, etc.) se conservan sin uso, marcadas como obsoletas.
