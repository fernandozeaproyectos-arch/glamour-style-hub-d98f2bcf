# Agenda: cobertura de toda la lista y prioridad por zona

## Alcance conservado

La lista original está en `src/lib/v2/agenda/venue-inventory.json`: **17 países, 50 ciudades y 304 recintos**. Bill Graham no se duplica; Orfeo Superdomo conserva la indicación de inactivo y Complejo Forja está incluido. Un recinto registrado no equivale a un evento anunciado.

La nueva búsqueda recorre todos los recintos activos, incluidos los que hoy no tienen eventos ni fuente enlazada. No se limita a las 26 fuentes iniciales. Usa el mismo ciclo de agenda, cada 30 minutos, sin crear otra tarea y sin consumir el cupo de noticias. Las reservas privadas reparten el recorrido por ciudades; una fuente fallida no bloquea el resto.

## Fuentes RSS y fechas reales

Se relacionan las fuentes existentes con sus recintos. Para los demás se busca el sitio oficial mediante identidad exacta, país y ciudad administrativa en metadatos públicos de Wikidata; una coincidencia ambigua queda en revisión. Ya se obtuvieron **20 sitios con esa evidencia**; varios están en las fuentes iniciales, por lo que no son 20 coberturas nuevas. Los sitios se consultan después para comprobar qué eventos aportan realmente.

La página oficial permite descubrir RSS, Atom, iCalendar y carteleras. Se priorizan sus feeds; los enlaces encontrados dentro de los calendarios se conservan para las siguientes pasadas. Antes se perdían al comenzar de nuevo desde la portada del recinto.

Se mantienen fecha explícita del espectáculo, identidad del recinto, fotografía real con licencia comprobada y foto distinta por evento. La fecha de publicación RSS nunca se usa como fecha del concierto. Si no hay novedades, se conserva el calendario futuro existente. No se crean eventos para llenar un hueco ni se inventa un RSS que el recinto no publique. Una sede inactiva o sin próximos anuncios puede seguir sin eventos: es un dato real, no un estado que se pueda solventar fabricando contenido.

Wikidata respondió HTTP 429 durante la auditoría local. El trabajador ahora limita sus peticiones, se detiene ante ese estado y pospone la búsqueda; el recorrido de fuentes ya enlazadas continúa. Los fallos técnicos no se consideran ausencia definitiva de una cartelera. La conectividad local de muchos sitios oficiales está restringida por el entorno de Codex; no se ha demostrado su lectura real ni su publicación en producción.

## Ubicación del visitante

El inicio y `/agenda` usan los metadatos geográficos aproximados que facilita la infraestructura por IP: `Request.cf` de Cloudflare o cabeceras de geografía de Cloudflare/Vercel/CloudFront. No se almacena ni se envía la IP a un servicio nuevo. Se protege el paso de `Request.cf` entre Cloudflare y TanStack.

Orden automático: ciudad/área metropolitana, otras ciudades a menos de 100 km cuando hay coordenadas, resto del país y otros destinos. La consulta local ocurre antes de limitar el listado global, para que un evento próximo del extranjero no desplace a los eventos de la zona. Los eventos conservan su ciudad y fecha reales; no se mueve su recinto al centro del área metropolitana.

Se incluyen Guadalajara/Zapopan, Monterrey/San Pedro, Dallas/Arlington/Irving, Houston/The Woodlands, Nueva York/Brooklyn y Guayaquil/Samborondón, entre otros. Los filtros explícitos tienen prioridad y permiten elegir todos los países, las 50 ciudades y los 304 recintos. La vista internacional se puede paginar.

Si la infraestructura solo entrega país, solo se prioriza ese país. Si no facilita geografía, se muestra la agenda internacional y los filtros. **Esto todavía debe comprobarse en el alojamiento publicado**: no se puede afirmar que haya detección de ciudad real solamente por las pruebas locales con cabeceras simuladas. `/api/public/agenda-location` informa país, ciudad aproximada y precisión; nunca devuelve la IP.

La portada, la agenda y sus respuestas personalizadas llevan `Cache-Control: private, no-store` y `CDN-Cache-Control: no-store` para que una ubicación no se comparta entre visitantes.

## Instalación

