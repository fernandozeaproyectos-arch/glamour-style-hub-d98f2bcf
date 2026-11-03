# Instagram 2.0 — @glamouryestilo.official

La versión 2.0 tiene su propio módulo en `/admin/instagram`, sin utilizar las tablas de la versión retirada.

## Diseño y cadencia

- Post JPEG de 1080 × 1350 (4:5). Foto completa mediante `contain`, sin recortar; bloque inferior negro degradado, titular dorado en Cormorant Garamond semibold y glamouryestilo.com debajo.
- Story JPEG de 1080 × 1920 (9:16), con la misma foto completa y diseño. La API publica una imagen: no se promete un sticker de enlace que no se haya añadido.
- Una noticia publicada y reciente por edición, cada dos horas. Máximo cinco hashtags derivados de categoría y tema, sin IA ni etiquetas ajenas al texto.
- Conserva el contenedor de Meta y los IDs devueltos. Una respuesta incierta no se repite a ciegas; se concilia el contenedor para evitar duplicados. El panel muestra pendientes y errores.
- Post e historia se preparan antes de enviar cualquiera de los dos. Las dos solicitudes de publicación salen en la misma edición y se espera el resultado de ambas antes de liberar la reserva. Meta no ofrece una transacción conjunta: sus confirmaciones pueden llegar en momentos diferentes. Si solo falta la historia, se reintenta esa entrega conservando el ID confirmado del post.
- Se reutiliza la portada de la noticia. Debe ser una fotografía autorizada para esta difusión, JPEG o PNG RGB, de hasta 8 MB y 20 megapíxeles. Otros formatos quedan en revisión.
- Las portadas pueden estar en el CDN público de la fuente de la noticia. El lector conserva validaciones de URL HTTPS pública, redirección dentro del mismo host, tipo y tamaño de imagen; ya no exige que la fotografía esté alojada en glamouryestilo.com.

## Instalación y autorización necesarias

1. Publicar la versión actual del repositorio en Lovable. No basta con ejecutar SQL si los endpoints no están desplegados.
2. Ejecutar `scripts/v2-instagram-install.sql` completo en SQL Editor. Crea tablas privadas, almacenamiento privado y una tarea `v2-instagram` con `0 */2 * * *` (UTC; horas impares de Bogotá). Desactiva tareas anteriores cuyo nombre contiene Instagram, conservando sus historiales. No cambia noticias ni agenda.
3. En Meta, usar una app con **Instagram API with Instagram Login** y habilitar publicación de contenido. Configurar `https://glamouryestilo.com/api/public/instagram/callback` como URL de retorno. La app y los permisos deben estar disponibles para la cuenta: durante desarrollo debe tener el rol correspondiente; para otros usuarios puede hacer falta revisión de Meta.
4. En `/admin/instagram`, guardar el ID y secreto de esa app mediante el formulario protegido. El secreto se guarda en `ge_config`, solo en el servidor, y nunca vuelve al navegador. No escribir secretos en el chat ni en GitHub.
5. Pulsar **Conectar Instagram**, iniciar sesión en @glamouryestilo.official y autorizar `instagram_business_basic` e `instagram_business_content_publish`. La cuenta tiene que ser profesional; la publicación de Stories requiere cuenta de empresa.
6. Confirmar en el panel cuenta conectada, cron activo y una ejecución con IDs reales. Una conexión OAuth exitosa no equivale a una publicación comprobada.

El acceso se renueva automáticamente cuando se aproxima su vencimiento, si Meta lo permite. Una revocación o cambio de permisos necesita volver a autorizar. No se garantiza disponibilidad permanente de una plataforma externa.

## Seguridad y pruebas

La instalación deja la publicación deshabilitada hasta completar OAuth; valida el usuario exacto esperado y el estado de la autorización. Todos los cambios de configuración exigen sesión firmada de administrador. El hook exige el secreto de cron existente. Los archivos se sirven a Meta con URLs firmadas temporales; el bucket no es público.

Pruebas locales: render JPEG y conservación de bordes, hashtags, metadatos de errores sin tokens, controles de base y cadencia. Las pruebas con transporte simulado no equivalen a una publicación real en Meta.

Validación del cambio del 3 de noviembre de 2026: 13 pruebas locales de publicación emparejada, respuestas inciertas, recuperación de una historia sin duplicar el post, OAuth, render y descarga desde CDN; además, prueba de PostgreSQL embebido para tablas privadas y una única tarea cada dos horas. Compilación y TypeScript comprobados por separado. La autorización real de la cuenta y una primera publicación siguen siendo comprobaciones independientes; no se han enviado publicaciones a Meta durante esta validación.

Vista previa de diseño de desarrollo: fotografía de archivo de Gloria Trevi por RGB Productions, CC BY 3.0, https://commons.wikimedia.org/wiki/File:Gloria_Trevi_Latin_Grammys_2021.jpg. No se publicó esa muestra en Instagram.
