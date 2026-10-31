export const INSTAGRAM_USERNAME = "glamouryestilo.official";
const sectionTags: Record<string, string> = {
  moda: "Moda",
  belleza: "Belleza",
  celebridades: "Celebridades",
  "miss-universo": "MissUniverso",
  gastronomia: "Gastronomia",
  turismo: "Turismo",
};
const topics: Array<[RegExp, string]> = [
  [/\b(?:concierto|gira|tour|auditorio)\b/i, "Conciertos"],
  [/\b(?:disco|álbum|album|cantante|canción|musical)\b/i, "Musica"],
  [/\b(?:serie|televisión|television|reality|netflix|vix|telemundo)\b/i, "Television"],
  [/\b(?:película|pelicula|cine|estreno)\b/i, "Cine"],
  [/\b(?:pasarela|colección|coleccion|vestido|fashion)\b/i, "Moda"],
  [/\b(?:maquillaje|cabello|piel|belleza)\b/i, "Belleza"],
  [/\b(?:viaje|hotel|turismo|destino|museo)\b/i, "Turismo"],
  [/\b(?:restaurante|receta|cocina|chef|gastronomía)\b/i, "Gastronomia"],
  [/\b(?:miss|certamen|coronación|coronacion)\b/i, "Certamenes"],
];
export function instagramCaption(
  article: { title: string; lead: string | null; slug: string },
  category: string,
) {
  const text = `${article.title} ${article.lead || ""}`;
  const entity = article.title
    .match(/\p{Lu}[\p{L}\p{M}]+(?:\s+\p{Lu}[\p{L}\p{M}]+){1,2}/u)?.[0]
    .replace(/^(?:El|La|Los|Las|Un|Una)\s+/, "")
    .replace(/\s+/g, "");
  const tags = [
    sectionTags[category],
    entity,
    ...topics.filter(([re]) => re.test(text)).map(([, tag]) => tag),
    "GlamourYEstilo",
  ].filter((v): v is string => Boolean(v));
  const hashtags = [...new Set(tags)].slice(0, 5).map((tag) => "#" + tag);
  return `${article.title.slice(0, 250)}\n\n${(article.lead || "").slice(0, 1000)}\n\nLee la nota completa en glamouryestilo.com\nhttps://glamouryestilo.com/noticias/${encodeURIComponent(article.slug)}\n\n${hashtags.join(" ")}`.slice(
    0,
    2200,
  );
}
