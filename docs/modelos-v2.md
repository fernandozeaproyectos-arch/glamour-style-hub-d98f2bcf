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
