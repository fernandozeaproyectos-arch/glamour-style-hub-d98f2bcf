# Reactivar noticias y agenda sin desplegar código

Comprobación pública del 31 de octubre de 2026 a las 12:56 de Bogotá: 12 noticias creadas hoy, agrupadas a las 03:17, 07:17 y 11:17; última a las 11:17. Hay 42 eventos y la última incorporación fue a las 02:00 de Bogotá. Las fuentes RSS de noticias registran lectura a las 11:17 sin errores. Estos datos demuestran actividad y un patrón de cuatro horas en noticias; no sustituyen la lectura del cron o de registros privados.

La agenda internacional está instalada (la consulta anónima a sus tablas privadas es rechazada, correctamente). El propietario confirmó antes la tarea v2-agenda activa cada media hora. Esta sesión no dispone de acceso SQL de escritura ni de una sesión administrativa válida, por lo que no se afirma haber cambiado el cron en producción.

Ejecutar `scripts/v2-news-events-resume.sql` completo en SQL Editor. Reutiliza la clave existente, crea o reactiva exactamente una tarea por endpoint, corrige ambos horarios a `*/30 * * * *`, conserva historiales y solicita una pasada inmediata de cada motor. No tiene fecha de finalización. No cambia Instagram, fuentes desactivadas voluntariamente, datos publicados ni el límite aprobado de 50 noticias al día.

Los dos endpoints ya existen en producción: cambiar su programación no requiere publicar otra versión de la web. Una consulta encolada no equivale a una respuesta HTTP correcta ni a una publicación nueva. Para comprobarlo, ejecutar después `scripts/v2-news-events-check.sql`: devuelve programación, respuestas HTTP y últimos resultados editoriales. Cuando no hay candidatos nuevos válidos, una ejecución puede terminar con cero publicaciones sin que la tarea esté detenida.

Prueba aislada: `PGLITE_MODULE=... node scripts/v2-news-events-resume-test.mjs`. Comprueba corrección de la frecuencia, creación y reactivación, ausencia de duplicados activos, dos solicitudes inmediatas, conservación de fuentes e Instagram y diagnóstico sin secretos.
