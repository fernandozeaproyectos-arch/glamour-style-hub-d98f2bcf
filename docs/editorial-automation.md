# Automatización editorial verificada

## Configuración vigente: redacción y revisión en ChatGPT (v3)

El propietario eligió redacción y revisión desde ChatGPT, sin API de IA de pago.
`runtimeVersion: licensed-photos-v3` identifica esta versión.
El cron sigue recopilando temas, datos y fotografías, pero `draftsOnly` es siempre
`true`. El secret histórico `EDITORIAL_PUBLISH_VERIFIED=true` ya no habilita
publicaciones de plantillas. No hay un redactor de ChatGPT ejecutándose en segundo
plano: la redacción completa se hace durante una sesión y requiere revisión antes
de publicar en la mesa de noticias.

Cambios respecto a v2:

- Entradas más naturales, fechas legibles y datos limitados a lo verificable.
- Deduplicación antes de ocupar la cuota del ciclo y de consultar fotografías.
- Selección equilibrada entre fuentes; no se llena todo desde el primer feed.
- Dos fuentes primarias que coinciden en nombre, fecha, ciudad y recinto se
  consolidan conservando enlaces y fingerprints alternativos. No se declara
  corroboración si esos hechos difieren.
- Búsqueda de fotografías: identidad musical exacta y no ambigua en Wikidata,
  archivo `P18`, metadatos de Wikimedia Commons, tamaño, tipo, descripción,
  autor y licencia. No se elige la primera imagen de una búsqueda por palabras.
- Se admiten CC BY, CC BY-SA, CC0 y dominio público con referencias válidas;
  se rechazan licencias desconocidas, NC/ND, gráficos y metadatos insuficientes.
  Los créditos y enlaces a archivo/licencia quedan en el cuerpo de la nota.
  Las fotos se presentan como archivo del protagonista, no como evidencia del
  concierto futuro. La comprobación de metadatos no sustituye la revisión visual.
- Sin una fotografía verificable, la nota queda pendiente. Las tarjetas v2
  siguen disponibles para los artículos históricos, pero no cumplen el requisito
  fotográfico de una noticia nueva. No se alteran artículos históricos.
- Se excluye el evento de prueba de Hombres G del 14/10/2026 pedido eliminar;
  las demás fechas no quedan bloqueadas.
- No se cambia el diseño, la navegación, el header ni el footer.

### Verificación y paso a Lovable

Las capturas y CSV anteriores verificaron en v2: guardado privado en Supabase,
portada JPEG pública, conexiones GET/POST desde `pg_net` con HTTP 200 y cron
editorial activo cada 12 minutos. La nota de prueba fue publicada mediante SQL,
no por el ciclo, y el propietario pidió eliminarla. Job 4 (Instagram) no se toca.
El punto de retorno previo a v3 es `e6ef46f`.

En v3, los tests de red/base son simulados. Codex no tiene credenciales de
administración de Supabase ni acceso al botón Publicar. En este entorno los
dominios `www.wikidata.org`, `commons.wikimedia.org` y `upload.wikimedia.org`
responden 403 del proxy; no se ha observado una fotografía real de esos servicios.
Hay que comprobar desde Lovable el resultado real antes de usar una portada.
No se requieren migraciones de base de datos ni una API de IA.

1. Conservar el respaldo seguro existente. Si la versión pública todavía es v2,
   detener temporalmente job 3 para que no siga publicando plantillas:
   `SELECT cron.alter_job(job_id := 3, active := false);`.
2. En la rama de trabajo comprobar GET autenticado `?status=1` en la previa:
   esperar `licensed-photos-v3`, `editorialWorkflow: chatgpt-review` y
   `draftsOnly: true`, incluso si el secret histórico de publicación está en true.
