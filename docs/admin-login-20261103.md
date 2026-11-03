# Acceso de administración — 3 de noviembre de 2026

El acceso publicado aceptó la contraseña del propietario, emitió la cookie firmada y devolvió el dashboard al solicitar `/admin` con esa sesión. Una prueba en Chromium también abrió el panel. Esto comprueba el backend; no identifica por sí solo qué condición del navegador del propietario provoca el retorno al formulario.

## Corrección

- El formulario usa POST nativo y el servidor responde con una redirección 303. La entrada ya no depende de un manejador JavaScript que reciba JSON y navegue después.
- Después de entrar se comprueba la sesión. Si la cookie no se conserva, el formulario explica el problema en lugar de repetir silenciosamente el acceso.
- Las comprobaciones de sesión y las respuestas de server functions son privadas y no se almacenan en caché. Se conservan las cabeceras y cookies existentes.
- La vista previa incrustada ofrece abrir el acceso en una ventana independiente. La cookie conserva HttpOnly y SameSite=Lax, y Secure en HTTPS.

La contraseña no cambia y no se almacena en código. Este cambio no modifica noticias, agenda, Instagram ni sus tareas.

## Validación

Las pruebas unitarias cubren contraseña válida, inválida y configuración ausente, cookies antiguas o manipuladas, redirección nativa y cabeceras privadas. El script `scripts/v2-admin-browser.test.mjs` comprueba el dashboard y su recarga, cookies rechazadas, entrada sin JavaScript y acceso desde una vista incrustada. Solo acepta un servidor local y una contraseña de prueba mediante variables de entorno.

El build del proveedor usa un worker Cloudflare. Para repetir las pruebas de navegador, servir `.output/server/index.mjs` con un runtime compatible y sus recursos de `.output/public`; `node .output/server/index.mjs` no inicia un servidor HTTP.

Publicar el commit en Lovable sigue siendo una operación separada de subirlo a GitHub. Verificar la redirección `/admin?session=check` en la web publicada antes de afirmar que la corrección está en producción.
