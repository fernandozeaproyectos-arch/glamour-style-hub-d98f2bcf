# Roadmap

## Recepción de lotes GitHub (máximo autorizado: 9 créditos)
- [x] Conectar y comprobar lectura autorizada del repositorio privado.
- [x] Reutilizar importador con recepción privada, validación, deduplicación concurrente y registro recuperable por commit/lote.
- [ ] Confirmar que producción sirve la corrección de redirecciones ya solicitada para publicar: todavía responde con el error de la versión anterior.
- [ ] Comprobar creación de borrador real sin nuevo despliegue: se necesita un lote editorial nuevo autorizado; los 3 disponibles son duplicados (7 noticias). Rechazo 401 probado; archivo inválido probado en tests, no en GitHub real.

- [x] Usar Quién solo como detector de temas, nunca como proveedor de contenido público.
- [x] Mantener los temas de Quién en revisión hasta contar con una fuente utilizable.
- [x] Sustituir “Public Statement” por el título informativo disponible en cada comunicado de Miss Universe.
- [ ] Verificar pruebas y vista previa sin publicar.
# Tareas abiertas
- [ ] Completar 31 fotografías de agenda pendientes: fichas sin asociación exacta o imágenes oficiales con HTTP 404; corregidas 97 adicionales y verificadas fotos de Diana, Santander y Lima. Evitar repeticiones de fotos oficiales compartidas sigue pendiente.
- Verificar pasada automática agenda-cycle 01:00 UTC (cron + HTTP), eventos guardados y visibles en /agenda; diagnosticar no-structured-events del Auditorio Nacional con código corregido desplegado. Sin inventar datos.
