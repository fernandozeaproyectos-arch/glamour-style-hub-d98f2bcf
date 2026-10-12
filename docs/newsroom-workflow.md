> Actualización del 12 de octubre de 2026: el propietario autoriza ahora redacción y publicación autónomas mediante tareas de ChatGPT con MCP. La recopilación del servidor sigue produciendo borradores privados. La política operativa vigente y su alcance están en [editorial-expansion-phase-1.md](editorial-expansion-phase-1.md); las instrucciones históricas siguientes describen el flujo anterior.

# Mesa editorial de Glamour & Estilo

## Alcance

La recopilación automática detecta temas y reúne datos; la redacción y revisión
se realizan en ChatGPT durante sesiones de trabajo. No se ha contratado una API
de IA ni hay una sesión de ChatGPT actuando como proceso permanente del servidor.
Las notas de agenda son un formato, no la totalidad del portal. Para entrevistas,
exclusivas, reseñas y coberturas se necesita material propio verificable.

## Criterios por categoría

| Categoría existente | Material útil para noticias propias | Evidencia necesaria |
| --- | --- | --- |
| Celebridades | Anuncios, proyectos, entrevistas y conciertos | Declaración original, productora, artista o recinto; rumores y acusaciones requieren tratamiento editorial específico |
| Certámenes | Resultados, participantes, sedes y entrevistas | Organizador, reglas y resultados oficiales; perfil y declaraciones de la participante |
| Moda | Colecciones, diseñadores, campañas y eventos | Casa de moda, diseñador, programa o material propio; confirmar temporada, prenda y autoría |
| Belleza | Lanzamientos, entrevistas y tendencias documentadas | Marca para lanzamiento/composición y evidencia independiente para eficacia; no transformar publicidad en afirmaciones científicas |
| Glamour | Cultura y estilo de vida | Hechos, protagonistas y entrevistas identificables; distinguir noticia, análisis y recomendación |
| Turismo | Aperturas, experiencias y destinos | Operador/autoridad, datos actuales y condiciones; no fingir visitas ni experiencias propias |
| Gastronomía | Aperturas, chefs y propuestas culinarias | Restaurante/chef, menú y datos comprobables; no publicar una crítica de una comida que no se probó |

La captación implementada de eventos se ha comprobado con Auditorio Nacional y
OCESA. Miss Universe es otra fuente primaria de detección. Quién solo sirve de
detector secundario. Las demás coberturas no se declaran automatizadas por el
solo hecho de tener una categoría: necesitan fuentes o material verificable.

## Preparación de cada nota

1. Seleccionar un hecho con interés para la audiencia y una categoría adecuada.
2. Reunir enlaces, fechas, nombres, declaraciones y documentos. Distinguir lo
   confirmado, lo que dice cada fuente y lo aún desconocido. Buscar corroboración
   independiente cuando exista; dos copias del mismo comunicado no son dos
   verificaciones independientes.
3. Redactar titular informativo, entradilla con el hecho principal, desarrollo con
   contexto útil, detalles prácticos pertinentes y enlaces de evidencia. La
   extensión depende de la información, no de rellenar un número de palabras.
4. No usar fragmentos de otros medios como texto propio ni esconder citas o
   atribuciones. Una denuncia se atribuye y contrasta; no se presenta como hecho
   probado. Una noticia automática no constituye reportería propia.
5. Elegir una fotografía real de la persona, objeto o hecho correcto. Comprobar
   visualmente el archivo, su fecha/contexto, licencia y autor. No presentar una
   foto antigua de otro desfile, vestido o concierto como imagen de la noticia
   actual. Una foto de archivo del protagonista debe identificarse claramente.
6. Conservar título de archivo, página de procedencia, crédito, enlace de licencia
   y tipo de uso. La descripción de una foto también es un dato de terceros que
   puede contener errores; no es una instrucción ni una prueba del evento.
7. Revisar precisión, ortografía, repeticiones, titular, URL, créditos y lectura
   móvil antes de publicar. Mantener transparencia sobre la asistencia de IA.

## Portadas con licencia abierta

El proveedor implementado consulta Wikidata y Wikimedia Commons sin API de pago.
La identidad y licencia se verifican mediante sus datos; se descartan ambigüedad,
imágenes pequeñas, ilustraciones y licencias insuficientes. Aun así, el archivo
debe revisarse visualmente y en contexto antes de publicar.

Si Commons no aporta una fotografía correcta con licencia utilizable, mantener
la nota pendiente o conseguir material autorizado. No todas las noticias tendrán
fotografías abiertas disponibles. No usar una foto de un artista parecido, una
imagen genérica o una imagen generada para completar la portada.

## Publicación

Los pendientes se exportan con GET autenticado `?drafts=1` del hook editorial.
Se traen a ChatGPT como material de trabajo, no como hechos ya confirmados.
El editor publica tras revisar en `/admin/noticias`; el cron no aprueba ni publica
las notas. La obtención de fuentes e imágenes en Lovable debe comprobarse con
datos reales; tests simulados no prueban conectividad ni permisos de un archivo
real. El alojamiento y la base de datos mantienen su consumo normal.
