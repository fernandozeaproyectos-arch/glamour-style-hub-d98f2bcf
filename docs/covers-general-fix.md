# Portadas comunes de noticias y agenda

Esta rama implementa una reparación general, no un cambio puntual de Timbiriche. No está desplegada ni instalada en producción desde Codex. Se incorporaron los lectores y correcciones de Lovable hasta `af47743` (Medellín, Lunario y Pepsi) antes de integrar el parche en la rama conectada `codex/editorial-verificado-20261008`. Conservar también cualquier cambio posterior de Lovable.

## Comportamiento

- El MCP prepara la portada antes de crear/publicar una noticia o cambiar su imagen. Recupera las URL canónicas y licencia de Wikimedia Commons, descarga una fotografía JPEG/PNG, comprueba tipo, límites y decodificación y guarda una copia con hash SHA-256 en un bucket privado. Las imágenes WebP requieren una versión JPEG/PNG (el runtime actual no tiene decodificador WebP).
- `saveEvent` utiliza la misma preparación para imágenes de agenda con procedencia y permiso. Los eventos sin foto ingresan en una cola persistente; la agenda deja de sustituirlos por tarjetas gráficas. La ausencia de foto queda explícita.
- El mantenimiento recorre todos los artículos y eventos públicos existentes, no solo los últimos 50. Migra las portadas válidas, recupera las de Commons con hash incorrecto y vuelve a firmar los archivos propios antes de copiarlos.
- Para un evento sin foto, solo busca una fotografía de archivo del artista mediante una identidad exacta de Wikidata y una licencia comprobada de Commons. Si un concierto no tiene intérpretes estructurados, solo prueba su título completo como identidad musical exacta; no elimina palabras ni interpreta títulos de teatro/ópera como personas; no reutiliza carteles ni fotografías promocionales por estar en una cartelera pública. Sin identidad/foto válida: `needs_review`, sin imagen inventada.
- La copia se sirve desde un enlace propio estable, ligado a un artículo público o evento público de un recinto verificado. No expone archivos privados ni abre el bucket. No depende de un token de diez años.
- Se guarda también una miniatura JPEG propia de 1200×630 para compartir, que conserva el encuadre completo y no añade texto. Open Graph utiliza esta copia para las portadas migradas, sin depender de un redimensionador ajeno.
- Las tarjetas, portada y secciones de noticias comparten la recuperación por ID. Open Graph usa esa misma imagen recuperada. Las portadas históricas ajenas no se copian sin evidencia; el procesamiento deja un motivo de revisión.
- Los cambios de portada no consumen la cuota de nuevas noticias ni publican nuevos artículos. No cambian horarios editoriales o Instagram.

## Instalación y comprobación en Lovable

1. Aplicar `scripts/covers-install.sql` en la base de producción existente. Es repetible; crea tablas, bucket privado, RLS, cola y triggers. No desactiva controles actuales.
2. Incorporar esta rama conservando los lectores y correcciones actuales de Lovable, publicar y comprobar que las rutas nuevas estén desplegadas.
3. Ejecutar una llamada autenticada de prueba a `/api/public/hooks/cover-cycle` con el mismo `x-editorial-key` de la agenda, sin revelar la clave en informes.
4. Tras comprobar el despliegue, aplicar `scripts/covers-cron.sql`. Añade únicamente `cover-cycle` cada cinco minutos; no toca cron de agenda/noticias/Instagram. Reutiliza el secreto existente; no requiere nuevas claves o servicios pagados.
5. Consultar `scripts/covers-status.sql`. `ready` debe corresponder a una fotografía almacenada y visible en la noticia/evento público; `needs_review` contiene un motivo. La cola avanza por lotes de hasta 24 y presupuesto de 75 segundos, con arrendamientos y reintentos limitados para fallos transitorios. No afirmar que terminó sin consultar todo el balance.
6. Refrescar el MCP en ChatGPT: los argumentos de las herramientas incorporan procedencia y permisos opcionales para fotos fuera de Commons. Para Commons el servidor obtiene autor/licencia directamente.
7. Comprobar noticia Timbiriche, una noticia antigua con archivo propio, un evento con artista y un evento sin foto autorizada. Revisar escritorio, móvil y Open Graph. Ejecutar seguridad: público puede ver solo portadas de registros publicados; usuarios no administradores no pueden subir ni modificar archivos de este bucket.

