# Agenda de Espectáculos: implementación y activación

## Qué se entrega

Una agenda independiente de `articles`, con jerarquía país/región/ciudad/recinto, eventos, temporadas, funciones, rangos de precios, venta oficial, imágenes con permisos, historial de cambios y registro de comprobaciones. La base aplica RLS: lectura pública de fichas publicadas y recintos verificados; escritura solo de administradores. Las actualizaciones son transaccionales y no crean otra ficha por cambiar fecha o precio.

Rutas públicas: `/agenda`, `/agenda/evento/:slug`, `/agenda/ciudad/:slug`, `/agenda/recinto/:slug`, `/agenda/festival/:slug`. Administración: `/admin/agenda`. Filtros, listado, calendario mensual paginado, enlaces de boletos, Google Maps y noticias relacionadas. Portada gráfica propia cuando no hay foto autorizada. Se conservan diseño y categorías del portal.

Se incluyen 121 ciudades y 61 recintos **candidatos**, que no se publican como verificados. No se presenta una ciudad como cubierta por tener nombres en el inventario. Un domicilio, municipio, cambio de patrocinador o capacidad debe verificarse antes de activar el recinto. Se incluyen dos eventos reales del Auditorio Nacional con seis funciones comprobadas en sus páginas oficiales el 13/10/2026. Los horarios no extraídos con certeza permanecen pendientes; no se reutiliza una hora de otra presentación. El piloto no publica noticias.

## Instalación en producción

1. Desplegar la rama `codex/editorial-verificado-20261008` en Lovable. Subir a GitHub no equivale a desplegar.
2. Puedes ejecutar **`scripts/agenda-activate.sql`** como instalación completa en una transacción: incluye estructura, inventario, piloto real y máximo de 50 noticias/día. Los pasos 2–4 siguientes son la alternativa por archivos separados.

3. Ejecutar `scripts/agenda-install.sql` en Cloud → SQL editor. Crea tablas, índices, políticas y RPC; no modifica noticias ni roles existentes. Se ha probado en PostgreSQL aislado y es repetible.
4. Ejecutar `scripts/agenda-inventory.sql`. Registra ciudades y candidatos. La única fuente inicialmente habilitada es la cartelera pública del Auditorio Nacional, comprobada HTTP 200; `robots.txt` no restringe `/cartelera`. Esto no da derechos sobre fotos ni sobre el texto del sitio. OCESA y Ticketmaster quedan deshabilitados hasta comprobar acceso y condiciones.
5. Opcional: ejecutar `scripts/agenda-pilot.sql` para importar el piloto real y verificar las fichas públicas. No crea material de prueba. Puede repetirse sin duplicar fichas o funciones.
6. Actualizar el conector MCP: deben aparecer `list_agenda`, `get_agenda_directory`, `upsert_agenda_catalog` y `upsert_agenda_event`.
7. Configurar `AGENDA_AUTOMATION_ENABLED=true` en el servidor de Lovable y ejecutar `scripts/agenda-cron.sql`. Reutiliza `EDITORIAL_CRON_SECRET` del servidor y `editorial_cron_secret` de Vault. No altera los jobs editoriales ni Instagram. Si falta Vault, detener instalación del cron y corregir esa configuración; nunca colocar la clave en un SQL compartido.
8. Comprobar `/admin/agenda`: ciclo, logs, fuentes, fichas, cambios y cobertura. Confirmar una ejecución del cron y su respuesta HTTP; el cron puede informar éxito al encolar aunque el hook falle.

**No se han ejecutado estos SQL ni activado el cron en producción desde Codex.** No hay credencial administrativa ni herramienta de despliegue en esta sesión. La instalación y las comprobaciones locales no prueban que Lovable esté ejecutando la agenda.

## Descubrimiento automático

JSON-LD, enlaces de RSS/Atom oficiales, carteleras Auditorio Nacional/OCESA mediante los adaptadores existentes y Ticketmaster Discovery opcional. Cada fuente necesita acceso documentado y recintos verificados. Los casos ambiguos se registran para revisión, no se publican.

La cola persistente `agenda_source_pages` descubre hasta 200 enlaces de cartelera por página, consulta tres páginas por fuente y cinco fuentes por ciclo, con un presupuesto de 90 segundos y documentos de máximo 2 MB. El backlog adelanta la siguiente consulta a 30 minutos; datos lejanos se revisan semanalmente, cercanos diariamente y próximos siete días cada doce horas. Los recintos desconocidos con ciudad identificable se incorporan como candidatos privados a partir de datos estructurados oficiales. Requieren verificación antes de publicar; el sistema no adivina su dirección ni los certifica automáticamente.

