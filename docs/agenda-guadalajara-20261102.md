# Guadalajara: filtro y ejecución inmediata

Comprobación de producción del 2 de noviembre de 2026:

- El hook responde con `x-agenda-runtime: 2026-11-02.1`: los lectores de la entrega anterior están desplegados.
- Guadalajara municipio tiene cuatro eventos próximos; la zona metropolitana tiene seis. Los dos nuevos son ZZ Top y Ricardo Montaner en Auditorio Telmex, Zapopan, insertados a las 06:30:37 UTC (01:30 de Bogotá).
- `/agenda?pais=MX&ciudad=Guadalajara` ya muestra los seis. `/agenda?ciudad=Guadalajara` mostraba solo cuatro porque no ampliaba la ciudad a sus municipios cuando faltaba el país.
- La corrección resuelve una ciudad única del inventario, como Guadalajara, a su país y zona. Conserva el país elegido explícitamente, la ciudad física de cada evento y la consulta literal cuando no hay una coincidencia única. Se aplica también a las otras zonas del inventario; se informa de los municipios incluidos.

Para lanzar una pasada ahora, `scripts/v2-agenda-run-now.sql` usa el secreto del cron desde `ge_config`, sin imprimirlo. Anticipa solo fuentes habilitadas sin fallos ni reserva activa. Respeta las fuentes pausadas y la espera por errores de proveedores. No crea ni modifica tareas, noticias ni Instagram. El `solicitud_id` confirma una solicitud HTTP encolada, no publicaciones; la creación efectiva se verifica después en `ge_agenda_runs` y la agenda pública.

El script se validó en PostgreSQL embebido con casos de fuente sana, pausa, reserva activa, espera por errores y secreto ausente. Solo solicita una ejecución; las siguientes siguen el cron existente de 30 minutos. Codex no pudo enviarla directamente porque su conexión privada devuelve `Invalid API key` y no hay sesión de administrador de producción en este entorno.

La autorización permanente permite publicar todos los eventos verificados que se encuentren, sin cupo diario. La petición de 31 nuevos diarios por cada uno de los 303 recintos activos equivaldría a 9.393 inserciones nuevas al día. Es una meta solicitada, no un volumen demostrado de eventos anunciados. No crear duplicados, cambiar ciudades ni inventar fechas para satisfacerla.