3. GET autenticado `?photo=Hombres%20G` consulta una fotografía, con identidad
   musical o persona exacta para la revisión. No escribe artículos ni logs.
   Si devuelve `photograph: null`, revisar `warnings`; no sustituir por una foto
   sin verificar. Si devuelve foto, abrir su URL y el archivo/licencia originales.
4. Solo publicar esta versión después de revisar la previa. Comprobar su estado
   y la fotografía también en `glamouryestilo.com`.
5. Mantener el hook y secret existentes; reactivar job 3 para recopilar borradores
   cada 12 minutos. Comprobar un ciclo con `published: 0` y sus registros.
6. GET autenticado `?drafts=1` exporta hasta 20 pendientes para trabajar en ChatGPT;
   requiere la misma clave del hook y envía `Cache-Control: no-store`.
   La exportación no demuestra que los hechos estén verificados.
7. Redactar la noticia completa, verificar fuentes y fotografía, conservar su
   crédito y licencia y revisar en `/admin/noticias`. No aprobar todos los temas
   detectados ni publicar solo por superar un mínimo de caracteres.

Todos esos GET usan `x-editorial-key`; nunca poner la clave en la URL, el chat o
un fichero del repositorio. Se puede usar un prompt local en el navegador y
guardar la respuesta JSON para compartir los borradores, sin compartir la clave.

Si v3 falla, desactivar job 3 y revertir únicamente el commit v3. Restituir código
no implica que se deba reactivar la publicación automática v2: revisar el modo
editorial elegido antes de activar de nuevo la tarea. Los ejemplos de activación
que siguen son el historial de v2 y no sustituyen este procedimiento.

## Historial técnico de la implantación v2

## Estado y límites

Este cambio prepara el motor y su mesa de revisión. No repara ni borra artículos
históricos, no ejecuta migraciones y no cambia el cron real. No se ha validado
contra Supabase de producción: falta su service-role en la máquina de Codex.
La incorporación a Google News y el posicionamiento no están garantizados.

El punto de restauración anterior al cambio es
`63d3cc14a9e528a0e2d054fdd516bc5ad76b74c5`.
La rama conserva la actualización de Lovable a vite-tanstack-config 2.25.3.
La publicación del código en GitHub no publica la web: Lovable sincroniza y el
operador debe pulsar **Publicar**. Mantener esta propuesta fuera de `main` hasta
que se completen los requisitos de activación evita alterar la operación actual.

## Qué publica el motor

- Otros medios, incluido Quién, solo producen un tema privado con fuente y URL.
  No se almacena su cuerpo ni se reorganizan frases como si fueran autoría propia.
- Un evento estructurado de un dominio oficial aprobado permite una nota
  automática desde nombre, fecha (día confirmado, o fecha y hora con zona horaria), recinto, ciudad y país.
  No se copia `description`, no se inventan precios, declaraciones o asistencia,
  y se mantiene la atribución. Cancelaciones, fechas inválidas y campos faltantes
  no se convierten en anuncios nuevos. Cancelaciones y aplazamientos producen
  alertas privadas para corregir las notas previas. No produce reseñas posteriores
  al concierto.
- Un cuerpo completo solo se distribuye con permiso documentado. La fuente debe
  declarar `fullContent: true`, aportar contenido completo en RSS/Atom y tener
  `fullTextPermission` (o `agreement` si es un distribuidor autorizado).
  Ser una fuente oficial no implica permiso de reproducción.
- Publicar automáticamente requiere `imagePermission`, una imagen utilizable y
  los controles técnicos de portada. Para eventos sin permiso de fotografía se genera una ilustración editorial
  propia: no se descargan fotos alternativas. Una URL visible no demuestra permiso de uso.
- Perfiles, listados y evergreen generados quedan en revisión; no se publican
  afirmaciones sobre popularidad o reportería inexistente. Los perfiles solo
  utilizan los campos existentes. Guías y especiales tienen identidad estable,
  sin republicación semanal artificial.