1. Publicar el código de este cambio en Lovable desde la rama conectada `codex/editorial-verificado-20261008`.
2. Ejecutar completo **`scripts/v2-agenda-zones-install.sql`**. Incluye prerrequisitos aditivos, la migración 0017, el inventario completo y los sitios identificados. Es repetible, conserva eventos e imágenes y no modifica ninguna tarea de noticias, agenda o Instagram. Reutiliza el cron de agenda existente.
3. Revisar `/api/public/agenda-location` desde un navegador real, `/agenda` y la sección de agenda del inicio. Confirmar que la ciudad/país corresponde a la red del visitante y probar el cambio manual de filtros.
4. En Admin → Eventos abrir **Todos los países, ciudades y recintos: cobertura real**. Cada recinto permanece en el balance aunque tenga cero eventos, con su motivo. El contador se obtiene por SQL sobre eventos realmente guardados y futuros; no se infiere de la cantidad de candidatos.
5. Tras una ejecución automática comprobar `report.discovery`, fuentes consultadas, publicaciones y portadas. No declarar completas las 50 ciudades hasta que haya evidencia de sus eventos y sus enlaces públicos.

No hay credenciales de escritura de producción ni herramienta de despliegue de Lovable en esta sesión: se ha preparado y probado el cambio; no se aplicó el SQL ni se publicó desde Codex.

## Comprobaciones

- Ubicación, áreas metropolitanas y prioridades con la ciudad local fuera del límite global.
- Metadatos nativos de Cloudflare, saneamiento, cuerpo POST y autorización intactos, respuestas sin caché compartida.
- RSS anidado persistente, fechas RSS que no se confunden con las del evento y rechazo de sitios ambiguos.
- SQL en PostgreSQL aislado: 304 recintos, 50 ciudades, 17 países; exclusión del recinto inactivo; reservas exclusivas y reparto por ciudad; permisos privados; recuentos reales; instalador completo ejecutado dos veces sin duplicar ni alterar cron.
- Pruebas anteriores de colector, fotos distintas, SEO, portada y trabajador de agenda.

## Recuperación tras la ejecución 2420

La respuesta aportada del ciclo `3b0ef847-2165-4a16-844e-63c9b663de5e` confirmó la instalación real de la búsqueda: 12 recintos comprobados, 2 fuentes enlazadas y 10 pendientes. Consultó 21 fuentes y dejó 14 errores de acceso o dirección; creó cero eventos. HTTP 200 fue transporte correcto, mientras `ok:false` indicó una ejecución con incidencias.

Correcciones posteriores, que solo requieren publicar el código y **no otro SQL**:

- Un vínculo previo deja de ser definitivo: si su fuente falla después de la verificación del recinto, vuelve a buscarse su sitio oficial. Se consulta metadata actual en vez de reutilizar siempre el sitio guardado en el archivo inicial. Una fuente pausada voluntariamente conserva su pausa.
- Si desaparece una ruta concreta con 404/410, el lector consulta la portada del mismo sitio oficial y descubre su RSS/cartelera actual. Se respetan sus reglas de robots. Este mecanismo no se aplica a 401/403, 429 ni errores de servidor.
- Se restauran los lectores HTML con año explícito de Teatro Metropolitano de Medellín, Gran Teatro Nacional de Lima y Conjunto Santander, presentes en el respaldo v1 y omitidos en el traslado a 2.0. Solo se reutiliza parsing puro; no se consultan tablas retiradas. Se aceptan dominios con y sin www. El lector sigue prefiriendo RSS/Atom/iCalendar cuando existen.
- Los errores de URL y de cabeceras Location malformadas se identifican por fase. Las redirecciones a otro dominio continúan pendientes hasta verificar su autoridad; no se autorizan solamente por aparecer en un error.
- El informe incluye `discovery.requeued` y `recoveredSources`. Recuperar una ruta no equivale a publicar un evento.

Las pruebas de los formatos regionales usan documentos locales de prueba. No acreditan que las carteleras actuales hayan respondido o producido publicaciones tras el nuevo despliegue. Los 403/526/530 y demás restricciones del informe no se han solventado mediante estas correcciones. Codex tampoco tiene acceso de red local a todos esos dominios oficiales; la lectura efectiva debe verificarse en una ejecución autorizada del alojamiento.
