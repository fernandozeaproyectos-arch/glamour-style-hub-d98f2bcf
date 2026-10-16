# Recepción automática de noticias como borradores

Implementado: bandeja privada `newsroom/inbox/*.json`, receptor POST autenticado `/api/public/hooks/news-inbox`, y alternativa manual en `/admin/noticias` con previsualización y resultado por noticia.

El receptor usa `EDITORIAL_CRON_SECRET` existente y la misma entrada Vault `editorial_cron_secret`. No se requiere un secreto nuevo. Valida todo el archivo antes de insertar; máximo 2 MB, 50 noticias por archivo y 5 intentos nuevos por pasada automática. Los errores se devuelven en el informe sin convertirlos en éxitos. El contenido se recibe como párrafos de texto, escapados para impedir HTML ejecutable. Las fuentes y derechos fotográficos declarados requieren comprobación humana antes de publicar. No se descarga ni se valida automáticamente la foto durante esta importación.

El receptor GitHub crea únicamente borradores privados, incluso si el archivo solicita `is_published:true`. No invoca publicación ni reescribe artículos existentes. La revisión/publicación autorizada por otras vías conserva sus validaciones y límites de 5/hora y 50/día America/Bogota. Usa la misma huella `mcp-story:story_key` que MCP; la restricción única protege importaciones simultáneas. Los borradores quedan en la lista de revisión existente.

## Instalación en Lovable (una sola vez)

1. Desplegar esta versión; no basta con guardar el archivo en GitHub.
2. Aplicar `scripts/news-inbox-cron.sql`: tarea independiente cada hora al minuto 7. Reutiliza la clave existente y no cambia otras tareas.
3. Probar que una llamada sin clave responde 401; luego probar con un lote editorial autorizado y la clave existente, comprobando borrador privado y segunda pasada sin duplicación. No publicar una noticia de prueba.
4. Verificar `cron.job_run_details` y la respuesta HTTP: un cron exitoso por sí solo no demuestra inserciones.

## Entrega de lotes

Un productor autorizado guarda el JSON en `fernandozeaproyectos-arch/glamour-style-hub-d98f2bcf`, rama `codex/editorial-verificado-20261008`, carpeta `newsroom/inbox/`. El receptor consulta GitHub en cada pasada y fija el commit para listar y descargar: no requiere despliegue por lote. El repositorio permanece privado. Se reutiliza la tarea `news-inbox` al minuto 7, sin modificar otras tareas. La conexión oficial usa `GITHUB_API_KEY` y `LOVABLE_API_KEY` únicamente en el servidor; nunca URLs de descarga con tokens.

Registro privado: `github_news_receipts`, por ruta y blob, con commit, recepción, resultados por artículo, duplicados y errores. El informe autenticado incluye los últimos 50 registros. Cada pasada intenta hasta 5 archivos y 5 inserciones; los archivos parcialmente importados continúan luego. Un archivo con error se intenta como máximo 3 veces; queda bloqueado con motivo. Para recuperarlo, corregir el archivo en GitHub (nuevo blob) o, tras revisar la causa, restablecer explícitamente su registro desde Lovable Cloud. Una reserva por archivo expira en 10 minutos; la huella única impide duplicados incluso al vencerla.

## Formato versión 1

Objeto con `version:1`, `batch_id` UUID y `articles` (1–50). Cada artículo lleva:

- `story_key`: protagonista|fecha o edición|hecho, estable entre ejecuciones.
- `title` (8–200), `excerpt` (20–300), `paragraphs` (3–20 párrafos de texto; mínimo total 400 caracteres).
- `category_slug`: certamenes, moda, belleza, celebridades, glamour, turismo o gastronomia.
- `article_type`: external, profile, ranking, guide o special.
- `sources`: al menos dos objetos `{name,url}` HTTPS.
- `cover`: `{url,source_url,alt,credit,license,license_url}`; URLs HTTPS, fotografía real pertinente, permisos documentados, archivo identificado como tal.
- `is_published`: booleano aceptado por compatibilidad; la recepción GitHub siempre deja borrador privado. No admite campos extra.
- `author` opcional, por defecto Redacción Glamour & Estilo; `tags` opcional, máximo seis.

No colocar artículos de demostración en la bandeja: el cron los importaría como borradores.