- Los temas sensibles, resúmenes e información sin evidencia se retienen.
  La mesa de noticias muestra pendientes antes de las publicaciones recientes.
  Un pendiente requiere edición, contenido completo, imagen y confirmación
  explícita de hechos, atribución y permisos; el botón rápido no lo publica.

La redacción factual usa reglas y plantillas, sin llamadas de IA. No elimina la
necesidad de material original para entrevistas, exclusivas o coberturas propias.
La automatización se declara en la política editorial y en las notas de eventos.

## Fuentes y configuración en Lovable

El registro estático está en `src/lib/editorial/sources/official-sources.ts`.
Contiene Auditorio Nacional, OCESA y Miss Universe. Las dos primeras tienen
lectores de eventos comprobados con respuestas reales; Miss Universe detecta
comunicados, sin permiso implícito para copiar su texto.

Se pueden agregar fuentes sin editar código mediante la variable de servidor
`EDITORIAL_OFFICIAL_SOURCES`, un JSON con hasta 20 objetos. Cada objeto admite:

| Campo                | Uso                                                              |
| -------------------- | ---------------------------------------------------------------- |
| `name`               | Nombre verdadero de la fuente                                    |
| `rss`                | URL HTTPS del feed; define el origen oficial aprobado            |
| `category`           | Categoría existente; conciertos pueden usar `celebridades`       |
| `type`               | `official`, `authorized` o `recognized`                          |
| `eventPages`         | Hasta 12 URLs oficiales de eventos, del mismo origen que el feed |
| `fullContent`        | Solo `true` si se verificó que el feed entrega cuerpos completos |
| `fullTextPermission` | Referencia comprobable de permiso para reproducir el texto       |
| `agreement`          | Convenio obligatorio para `authorized`                           |
| `imagePermission`    | Referencia comprobable de permiso que cubra esas fotografías     |

No introducir valores ficticios de permiso. Esta variable no lleva credenciales.
No se aceptan HTTP, IPs, usuarios en URLs, dominios locales ni redirecciones fuera del origen aprobado.
Si un proveedor usa otro dominio o CDN, revisar su configuración y permisos antes
de ampliar las reglas. Enlaces de entradas de otros orígenes no se publican
automáticamente; se conserva el enlace al anuncio oficial.

Las variables de Supabase existentes permanecen necesarias. Configurar
`SUPABASE_SERVICE_ROLE_KEY` como secreto solo de servidor, nunca `VITE_*`.
`EDITORIAL_CRON_SECRET` es un secreto nuevo de servidor: almacenar también el
mismo valor en Supabase Vault con nombre `editorial_cron_secret`.
Nunca copiar secretos al repositorio, al chat, a URLs o a logs.

## Activación gradual

1. Revisar fuentes oficiales, su formato real y permisos. Auditorio Nacional y OCESA se configuran para consultar páginas de eventos;
   su extracción real debe validarse en Lovable antes de activar el motor. La ausencia de fuentes puede reducir las
   publicaciones; es preferible retener un tema que publicar texto ajeno o incompleto.
2. Configurar fuentes y secretos en Lovable. Establecer
   `EDITORIAL_AUTOMATION_PAUSED=true` para la primera publicación.
3. Integrar el cambio en `main`, revisar la vista previa y pulsar **Publicar**.
   Comprobar portada, noticias históricas, estándares, autenticación y edición.
   La pausa detiene únicamente el motor nuevo; comprobar que ningún cron siga
   apuntando a una versión antigua de Lovable.
4. Verificar desde el servidor la conectividad con cada feed, página oficial,
   imagen y Supabase. No llamar a endpoints públicos para probar escritura.
5. Inspeccionar `cron.job` de Supabase: nombres, frecuencias y destinos. Los
   archivos históricos muestran intervalos de 1/3 horas y un cambio por ID a
   12 minutos; no prueban la frecuencia o el destino actual. Registrar en un
   lugar seguro la configuración previa antes de modificarla.
