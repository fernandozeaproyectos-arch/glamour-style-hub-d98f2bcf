# MCP: lectura y recuperación de errores

## Evidencia de la revisión

El informe de la tarea de 15-10-2026 a las 17:58 Bogotá indica errores internos en guía editorial y artículos, pero no incluye URL, estado HTTP, cuerpo de error ni request ID. No permite atribuir una causa exacta.

Las comprobaciones posteriores desde Codex encontraron:
- `/.mcp/list-tools` y `/.mcp/invoke-tool/get_brand_guidelines` responden 401 sin credenciales, como corresponde. No son una comprobación de lectura autenticada.
- `/.well-known/oauth-protected-resource` anuncia el issuer directo correcto de Supabase.
- La configuración OpenID y su JWKS devuelven HTTP 200 con una clave pública.
- El SDK local inicializa el catálogo y ejecuta `get_brand_guidelines` en un diagnóstico aislado sin servidor de escucha ni identidad de producción.
- La guía es texto estático y no consulta Supabase: su fallo no demuestra un problema en articles, fotos o RLS.

No hay credenciales del MCP, herramientas del conector ni acceso a logs de producción en esta sesión de Codex. No se modificaron ni renovaron tokens.

## Cambios

- Versión MCP 0.3.1; `get_brand_guidelines` devuelve `runtime_version` para comprobar el despliegue.
- Recuperación limitada (máximo tres intentos) de HTTP 429/500/502/503/504 en herramientas de solo lectura y listado/inicialización del protocolo. No elimina ni convierte el error persistente en éxito.
- Las consultas GET/HEAD del cliente Supabase del usuario tienen reintentos limitados y timeout de ocho segundos por intento. Los POST/PATCH/DELETE no se repiten.
- Errores 401/403 conservan su resultado sin bucles ni ampliación de permisos.
- `publish_article`, `update_article`, agenda e Instagram no se reproducen automáticamente. Un timeout de escritura exige comprobar el registro antes de otro intento.
- Respuestas con `x-editorial-request-id` y número de intentos. Logs `[mcp.request]` incluyen identificador, ruta, estado, intentos y condición de lectura; no tokens, cuerpos editoriales ni claves.
- Las tres rutas del MCP pasan a ser rutas propias para que la generación no quite esta recuperación. Se retira únicamente el generador mcpPlugin de Vite; el router normal y la extracción separada del manifiesto continúan activos. Mantienen exactamente la autenticación OAuth y opciones existentes.
- Guía alineada con la instrucción actual de cinco por categoría, con el máximo global de 50 diarios. No cambia la programación de la tarea.

## Comprobación en producción necesaria

1. Publicar esta versión manteniendo las conexiones actuales. No requiere migraciones, secretos ni cambios de RLS.
2. Desde el MCP que usa la tarea, ejecutar `get_brand_guidelines` (debe devolver runtime_version 0.3.1) y `list_recent_articles` varias veces. Solo así se prueba lectura con la identidad real.
3. Revisar los logs de la ejecución fallida de las 17:58 y compararlos con las llamadas de prueba. SDK: `auth.upstream_unreachable`/`auth.config_error`/`auth.token_rejected`/`mcp.transport_error`/`handler_error`. No copiar tokens a ningún chat.
4. Si las llamadas de la tarea no aparecen en el servidor del portal, comprobar la URL/conexión del MCP en el conector y su pasarela: el fallo ocurrió antes de llegar al portal. El parche del portal no corrige una avería externa del conector.
5. Si hay 401/403, renovar únicamente la conexión autorizada afectada y comprobar rol; no desactivar OAuth ni RLS. Si aparece 503, revisar discovery/JWKS/red. Si hay 500, recuperar la excepción de servidor asociada, no suponer que es un permiso.
6. Confirmar una ejecución programada real y publicaciones con ID, URL y foto. Mantener la tarea activa aunque falle una ejecución. No prometer disponibilidad absoluta ni afirmar que esta mitigación demuestra la causa original.
