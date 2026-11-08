> Corrección posterior de cadencia: usar intervalos fijos :00/:30. El panel de producción confirmó una corrida de las 22:00 Bogotá con cero noticias por bloqueo de ventana móvil, pese a que la última edición había publicado a las 21:30:10–14. La reparación `scripts/v2-news-half-hour-fix.sql` conserva la atomicidad y el historial, permite la siguiente edición sin choque de segundos y solicita una corrida inmediata. No requiere publicar la web. La prueba de regresión usa cinco reservas del intervalo anterior todavía dentro de los últimos treinta minutos y comprueba que no impiden las cinco del intervalo nuevo.

# Noticias continuas, sin cupo diario

Autorización permanente del propietario del 7 de noviembre de 2026: eliminar la pausa de 50 noticias/día, para hoy y para todas las fechas posteriores. El contador diario es informativo. Mantener cinco noticias por ejecución y cinco en ventana móvil de treinta minutos, controles de duplicados, imágenes, actualidad y pertinencia regional. Un fallo o una pasada sin candidatos no desactiva el cron.

## Activación

1. Publicar el código de esta versión en Lovable.
2. Ejecutar completo `scripts/v2-news-continuous.sql` en el SQL Editor de la base de producción. Sustituye el trigger diario por uno que conserva solo el ritmo de treinta minutos, conserva las reservas históricas, reactiva únicamente el cron existente `v2-ingest`, confirma su horario y encola una ejecución inmediata. No muestra secretos. No crea tareas duplicadas ni cambia agenda o Instagram.
3. Comprobar el resultado HTTP de la solicitud devuelta y los artículos publicados. Repetir el SQL es idempotente respecto al cron y no restablece contadores; cada ejecución manual sí encola una solicitud, y el control atómico evita exceder el ritmo.

No ejecutar los scripts antiguos de recuperación que reinstalan 50/día. La migración `0024_news_without_daily_quota.sql` contiene el mismo cambio. No se ejecutó este SQL en producción desde Codex: la conexión disponible para consultar el portal no concede edición de la base.

## Evidencia

El RSS público tenía cincuenta noticias del 7 de noviembre de 2026 en Bogotá; la última fecha registrada era 09:30:13 UTC, 04:30:13 Bogotá. El hook respondió sin autenticación con 401 y el marcador `mexico-latam-first-20261107`, comprobando el despliegue de la política regional. No se atribuye a un fallo de la conexión ni se confunde el marcador con una publicación real.

Pruebas del motor: continúa a partir de cincuenta y mil acumuladas y ya no depende de una consulta del contador diario. PostgreSQL embebido: permite publicar después de setenta y cinco reservas previas, rechaza la sexta noticia en treinta minutos, conserva historial, reutiliza la única tarea y deja la agenda igual. Estas pruebas no acreditan que el SQL se haya instalado en producción ni que una nueva noticia se haya publicado allí.