6. Con la programación detenida, quitar la pausa y hacer un **GET autenticado**
   a `/api/public/hooks/editorial-cycle` con header `x-editorial-key`. Es un
   dry run: lee fuentes y candidatos, pero no inserta artículos ni logs.
   Revisar `warnings` y cada disposición `publish`/`review`.
7. Autorizar un piloto controlado con **POST autenticado** al mismo endpoint.
   Revisa los artículos resultantes y la mesa de pendientes antes de habilitar
   cron. `inserted` incluye borradores; `published` y `queued` son distintos.
8. Solo después del piloto, reutilizar el job 3 confirmado para este dominio cada 12 minutos. La plantilla SQL adjunta
   no se ejecuta por Codex, exige el respaldo y deja ese job inactivo para el piloto. Mantener límites de
   10 publicaciones y 10 temas pendientes por ciclo, con deduplicación. La
   captación tiene cuatro workers y un presupuesto de 60 segundos, y la
   publicación otro de 60 segundos; los límites alcanzados se informan.
9. Verificar durante el primer día notas completas, licencias, imágenes,
   duplicados, errores de fuentes y volumen. En Search Console comprobar
   canónicas, indexación, datos estructurados y `sitemap-news.xml`.

El endpoint antiguo `/api/public/hooks/ingest-news` es un alias con las mismas
reglas y autenticación. GET ya no publica. POST sin secreto devuelve 401 y un
secreto sin configurar devuelve 503. Actualizar los headers del cron es un
prerrequisito: publicar código solo no completa la activación.

## SEO y contenido histórico

Se mantienen atribuciones y firmas; un medio se declara como `Organization`,
no como una persona inventada. Las guías/perfiles/listados usan `Article`.
Los pendientes y extractos no se incluyen en sitemaps; el de noticias considera
la ventana de 48 horas, sin fechas futuras. Un fallo de base devuelve 503 en
vez de fingir un sitemap vacío correcto. No se inventa una fecha de modificación.

Los artículos recortados existentes no se rellenan copiando otra web. Revisar
fuentes/permiso y reconstruirlos con material autorizado o trabajo editorial
propio; conservar su URL y registrar correcciones. Se requiere respaldo de las
filas antes de aplicar cambios históricos. Ese paso está pendiente de acceso y
material verificable, y no forma parte de las escrituras de esta propuesta.

## Pruebas locales

Desde el checkout existente (no crear worktrees):

```sh
bun test scripts/editorial-source-rules.test.ts scripts/editorial-pipeline.test.ts
npx tsc --noEmit
npm run build
npm run dev -- --host 0.0.0.0 --port 3000 --strictPort
```

En el entorno preparado, Bun está en
`/workspace/.cloud-tools/node_modules/.bin/bun`.
Las pruebas de integración sustituyen la base y **todas** las peticiones de red.
No tocan producción. Para una comprobación local sin secretos: GET a
`/estandares-editoriales` debe renderizar la política; GET/POST al hook sin
configurar debe devolver 503 y no escribir datos.

## Pausa y reversión

Antes de activar, conservar una exportación segura de artículos e ingestion logs
y la configuración del cron. Los cambios no requieren migraciones de esquema.

- Si el piloto falla, activar `EDITORIAL_AUTOMATION_PAUSED=true` y detener su
  job. No ampliar el piloto ni eliminar contenido sin respaldo.
- Antes de integrar, basta con conservar `main`: la rama de propuesta no cambia
  la web pública ni sus datos.
- Después de integrar, revertir el commit de esta propuesta con `git revert`,
  enviar el commit de reversión a `main` y volver a pulsar **Publicar** en
  Lovable. No usar `reset --hard` ni force-push; preservar cambios posteriores.
- Restaurar el cron previo solo después de revisar su destino y seguridad.
  Restaurar datos históricos requiere el respaldo; revertir Git no deshace
  artículos insertados, correos enviados ni operaciones de base.

