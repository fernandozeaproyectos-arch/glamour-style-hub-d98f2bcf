# Roadmap — Reemplazo total por Glamour & Estilo 2.0

Autorización: máximo 26 créditos (consumo estimado acumulado: ~9). Respaldo verificado antes de tocar nada.

## Hecho
- [x] Respaldo de código: etiqueta `backup-pre-v2-2026-10-30-c2adbb3` + ZIP entregado
- [x] Respaldo de BD: `glamouryestiloof_261030.backup` verificado con restauración real de prueba (1.234 artículos, 309 eventos, usuarios incluidos)
- [x] Esquema 2.0 creado como tablas `ge_*` (sin borrar las antiguas: reemplazo seguro y reversible)
- [x] Datos del ZIP importados: 1.115 artículos, 6 categorías, 13 eventos, 35 fuentes, 274 corridas, 1 revista
- [x] Las 6 tareas automáticas antiguas desactivadas (agenda-cycle, cover-cycle, editorial-cycle-hourly, instagram-scheduler-15min, news-inbox, rss-engine)
- [x] Nueva tarea `v2-ingest` cada 4 h (minuto 17), única activa, clave en tabla privada `ge_config`
- [x] Código portado de Next.js a TanStack Start: portada, noticia, categoría, agenda, revista flipbook + PDF, admin completo, feed.xml, sitemap.xml, robots.txt
- [x] Capa de datos: postgres.js → Lovable Cloud (lectura pública / escritura con servicio)
- [x] Motor RSS determinista sin IA con parser XML propio (compatible con el servidor)
- [x] Sesión de admin segura: cookie firmada HMAC (reemplaza `ge_admin=1`); ADMIN_PASSWORD guardado por el usuario
- [x] Verificación: build OK; portada, noticia, categoría, agenda y revista 200; ingesta real 60 noticias + 1 evento; login protege y muestra error; 0 fotos rotas en agenda
- [x] Dominio con hotlink-block (soycarmin) excluido del motor; portada rota del evento Miss Universo reemplazada y verificada en navegador real
- [x] Favicon oficial: monograma dorado "G" sobre negro en `/favicon.png` (64), `/favicon.ico` (16/32/48/64) y `/apple-touch-icon.png` (180); el `.ico` ya no es el logo de Next.js

## Pendiente
- [ ] Publicar: el usuario revisa la vista previa primero (NO publicar sin su orden)
- [ ] Tras publicar: confirmar que el cron `v2-ingest` golpea la URL pública con 200

## Notas
- [x] Recuperar /articulo por identidad exacta en ge_articles; Maestros Joyeros migrada sin sobrescrituras, sin lecturas runtime del respaldo antiguo y sin tocar Media Kit.
- [x] Restaurar Media Kit histórico en /media-kit, PDF y enlaces v2; preview verificado (200, enlaces y descarga escritorio/móvil, PDF de 11 páginas); sin publicar.
- Fotos de la 2.0 son URLs externas verificadas (no archivos); `referrer: no-referrer` y recorte `object-position: 50% 22%`.
- Tablas antiguas conservadas intactas (respaldo en vivo); la web 2.0 solo usa las `ge_*`.
- El boletín de la portada guarda en `newsletter_subscribers` (tabla existente) sin mezclar diseño.
