# Portadas distintas para todos los eventos

Petición del propietario: cada evento tiene una fotografía distinta, aunque corresponda al mismo artista en otra fecha o ciudad. No se consideran soluciones cambiar el tamaño, el recorte o parámetros de una misma foto.

## Corrección preparada

- Galerías de fotos con licencia abierta, obtenidas de la identidad verificada de Wikidata y sus categorías de Commons (también años y giras). Cada imagen conserva autor, licencia, procedencia y descripción de archivo.
- Reserva atómica de la identidad de imagen por evento y trigger de base de datos: ni dos lectores concurrentes ni otra escritura pueden insertar la misma portada en dos eventos. Normaliza miniaturas de Commons, codificación de nombres, sufijos cropped y parámetros comunes de tamaño/seguimiento; conserva IDs reales de imágenes en las URL.
- Reparación automática, hasta cuatro portadas repetidas por ciclo. Nunca vacía la portada existente. Si no encuentra una alternativa válida, conserva la actual y registra el motivo con reintento.
- SQL inmediato con doce reemplazos fotografícos ya accesibles y licenciados para las siete agrupaciones repetidas de la instantánea real: Journey, Doja Cat, Karan Aujla, Trans-Siberian Orchestra, Andrea Bocelli, Don Omar y Niall Horan. Las condiciones por ID y portada anterior preservan ediciones concurrentes.
- OCESA: resuelto el uso de `status` como variable global del navegador en el servidor. Prueba de lectura real: cinco funciones válidas.
- Auditorio Nacional: se respeta su `<base>` HTML para resolver bien enlaces relativos. Prueba de lectura real: vuelve a obtener funciones, sin inventar horarios.
- RSS oficiales grandes: límite acotado de ocho MB, con prueba de lectura y rechazo por encima del límite.
- Avisos oficiales explícitos `- Postponed` en títulos RSS actualizan el estado del evento. Los rechazos HTTP/robots de otras fuentes siguen respetándose. Las redirecciones a otro dominio registran ahora el origen de destino para verificarlo; no se autoriza automáticamente un sitio desconocido.

## Aplicar en producción

1. Publicar el commit correspondiente del repositorio en Lovable.
2. Ejecutar completo `scripts/v2-agenda-distinct-covers-install.sql`. Instala la migración 0016 y cambia las doce portadas verificadas; no elimina eventos ni cambia fechas o titulares.
3. La última consulta devuelve grupos de imágenes repetidas. En la instantánea comprobada pasa de siete grupos a cero: se conservan los 42 eventos, con 42 identidades de imagen diferentes. Si hay novedades o ediciones posteriores, las condiciones pueden omitir sustituciones y el colector continúa la reparación en las siguientes pasadas.
4. No hay que cambiar los cron: la tarea de agenda existente continúa cada 30 minutos. El panel muestra portadas reparadas y pendientes por ejecución.

Esta sesión no dispone de escritura en la base de producción ni de despliegue directo: los resultados anteriores pertenecen a lecturas reales y pruebas aisladas, no a una reparación ya aplicada en la web.

Pruebas: `scripts/v2-agenda.test.ts`, `scripts/v2-agenda-distinct-photos.test.ts`, `scripts/v2-agenda-worker.test.ts`, `scripts/v2-agenda-covers-database-test.mjs`, `scripts/v2-agenda-covers-backfill-test.mjs`. Los scripts SQL usan una instancia aislada de PGlite y no credenciales de producción.

## Recuperación de una instalación incompleta

Si aparece `42P01: relation public.ge_agenda_cover_reviews does not exist`, ejecutar completo `scripts/v2-agenda-covers-prerequisites.sql` y después repetir el instalador completo. El bloque auxiliar crea las dos tablas con RLS y permisos privados y solicita recargar el esquema de PostgREST; no modifica ninguna fotografía. Probado reproduciendo la ausencia de la tabla y recuperando la cola sin cambiar eventos.

## Coincidencias incidentales en categorías (U2, 31 de octubre)

Una comprobación de producción después del despliegue 94cacb8 encontró tres funciones de U2 con fotos que no mostraban al grupo: `Joshuatree.JPG` (paisaje), `Neesonandfiennes.jpg` y `Neesoncropped.jpg` (actores entre el público). Las fichas originales de Commons confirmaron ese contenido. La selección anterior aceptaba una mención de U2 en la descripción; pertenecer a la categoría y tener licencia no acreditaba el sujeto principal de la foto.

La galería corregida exige que el nombre del archivo o su título identifique al artista como sujeto principal. Para grupos también se admiten integrantes identificados mediante P527 y P31=humano en Wikidata, con leyenda que identifica al integrante. Se aplica la comprobación también a la imagen P18; no se confía en una referencia sin comprobar el nombre del archivo. Las fotos arquitectónicas de recintos conservan su comprobación específica. La nueva clave `gallery-v2` evita reutilizar galerías anteriores que pudieran contener asociaciones incorrectas.

El mantenimiento detecta esos tres casos ya publicados y los incorpora a la reparación aunque no tengan una URL duplicada. Reserva una fotografía distinta por función y conserva la imagen anterior hasta tener una alternativa verificada. No modifica fechas ni títulos, y no sustituye esas mismas fotos si corresponden a un evento sobre Liam Neeson. Se respeta el plazo de reintento privado.

Se verificaron 28 candidatas de U2 con la nueva selección. Se abrieron y comprobaron tres fotografías diferentes del grupo (Live8, Cannes 2007 y presentación de Apple 2014): imagen JPEG HTTP 200, autor y licencia CC documentados. Esta fue investigación y verificación de lectura; la reparación efectiva de las tres fichas requiere publicar el código y confirmar su próxima ejecución en producción. No requiere otro SQL.