## Preparación confirmada por el operador

El operador confirmó que el job 3 (`editorial-cycle-hourly`) está activo cada
12 minutos y llama a `/api/public/hooks/editorial-cycle`. Creó su respaldo
en `editorial_ops.cron_backup`, sin cambiar la tarea. También confirmó un
único registro Vault `editorial_cron_secret` y comparación satisfactoria con
el valor introducido. Esto no verifica aún el valor cargado en la web.
Configuró `EDITORIAL_AUTOMATION_PAUSED=true` en Lovable. La versión publicada,
el piloto, los headers del cron y las fuentes autorizadas siguen pendientes
de comprobar; no crear un segundo job editorial.

### Diagnóstico en vista previa sin quitar la pausa

Un GET autenticado a `/api/public/hooks/editorial-cycle?inspect=1` permite
consultar fuentes y candidatos manteniendo `EDITORIAL_AUTOMATION_PAUSED=true`.
Devuelve `paused: true`, `dryRun: true` e `inserted: 0` y no escribe artículos
ni registros. Un POST con ese parámetro no puede saltarse la pausa.
La vista previa de Lovable bloqueó pg_net con 401 de texto plano; el operador
confirmó desde su navegador autenticado HTTP 200 y la pausa activa. No cambiar
secretos para resolver esa protección ni asumir que producción ya está validada.

### Diagnóstico de conexiones a fuentes

La inspección pausada distingue HTTP de la fuente, tiempo agotado, códigos de
conexión (por ejemplo ENOTFOUND), redirecciones fuera del sitio, XML inválido,
respuestas que no son RSS/Atom y canales sin entradas utilizables. No devuelve
mensajes crudos de excepciones ni credenciales. Se admiten hasta tres
redirecciones HTTPS dentro del mismo origen; una redirección a otro dominio
requiere revisar y corregir explícitamente la URL configurada.

El bloqueo inicial 403 del túnel de Codex se resolvió con la herramienta
de permisos de red, con alcance de turno. Una consulta posterior devolvió
HTTP 200. La captación real produjo 29 candidatos: 21 notas de eventos
elegibles por reglas (13 de Auditorio y 8 de OCESA) y 8 temas/comunicados
pendientes de Quién y Miss Universe. Fue una lectura sin escrituras ni logs
en Supabase; ese resultado no valida la publicación ni el cron de Lovable.

### Arranque en borradores y fuentes de eventos

`EDITORIAL_PUBLISH_VERIFIED` ausente o distinto de `true` hace que todos los
candidatos se guarden privados y pendientes al ejecutar un POST con la pausa
desactivada. El GET siempre es una simulación. Solo establecerlo en `true`
tras validar el piloto, las fuentes y los permisos de imagen. La pausa
`EDITORIAL_AUTOMATION_PAUSED=true` sigue deteniendo cualquier POST.

Auditorio Nacional y OCESA consultan sus páginas oficiales, sin suponer que
existe un feed RSS. `eventOnly` evita interpretar su portada como RSS y
`discoverEvents` examina hasta seis enlaces de detalle del mismo origen, sin
rastrear recursivamente. Solo datos estructurados completos, vigentes y
verificables producen notas; no se copia la descripción del organizador.
Auditorio usa microdatos de la cabecera principal, con el recinto y su
ubicación respaldados por el Organization oficial (CDMX/MX). Solo se utiliza
el día: las horas de sus distintos campos difieren. OCESA usa matrices JSON
embebidas en los registros de su aplicación Next; se leen sin ejecutar scripts.
Se exige evento no eliminado, nombre, día, recinto, ciudad, país y URL del mismo
origen. Las descripciones no se guardan ni se reformulan.
Ambos formatos se comprobaron contra páginas oficiales reales. Mantener
la inspección en Lovable antes de habilitar escrituras y publicación.

