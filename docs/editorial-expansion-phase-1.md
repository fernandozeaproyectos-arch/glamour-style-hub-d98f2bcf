> Actualización del 13/10/2026: el objetivo vigente es un máximo de 50 noticias por día, con tarea horaria de hasta cinco notas. El límite SQL y las instrucciones actuales reflejan ese cambio. La implementación de agenda se documenta en agenda-international.md.

# Ampliación editorial — fase 1

Autorización del propietario: 12 de octubre de 2026. Redacción original asistida por ChatGPT y publicación por MCP. Se reutilizan el portal, las categorías y la recopilación determinista de borradores. No se añade una API de pago.

## Horarios y límite

America/Bogota: 09:00, 12:00, 15:00, 18:00 y 21:00. Máximo ocho notas por edición y cuarenta por día. No se garantiza alcanzar el máximo: hechos, imágenes, capacidad y controles prevalecen sobre volumen. Aproximadamente la mitad de la producción diaria corresponde a celebridades y entretenimiento.

La tarea debe consultar `list_recent_articles` al comienzo y antes de cada publicación. Incluye `published_today`, `daily_limit`, filtro `query`, `category_slug` y paginación `offset`. El contador de lectura indica artículos actualmente publicados; la base mantiene además un contador de slots que no se devuelve al borrar/despublicar. El trigger es la autoridad para el límite.

`get_article` recupera contenido completo. `publish_article` admite `source_url`, `article_type` y `story_key` opcionales, manteniendo compatibilidad con los clientes anteriores. La clave normalizada forma un fingerprint único; reintentar la misma identidad devuelve el artículo existente sin crear otro. La coincidencia semántica todavía exige investigación: distintas claves para el mismo hecho no pueden detectarse automáticamente con este hash.

## Matriz de investigación

No confundir esta lista de fuentes candidatas con feeds activados o permisos de reproducción. Verificar en cada ejecución fecha, acceso, publicación original y condiciones de imagen.

| Cobertura                | Fuentes primarias que investigar                                                                   | Contraste y detección                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Farándula mexicana       | Artistas, representantes y entrevistas completas; TelevisaUnivision, Las Estrellas, ViX, TV Azteca | Medios de entretenimiento identificables; separar entrevistas originales de republicaciones |
| Comunidad latina EE. UU. | Telemundo, Univision, artistas, productoras y organizadores                                        | Prensa local y especializada con fecha y origen comprobables                                |
| Realities y televisión   | Sitios y canales oficiales del programa, emisora, productora y comunicados                         | No resultados filtrados, cuentas de fans o clips fuera de contexto como confirmación        |
| Colombia y región        | Caracol, RCN, Telefe, Chilevisión y emisoras correspondientes al hecho                             | Prensa nacional y local; verificar país, versión y temporada del programa                   |
| Conciertos y ferias      | Recintos, artistas, promotores, boleteras autorizadas y organismos de la feria                     | Prensa local para contexto; no deducir cancelaciones de la ausencia de boletos              |
| Certámenes               | Organizador nacional e internacional y resultados oficiales                                        | Entrevistas y medios acreditados, sin confundir ediciones                                   |
| Moda y belleza           | Casas, marcas, diseñadores y entidades especialistas                                               | Confirmación independiente para eficacia cosmética; publicidad no equivale a prueba         |
| Turismo y gastronomía    | Autoridades, museos, operadores, restaurantes y chefs                                              | Fuentes locales independientes; no fingir visitas o degustaciones                           |

Conservar la cobertura existente de Auditorio Nacional, OCESA y Miss Universe. No activar dominios o adaptadores sin probar su acceso y formato. El buscador de la tarea permite investigar fuentes adicionales sin convertir cada web en un feed de servidor.

## Activación requerida

1. Desplegar el código de esta rama en Lovable. Un push no equivale a despliegue.
2. Ejecutar `scripts/editorial-daily-limit.sql` desde Cloud → SQL editor. No deshabilita RLS ni modifica textos históricos. Impone el máximo global a nuevas publicaciones, también manuales, y coloca su fecha de publicación en el instante real.
3. Actualizar/refrescar el conector MCP para que aparezcan `get_article` y los nuevos argumentos.
4. Guardar el prompt de `docs/editorial-scheduled-task.txt` en las tareas de los cinco horarios. Si la interfaz solo admite una hora, cinco tareas separadas. Esta sesión no dispone de herramientas para editar su programación.
5. Comprobar una ejecución programada sin aprobación manual. Revisar por siete días publicaciones, descartes, bloqueos, duplicados y mezcla de categorías antes de exigir volumen sostenido.

No se ha ejecutado la migración en producción ni se han modificado tareas desde Codex. No hay nuevas cuentas o servicios de pago. El consumo del plan de ChatGPT, búsquedas y alojamiento aumenta con el volumen; sus límites y precio no son visibles en esta sesión. Si el plan impide terminar una edición, reducir volumen, no contratar otro servicio automáticamente.

## Fuera de esta fase

La agenda pública, modelo de recintos/eventos, filtros, vistas calendario/listado, Event JSON-LD y seguimiento de cambios requieren fases posteriores. Sus fichas no se almacenarán como artículos para rellenar las cuotas. Se conserva la identidad visual y el SEO actual.