El proceso mantiene las descripciones editoriales y fotos aprobadas, nunca las reemplaza con texto promocional o imágenes sin licencia. Si una reprogramación no permite identificar una función anterior de forma estable, queda en revisión. Desaparición de la página, fallo de red o boletos agotados no equivalen a cancelación. Las cancelaciones usan un estado explícito de la fuente. Cambios individuales no cancelan todas las funciones de una temporada.

Ticketmaster exige `TICKETMASTER_API_KEY` y autorización de uso vigente. No se contrató ni habilitó una API de pago. La fuente debe usar `https://app.ticketmaster.com/discovery/v2/events.json` con filtros de país/ciudad/recinto pertinentes. La clave nunca se guarda en la URL del catálogo. No asumir que ese proveedor cubre todo un país. La paginación/cobertura adicional de un proveedor se debe configurar mediante sus filtros y fuentes de consulta, conforme a límites y permisos.

Se revisan diez enlaces de boletos pendientes por ciclo, con destinos oficiales permitidos y redirecciones acotadas. 404/410 se marcan inválidos; 403, bloqueos o redirecciones ajenas se marcan no verificados. HTTP 200 no acredita por sí solo disponibilidad ni un precio; esas condiciones solo se toman de la oferta oficial comprobada.

## Administración y expansión internacional

Los recursos se pueden gestionar desde el editor validado de `/admin/agenda` o desde MCP. `get_agenda_directory` devuelve ciudades, recintos y fuentes; `upsert_agenda_catalog` incorpora ubicaciones verificadas y condiciones de acceso. `upsert_agenda_event` guarda ficha y funciones por claves estables, fuentes y fechas de verificación. Las fichas de agenda no consumen la cuota de noticias.

No basta cargar una lista de ciudades para completar México, Estados Unidos o Latinoamérica. Las nuevas fuentes se habilitan tras verificar acceso, programación y condiciones. Los candidatos del inventario son una lista de trabajo, no una afirmación de actividad. Las tareas de investigación con MCP pueden ampliar el directorio conforme a esas reglas; no están programadas automáticamente por esta sesión.

Métricas exactas agregadas: recintos identificados/verificados, fuentes activas, eventos próximos, pendientes, actualizaciones recientes, enlaces con comprobación HTTP e imágenes pendientes. El editor de registros usa listados acotados (1,000 eventos/10,000 funciones); la RPC `agenda_coverage` calcula totales en base de datos para evitar presentar ese límite como cobertura total.

## Imágenes, precios y SEO

Imágenes externas solo con permiso, procedencia y alt. CC BY exige crédito y enlace de licencia. La portada gráfica de 1200×630 reutiliza el generador propio del portal y no simula fotografías. Usar miniaturas autorizadas y optimizadas al registrar fotos; una URL de un original grande no se convierte mágicamente en una miniatura.

Precios originales, monedas ISO, condiciones de cargos y enlaces por función. Valores faltantes: consultar precios/hora por confirmar. No usar reventa como venta oficial ni modificar URLs para eludir unicidad de fotos.

Canonical estable, metadatos de ficha, Event JSON-LD con información comprobada y sitemap paginado `/sitemap-agenda.xml`, anunciado en robots.txt. Filtros y páginas vacías no indexables; los eventos pasados se conservan, pero salen de próximos. Las temporadas abiertas permanecen visibles sin inventar funciones diarias.

## Pruebas y costos

Pruebas unitarias: `bun test scripts/agenda.test.ts`. SQL real aislado, sin tocar producción:

```
npm --cache /tmp/agenda-npm-cache --prefix /tmp/agenda-db-test install --no-audit --no-fund @electric-sql/pglite@0.5.9
AGENDA_TEST_PGLITE_MODULE=/tmp/agenda-db-test/node_modules/@electric-sql/pglite/dist/index.js node scripts/agenda-database-test.mjs
```

Pruebas funcionales de servidor con una API local de fixtures y PostgreSQL: listado, filtros, calendario, fichas, 404 y sitemap. Los fixtures nunca se importan en producción. La migración comprueba RLS, guardado repetible, historial, métricas y piloto real. No se ha probado la red de cada proveedor ni el catálogo mundial.

No hay un nuevo proveedor de pago ni una API de IA en el servidor. Persisten costos del plan de alojamiento, consultas e imágenes. No se pueden cuantificar tarifas ni saldo desde esta sesión. Los límites por ciclo evitan rastrear miles de páginas de golpe; escalar frecuencia o proveedores requiere medir consumo real.
