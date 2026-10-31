# Reactivación del RSS de noticias

`scripts/v2-rss-recovery.sql` instala los cupos atómicos de las migraciones 0012 y 0014 y ejecuta `v2-rss-reactivate.sql`, que crea la tarea `v2-ingest` si falta, la habilita si estaba pausada y fija su frecuencia a cada 30 minutos. Deshabilita duplicados del endpoint exacto sin borrar su historial; no modifica agenda ni tareas retiradas. Reutiliza el secreto existente de `ge_config` y encola una petición inmediata.

Ejecutar el archivo en el SQL Editor del proyecto. Para instalar también la agenda internacional, `scripts/v2-automation-activate.sql` reúne ambos procesos en una sola ejecución, con límite habitual de 50. Codex no tiene acceso de escritura a esta base en la sesión actual, así que entregar el archivo no significa que la tarea se haya reactivado.

Después consultar `v2-rss-check.sql`: muestra el cron, el estado HTTP de la solicitud registrada y las últimas corridas reales. El ID de petición solo confirma que se encoló; un HTTP 200 con cero publicaciones no prueba que existan novedades ni cupo.

El 30 de octubre se comprobaron **60 noticias creadas entre 18:31 y 18:32 de Bogotá**. El motor nuevo tiene un máximo aprobado de **50 al día**; el propietario autorizó después una única tanda adicional de hasta cinco, con tope excepcional de **65 solo el 30 de octubre en Bogotá**. La migración 0014 y el motor aplican la misma excepción, que caduca el **31 de octubre a las 05:00 UTC (00:00 Bogotá)** sin otra tarea ni cambio manual. Si se instala después, el límite será ya 50 y no se recupera el cupo excepcional. El contador se reinicia al cambiar el día en America/Bogota. No aumentar el límite ni eliminarlo sin una instrucción explícita del propietario.

También se corrigió el contador del administrador para que use el día de Bogotá y publicaciones reales; antes usaba la medianoche del servidor UTC. El panel ahora informa cuándo el cupo está agotado y cuándo fue su última ejecución registrada.