Feeds retirados tras el diagnóstico de Lovable: Sash Factor (530),
Missosology (526), Vanidades (404) y Global Beauties (timeout). Se pueden
reincorporar mediante `EDITORIAL_OFFICIAL_SOURCES` tras validar su URL.
Quién continúa detectando temas privados y Miss Universe continúa como
fuente primaria, sin permiso implícito para copiar artículos.

La plantilla SQL ahora modifica exclusivamente el job 3 y no crea tareas
duplicadas. `scripts/editorial-cron-restore.sql` restaura la configuración
respaldada. Estos archivos están preparados pero no ejecutados ni comprobados
contra el servidor de base de datos. No requieren migraciones de tablas.

### Portadas originales y comprobación de Supabase

Las notas de eventos sin fotografía autorizada usan tarjetas informativas
originales en JPEG 1200×630. El endpoint `/api/public/editorial-cover` no
consulta bases de datos, fotos externas ni modelos de IA. La fuente Playfair
Display está incluida con licencia SIL OFL y referencia/verificación SHA-256
en `src/lib/editorial/assets`. Su diseño identifica el arte como ilustración
editorial. La URL contiene solo los datos públicos de título, fecha y lugar.
Una prueba HTTP real en desarrollo devolvió 200, image/jpeg y 68.196 bytes.
El mismo endpoint deberá verificarse en Lovable y en el dominio publicado.

El ciclo comprueba con SELECT las columnas que usará el publicador y las
categorías necesarias. Si faltan, el GET devuelve `blocked: true` y códigos
de error sin exponer registros; el POST se detiene antes de escribir. Esa
comprobación acredita lectura/esquema, no permisos de escritura. El primer
piloto debe mantenerse en `draftsOnly: true`.

La integración de Discovery API de Ticketmaster es opcional mediante
`TICKETMASTER_API_KEY`, solo de servidor. Se consulta su API oficial para
México/Estados Unidos, sin redirecciones ni valores de clave en logs. No hace
falta configurarla para usar los lectores comprobados de Auditorio/OCESA.
Sus pruebas usan respuestas simuladas; la integración con una clave real
todavía no está comprobada. Revisar las condiciones/cuotas del proveedor.

### Piloto de un solo borrador

Después de desactivar y comprobar el job 3, y manteniendo
`EDITORIAL_PUBLISH_VERIFIED` ausente/false, cambiar temporalmente
`EDITORIAL_AUTOMATION_PAUSED` a `false` en la vista previa. Un POST autenticado
a `/api/public/hooks/editorial-cycle?pilot=1` selecciona como máximo un evento
completo verificado y lo guarda privado, aunque el interruptor de publicación
estuviera en true. No guarda perfiles ni temas secundarios como sustituto.
Sin eventos elegibles responde `blocked: true` sin escribir logs ni noticias.
La pausa sigue prevaleciendo sobre el piloto. Tras la solicitud, restablecer
la pausa a true antes de revisar el borrador. No pulsar Publicar para este
piloto; la escritura en Supabase sí es real y debe inspeccionarse en la mesa
editorial. Si `inserted=0` por duplicado, no equivale a un piloto de escritura
satisfactorio; revisar el borrador existente en lugar de reintentar a ciegas.

### Diagnóstico de propagación de secretos

El GET autenticado `?status=1` devuelve `runtimeVersion: pilot-config-v2`,
`pauseState` (true/false/missing/invalid) y los modos efectivos, sin consultar
fuentes o Supabase ni devolver credenciales. `EDITORIAL_AUTOMATION_PAUSED`
debe ser exactamente `false` para permitir escrituras: ausente o inválido
mantiene la pausa. La vista previa respondió repetidamente con pausa true
aunque el operador indicó que recreó el secreto en false. La causa de esa
propagación no está confirmada; no asumir un error en la base de datos.
Comprobar la versión y la configuración efectiva antes de repetir el POST.
