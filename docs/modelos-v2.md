# Agencia de modelos · versión 2.0

Página pública `/modelos`, enlazada desde Más, el menú móvil y el pie. Recibe nombre, ciudad, estatura en centímetros, talla, correo de contacto, entre cuatro y ocho fotografías y video opcional. Solicita autorización para revisión y contacto; no promete representación ni publica portafolios.

Panel privado `/admin/modelos`: últimas cien solicitudes, fotos, video, correo y estado pendiente/contactada/archivada. Las lecturas y cambios requieren la sesión firmada del administrador. Los archivos se abren mediante enlaces firmados de una hora y el almacenamiento permanece privado.

## Activación

1. Ejecutar completo `scripts/v2-models-install.sql` en el SQL Editor de la base de producción. Es repetible y solo crea las tablas `ge_model_applications`, `ge_model_submission_limits`, una función privada de reserva y el bucket privado `ge-model-applications`.
2. Publicar esta versión del repositorio en Lovable.
3. Abrir `/modelos`, enviar una solicitud real autorizada con cuatro fotos y comprobar su recepción en `/admin/modelos`. Abrir un enlace de almacenamiento sin firma debe seguir rechazado.

No se ha ejecutado SQL sobre producción desde Codex. Las pruebas locales no demuestran recepción real en la web publicada.

## Límites

Fotos JPG/PNG/WebP de hasta 8 MB cada una; video MP4/WebM hasta 25 MB; total de 55 MB. El servidor comprueba cabeceras binarias, tipos y cantidades. El endpoint exige origen coincidente; no hay escrituras públicas directas a la tabla ni al bucket. Una reserva atómica limita la recepción a una solicitud por correo y día, con cien solicitudes diarias globales; los fallos de guardado liberan la reserva y limpian archivos subidos. La reserva guarda un hash del correo y se depura tras siete días. Esto reduce abuso, pero no sustituye un servicio de protección contra bots.

El estado archivado no elimina los datos. La gestión de conservación y eliminación de solicitudes debe tratarse por separado; no se incorpora un catálogo público de modelos.

Pruebas: validación de archivos/campos y PostgreSQL embebido para instalación repetible, permisos privados, reserva y mínimo de fotos; TypeScript, lint y build.

## Videos grandes · 4 de noviembre de 2026

Ejecutar `scripts/v2-models-large-video.sql` y publicar el código. El formulario admite MP4, MOV y WebM de hasta 2 GiB (2.147.483.648 bytes). Las fotos mantienen 8 MB por archivo y el envío de datos/fotos mantiene su límite de 55 MB. El video ya no atraviesa el POST multipart del alojamiento: se autoriza una ruta privada y se sube mediante TUS al almacenamiento en fragmentos de 6 MiB. Hay progreso, reintentos de red y reutilización del video terminado al reintentar el formulario en la misma página. Mantener la página abierta; no se promete recuperación tras cerrar el navegador.

La autorización de subida caduca a las dos horas y solo corresponde al correo, ruta, tamaño y tipo indicados. Antes de registrar la solicitud se comprueba la información del archivo almacenado y sus primeros bytes. El cliente recibe únicamente una autorización de subida para ese archivo, nunca una clave de servicio. Las reservas privadas limitan tres preparaciones por correo/día y cien globales, independientemente del cupo de solicitudes.

El SQL ajusta el bucket, pero no cambia los límites globales, permisos TUS/CORS ni el plan del proveedor. Producción debe permitir archivos de al menos 2 GiB también a nivel global. Si un plan impide ese tamaño, no basta cambiar el límite del bucket. Falta probar un video real de más de 1 GB en la web publicada; los tamaños grandes de las pruebas locales se representan mediante metadatos simulados.

Los videos cuya subida terminó pero cuyo formulario no se envía permanecen como archivos privados sin solicitud asociada; su depuración automática queda pendiente. El coste y espacio de almacenamiento aumentan con el uso. La comprobación global de TypeScript conserva errores anteriores de la agenda introducidos por la regeneración de tipos; no se detectaron errores nuevos en este módulo. El build y las pruebas específicas se comprueban por separado.
