# Agenda internacional 2.0 — RSS y carteleras independientes

## Qué está implementado

El catálogo suministrado por el propietario está íntegro: **17 países, 50 ciudades y 304 recintos**, después de eliminar la repetición de Bill Graham Civic Auditorium y registrar Complejo Forja como reemplazo candidato. Orfeo Superdomo conserva la anotación de inactivo. La instalación registra los recintos como candidatos privados; no inventa cobertura ni eventos para llenar ciudades.

La agenda tiene una tarea propia `v2-agenda`, cada **30 minutos**, dirigida a `/api/public/hooks/agenda`. No depende de que se publiquen noticias ni consume el cupo de cinco noticias por tanda o 50 al día. El hook de noticias conserva su ingesta y revista. Hasta instalar la migración, mantiene la agenda RSS anterior; después deja de producir eventos por inferencia de titulares y usa el módulo independiente.

El lector acepta:

- RSS y Atom: obtiene los enlaces y busca la ficha específica del evento. `pubDate` y `updated` nunca se usan como fecha del espectáculo. Se aceptan campos de inicio explícitos del evento.
- Calendarios iCalendar: lee fechas y zonas horarias explícitas. Las recurrencias que no pueda expandir con certeza se dejan fuera; no inventa funciones.
- Carteleras con JSON-LD y adaptadores acotados para OCESA y Auditorio Nacional. Puede descubrir los feeds RSS enlazados en una página.

La primera configuración contiene **26 direcciones de consulta en los 17 países**. Son objetivos configurados para comprobar, no 26 fuentes declaradas exitosas. No todos los 304 recintos tienen una cartelera enlazada; el panel distingue candidatos y recintos realmente verificados. Se admiten otras ciudades y recintos que aparezcan identificados en las fuentes oficiales, y el administrador puede añadir otro RSS o cartelera.

## Datos, imágenes y actualizaciones

- Cada función tiene una huella por espectáculo, recinto, ciudad y fecha/hora. Una página puede anunciar varias funciones: ya no se exige una URL de fuente distinta para cada una.
- Los reintentos no duplican registros. Las fuentes tienen reservas temporales en la base para impedir que dos ejecuciones las procesen a la vez.
- Las filas manuales existentes se conservan. Una fuente no puede editar registros gestionados por otra.
- Se guardan fechas verificadas; si solo hay día, se muestra **Horario por confirmar**. La fecha de calendario se mantiene en datos estructurados y la zona horaria del recinto se usa al mostrar horas confirmadas.
- Las cancelaciones explícitas dejan de aparecer entre los próximos eventos y conservan una ficha informativa. Reprogramaciones ambiguas se dejan en revisión.
- Cada evento requiere una fotografía distinta, incluso para funciones del mismo artista. Las sustituciones conservan relevancia y licencia; miniaturas y recortes del mismo archivo no cuentan como fotos diferentes.
- Para eventos nuevos, se acepta la imagen de una fuente con licencia abierta explícita y crédito, o se busca una foto en Wikimedia Commons con identidad exacta comprobada en Wikidata. Se comprueban autoría, licencia reutilizable, URL y MIME. Una imagen que simplemente devuelve 200 no demuestra permiso de uso.
- Si no existe foto adecuada del artista, solo se admite una fotografía arquitectónica identificada del recinto, etiquetada como tal. No se usa la actuación de otra banda como foto de un concierto nuevo. Las imágenes de archivo no se presentan como fotografías de un espectáculo futuro.
- Las fotos llevan procedencia, licencia y leyenda; no se usan tarjetas tipográficas como fotografías. Si no se resuelve una imagen válida, el evento queda en revisión privada con un motivo.
- La agenda pública permite filtrar por país y ciudad. No limita la cobertura a México ni a las ciudades de la lista inicial.

## Seguimiento

En **Admin → Eventos** hay un resumen por país de ciudades, recintos y verificaciones, la actividad de las fuentes, los motivos de error y los resultados de las últimas ejecuciones. Una función privada consulta el cron real y devuelve solamente número de tareas, estado y frecuencia; no devuelve comandos ni secretos.

El ciclo revisa hasta 40 fuentes pendientes con concurrencia máxima de cuatro y un presupuesto de ejecución de 200 segundos. Recorre las fichas mediante un cursor persistente. Si alcanza el presupuesto, conserva el trabajo pendiente para una pasada posterior. Los fallos de acceso usan espera progresiva; no se eluden robots, autenticación, paywalls o bloqueos. La tarea sigue ejecutándose cada 30 minutos aunque una fuente no tenga novedades. Esto no promete un evento nuevo cada media hora ni que todas las carteleras puedan consultarse automáticamente.

