# Recepción automática de noticias como borradores

Implementado: bandeja privada `newsroom/inbox/*.json`, receptor POST autenticado `/api/public/hooks/news-inbox`, y alternativa manual en `/admin/noticias` con previsualización y resultado por noticia.

El receptor usa `EDITORIAL_CRON_SECRET` existente y la misma entrada Vault `editorial_cron_secret`. No se requiere un secreto nuevo. Valida todo el archivo antes de insertar; máximo 2 MB, 50 noticias por archivo y 5 intentos nuevos por pasada automática. Los errores se devuelven en el informe sin convertirlos en éxitos. El contenido se recibe como párrafos de texto, escapados para impedir HTML ejecutable. Las fuentes y derechos fotográficos declarados requieren comprobación humana antes de publicar. No se descarga ni se valida automáticamente la foto durante esta importación.

Con `is_published:true` publica solo si pasa: fecha vigente en story_key (−3/+30 días), 3–6 párrafos, ≥2 fuentes que responden, foto con licencia comprobada y copiada (prepareCover), sin duplicado, y cupo libre (5/hora, 50/día America/Bogota). Si falla algo queda `pending` con el motivo. `is_published:false` crea borrador. No actualiza registros existentes ni Instagram. Usa la misma huella `mcp-story:story_key` que MCP para detectar el mismo hecho incluso si cambia el titular. La restricción única de fingerprint protege también importaciones simultáneas. Los borradores quedan en la lista de revisión existente del panel.

## Instalación en Lovable (una sola vez)

1. Desplegar esta versión; no basta con guardar el archivo en GitHub.
2. Aplicar `scripts/news-inbox-cron.sql`: tarea independiente cada hora al minuto 7. Reutiliza la clave existente y no cambia otras tareas.
3. Probar que una llamada sin clave responde 401; luego probar con un lote editorial autorizado y la clave existente, comprobando borrador privado y segunda pasada sin duplicación. No publicar una noticia de prueba.
4. Verificar `cron.job_run_details` y la respuesta HTTP: un cron exitoso por sí solo no demuestra inserciones.

## Entrega de lotes

Un productor autorizado guarda el JSON en esta carpeta y lo sube a la rama conectada a Lovable. Debe desplegarse la versión nueva para que el servidor incluya esos archivos. No hay conexión permanente con este chat, lectura de GitHub privado en producción, webhook ni despliegue automático configurado por este parche. La capacidad de la tarea programada de subir archivos sigue sin comprobar. No se afirma que el circuito esté activo en producción.

## Formato versión 1

Objeto con `version:1`, `batch_id` UUID y `articles` (1–50). Cada artículo lleva:

- `story_key`: protagonista|fecha o edición|hecho, estable entre ejecuciones.
- `title` (8–200), `excerpt` (20–300), `paragraphs` (3–20 párrafos de texto; mínimo total 400 caracteres).
- `category_slug`: certamenes, moda, belleza, celebridades, glamour, turismo o gastronomia.
- `article_type`: external, profile, ranking, guide o special.
- `sources`: al menos dos objetos `{name,url}` HTTPS.
- `cover`: `{url,source_url,alt,credit,license,license_url}`; URLs HTTPS, fotografía real pertinente, permisos documentados, archivo identificado como tal.
- `is_published`: true solicita publicación verificada; false deja borrador. No admite campos extra.
- `author` opcional, por defecto Redacción Glamour & Estilo; `tags` opcional, máximo seis.

No colocar artículos de demostración en la bandeja: el cron los importaría como borradores.