`COVER_IMAGE_ALLOWED_HOSTS`, opcional, es una lista NO secreta de hosts adicionales expresamente aprobados; no implica permiso de copyright. Los predeterminados son el sitio propio, el proyecto Supabase propio y upload.wikimedia.org. No abrir a cualquier host ni añadir IPs privadas. No es necesario configurarla para Commons.

## Límites reales

La solución técnica no crea derechos de uso ni garantiza que todos los artistas tengan una foto abierta. Los eventos sin foto legal permanecen pendientes de imagen. No garantiza 50 noticias al día ni completa la cobertura de ciudades. Las copias usan el almacenamiento existente, cuya capacidad/coste debe vigilarse; no se contrató un servicio nuevo. Los archivos sin referencias no son accesibles públicamente y pueden limpiarse en un trabajo posterior.

Los borradores del MCP conservan portada privada: la ruta pública devuelve 404 hasta publicar. El panel puede obtener su vista previa firmada mediante Storage con identidad administrativa, sin hacer público el borrador.

## Verificación local

Pruebas de descarga, metadata, permisos, reparación y cola; TypeScript, lint y compilación. `scripts/covers-database-test.mjs` prueba el SQL con PostgreSQL aislado, nunca producción. La prueba real de Commons para Timbiriche recuperó la URL canónica y una fotografía descargable con licencia CC BY 2.0.


## Prioridad y rendimiento del archivo existente

Después de instalar, aplicar `scripts/covers-priority.sql`: primero noticias de los últimos siete días, después eventos con artistas o conciertos, luego el resto de eventos y finalmente noticias históricas. No reinicia registros en revisión ni borra portadas.

El ciclo admite hasta 24 registros con presupuesto de 75 segundos (comprueba el tiempo antes de comenzar cada registro; la última descarga puede extenderlo). No garantiza una cantidad fija: depende de red, licencias y decodificación. Mantiene caché por artista dentro de la ejecución. No aumentar la frecuencia de cron. Cuando no haya registros pendientes o trabajando, reducir el cron de mantenimiento a una hora para evitar despertares innecesarios de la base. Los registros `needs_review` no son fotos reparadas ni una cola resuelta editorialmente.

## Búsqueda de nuevas fotografías cuando falla la anterior

La búsqueda ahora comprueba varios archivos: P18, fotografías con depicts/P180 del mismo identificador de Wikidata y categorías Commons/P373 asociadas a esa identidad. Cada archivo vuelve a superar procedencia, sujeto, carácter fotográfico y licencia; se usan pruebas de cámara EXIF cuando existen. El mantenimiento comprueba además la descarga y decodificación de cada candidata antes de elegirla. Si falla, prueba otra dentro del presupuesto de tiempo.

Las noticias con portada ilegible o sin permiso pueden buscar otra del sujeto identificado explícitamente en el título y su alt/etiquetas. No se adivinan personas a partir de una categoría genérica. La copia usa la miniatura de 1280 px suministrada por la API de Commons cuando está disponible, conservando el autor y licencia, para evitar originales gigantes. Se admite el origen oficial `thumb.wikimedia.org`; debe ser accesible desde el alojamiento, igual que `upload.wikimedia.org`.

Después de desplegar, ejecutar una vez `scripts/covers-search-retry.sql` para reintentar los registros bloqueados por la búsqueda anterior. No reinicia registros reparados. Ejecutar el ciclo autenticado y comprobar las fotos reales antes de declarar concluido el trabajo. La prueba real de búsqueda encontró para Hombres G `File:Hombres G en el estudio cantando.jpg`, CC BY-SA 2.0, autor nvivo.es/5gig; no se publicó ni guardó en producción desde Codex.

Diagnóstico adicional comprobado: el original de Hombres G (3456×2304, 1.533.254 bytes) es un JPEG válido, pero jpeg-js excede su presupuesto de 64 MB al decodificarlo. Por eso se conserva el límite de memoria del servidor y se utiliza la miniatura oficial, en vez de clasificar el fallo como ausencia de licencia o aumentar la memoria sin conocer la capacidad del alojamiento.