## Activación

Si también falta reactivar el RSS de noticias, **`scripts/v2-automation-activate.sql` reúne ambos instaladores en un solo archivo**, mantiene 50 noticias diarias y programa los dos procesos cada 30 minutos. Ejecutarlo después de publicar el código. No es necesario aplicar además los instaladores separados.

1. Publicar este commit en Lovable desde la rama conectada `codex/editorial-verificado-20261008`.
2. Ejecutar una vez **`scripts/v2-agenda-activate.sql`** en el SQL Editor del proyecto 2.0. Incluye la migración `0013`, inventario y programación. Reutiliza `ge_config.cron_secret`; no pide claves nuevas. Si encuentra varias tareas para el endpoint exacto, se detiene para no duplicarlas. No modifica el cron de noticias ni tareas retiradas cuyo endpoint termina en `agenda-cycle`.
3. Abrir **Admin → Eventos** y confirmar una sola tarea activa cada 30 minutos. En la próxima pasada comprobar los contadores y, si hubo inserciones, los ID y URL reales guardados en el informe. Un éxito de `cron.job_run_details` solo prueba que se encoló una llamada HTTP, no que se publicaran eventos.
4. Comprobar `/agenda`, sus filtros y las portadas. Las consultas públicas conservan compatibilidad mientras el SQL está pendiente; los hooks conservan el flujo RSS anterior hasta instalar la nueva agenda. No recurren a ese flujo como sustituto si una fuente del módulo ya instalado falla.

La instalación es aditiva y no toca tablas retiradas `articles` o `agenda_*`. No requiere IA, una API de pago ni créditos del chat de Lovable para investigar o redactar; sí utiliza recursos normales de alojamiento, base de datos y consultas HTTP.

## Evidencia disponible y límites

- Se comprobó la lectura real de OCESA: cinco funciones futuras detectadas en una pasada. Esto fue una prueba de lectura, **sin inserciones en producción**.
- La lectura de Auditorio Nacional respondió, pero la primera rotación no aportó eventos futuros válidos; no se declaró cobertura por ello.
- Se comprobó una fotografía real de archivo de Gloria Trevi en Commons, con autor y licencia CC BY 3.0. No equivale a haber resuelto la portada de cada candidato.
- Las fuentes internacionales adicionales no se han verificado todas desde Codex: este entorno restringe sus dominios. Se guardó una ampliación de destinos en el borrador de configuración, todavía pendiente de publicación. La conectividad de la web desplegada debe comprobarse en sus propios registros.
- No hay credenciales de escritura de producción en esta sesión. No se ejecutó el SQL, no se publicó la web y no se comprobó una corrida automática de este módulo. Subir el código no equivale a activarlo.

## Pruebas y mantenimiento

- `bun test scripts/v2-agenda.test.ts`: parser, RSS, fechas, zonas, imágenes, identidad y seguridad.
- `bun test scripts/v2-agenda-worker.test.ts`: inserciones confirmadas, reintentos, funciones en una misma fecha, revisión, cancelaciones y errores.
- `bun test scripts/v2-home-events.test.ts`: la portada conserva eventos internacionales y sus fotos.
- Ejecutar los archivos con mocks en procesos separados para aislar sus dependencias simuladas.
- SQL aislado: `PGLITE_MODULE=/ruta/a/pglite/dist/index.js node scripts/v2-agenda-database-test.mjs`.
- `node_modules/.bin/tsc --noEmit` y `npm run build`.
- Si se cambia el catálogo, ejecutar `bun scripts/build-v2-agenda-seed.ts` para regenerar inventario e instalador. Las inserciones son idempotentes y conservan fuentes ya ajustadas por el administrador.

## Cobertura de toda la lista y ubicación por IP

La ampliación está documentada en [agenda-zonas-y-cobertura.md](agenda-zonas-y-cobertura.md). Incluye búsqueda automática para todo el inventario, RSS anidado persistente, prioridad geográfica y balance por recinto. Se instala con `scripts/v2-agenda-zones-install.sql` y requiere publicar el código. La preparación y las pruebas no demuestran eventos publicados en cada ciudad.
