import { defineTool } from "@lovable.dev/mcp-js";

const GUIDELINES = `# Glamour & Estilo — Guía editorial y de marca

## Identidad
Glamour & Estilo es un medio digital de moda, belleza, certámenes de belleza,
glamour y entretenimiento con foco en Latinoamérica. Publicamos en español
neutro latinoamericano. La marca se escribe siempre "Glamour & Estilo".

## Voz y tono
- Elegante, aspiracional y cálido; nunca sensacionalista ni amarillista.
- Cercano pero respetuoso con las protagonistas: se celebra el talento, no se
  juzga el cuerpo, la edad ni la vida privada.
- Español neutro LATAM. Cero anglicismos innecesarios (usa "pasarela", no
  "runway"; "alfombra roja", no "red carpet").
- Nunca titulares clickbait, nunca signos de exclamación múltiples, nunca
  mayúsculas completas.

## Cuota editorial 90/10
Al menos el 90% del contenido debe girar en torno a modelos, reinas de belleza,
diseñadores y celebridades latinoamericanas (México, Colombia, Venezuela, Perú,
Brasil, Centroamérica, República Dominicana, Puerto Rico, España cuando es
relevante para LATAM). El 10% restante puede ser contenido internacional.

## Temáticas núcleo
- Certámenes: Miss Universo, Miss Mundo, Miss International, Miss Earth,
  Miss Supranational, Miss Grand, Mexicana Universal y certámenes nacionales.
- Moda: Fashion Weeks (NY, París, Milán, Londres, São Paulo, CDMX), diseñadores
  LATAM, tendencias de temporada.
- Belleza: skincare, makeup, cuidado del cabello, rituales de pasarela.
- Celebridades y glamour: alfombras rojas, estilismo, entrevistas y perfiles.
- Turismo y gastronomía con mirada lifestyle de lujo.

## Estructura de un artículo
- Título: 8–200 caracteres, específico, con el nombre propio o el certamen.
- Bajada (excerpt): 20–300 caracteres, una idea clara, sin repetir el título.
- Cuerpo: 3 a 6 párrafos en HTML (<p>, <h2>, <blockquote>), mínimo ~900
  caracteres de texto real. Datos verificables, nunca inventados.
- Autor por defecto: "Redacción Glamour & Estilo".
- Etiquetas: hasta 6, en español, en minúsculas.

## Imágenes
- Portada obligatoria y única: nunca se repite una portada entre artículos.
- Solo imágenes reales (oficiales del certamen, del medio original, de la
  personalidad o assets curados del sitio). Prohibido stock genérico,
  placeholders o imágenes generadas por IA.
- Texto alternativo descriptivo en español (4–160 caracteres).

## Prohibiciones absolutas
- Nada de redacción por IA generativa: el contenido se redacta o se toma de
  fuentes verificadas.
- No rumores sin fuente, no contenido de agregadores (Google News), no paywalls.
- No comentarios sobre peso, cirugías o vida privada no confirmada.

## Categorías válidas (slug)
certamenes, moda, belleza, celebridades, glamour, turismo, gastronomia

## Identidad visual
Negro profundo + dorado, tipografía display serif para titulares, layout
editorial tipo revista, imágenes horizontales sin recortes agresivos.

## Redes
Instagram: @glamouryestilo.official — pies de foto en español, elegantes,
1 a 3 hashtags relevantes, siempre con crédito de foto cuando aplique.`;

export default defineTool({
  name: "get_brand_guidelines",
  title: "Guía editorial de marca",
  description:
    "Devuelve la guía editorial y de marca de Glamour & Estilo (tono de moda, glamour, certámenes de belleza y entretenimiento LATAM), estructura de artículos y reglas de imágenes.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({
    content: [{ type: "text", text: GUIDELINES }],
    structuredContent: { guidelines: GUIDELINES },
  }),
});
