// Hubs temáticos: páginas estables que agrupan toda la cobertura de un
// certamen o tema recurrente. Sirven como punto de entrada permanente en
// buscadores, a diferencia de las notas, que caducan.

export type Topic = {
  slug: string;
  /** Título editorial del hub. */
  name: string;
  /** Frase corta para meta description y cabecera. */
  description: string;
  /** Párrafo introductorio (solo datos verificables y descriptivos). */
  intro: string;
  /** Palabras clave para agrupar la cobertura publicada. */
  keywords: string[];
};

export const topics: Topic[] = [
  {
    slug: "miss-universo",
    name: "Miss Universo",
    description:
      "Cobertura de Miss Universo: candidatas, representantes de Latinoamérica, preliminares y noche final.",
    intro:
      "Miss Universo es el certamen internacional de belleza con mayor seguimiento en Latinoamérica. En esta página reunimos toda la cobertura publicada en Glamour & Estilo sobre sus candidatas, las representantes de cada país y los momentos de la competencia.",
    keywords: ["miss-universo", "miss-universe", "miss universo"],
  },
  {
    slug: "reina-hispanoamericana",
    name: "Reina Hispanoamericana",
    description:
      "Todo sobre Reina Hispanoamericana: representantes, designaciones y cobertura del certamen.",
    intro:
      "Reina Hispanoamericana reúne cada año a representantes de países de habla hispana y portuguesa. Aquí concentramos las notas publicadas sobre sus candidatas, designaciones nacionales y desarrollo del certamen.",
    keywords: ["reina-hispanoamericana", "hispanoamericana"],
  },
  {
    slug: "mexicana-universal",
    name: "Mexicana Universal",
    description:
      "Mexicana Universal: candidatas estatales, coronaciones y camino a los certámenes internacionales.",
    intro:
      "Mexicana Universal es la plataforma que designa a las representantes de México en certámenes internacionales. Reunimos aquí la cobertura sobre sus candidatas estatales, coronaciones y preparación.",
    keywords: ["mexicana-universal", "miss-mexico", "mexicana universal"],
  },
  {
    slug: "miss-mundo",
    name: "Miss Mundo",
    description:
      "Miss Mundo: candidatas, proyectos sociales y cobertura de la competencia.",
    intro:
      "Miss Mundo es uno de los certámenes de belleza más antiguos del mundo y da un peso especial a los proyectos sociales de sus candidatas. Aquí está toda nuestra cobertura del concurso.",
    keywords: ["miss-mundo", "miss-world", "miss mundo"],
  },
  {
    slug: "miss-internacional",
    name: "Miss Internacional",
    description:
      "Miss Internacional: representantes latinoamericanas, actividades y noche final.",
    intro:
      "Miss Internacional se celebra en Japón y reúne representantes de todo el mundo. Concentramos aquí las notas publicadas sobre sus candidatas y los resultados de cada edición.",
    keywords: ["miss-internacional", "miss-international"],
  },
  {
    slug: "modelos-latinas",
    name: "Modelos latinas",
    description:
      "Modelos latinoamericanas en pasarelas, campañas y portadas internacionales.",
    intro:
      "El talento latinoamericano ocupa cada temporada más espacio en las pasarelas y campañas internacionales. Esta página reúne la cobertura de Glamour & Estilo sobre modelos de la región.",
    keywords: ["modelo", "modelos", "pasarela", "top-model", "fashion-week"],
  },
  {
    slug: "alfombra-roja",
    name: "Alfombra roja",
    description:
      "Los looks de alfombra roja: galas, premios y las decisiones de estilo que marcan tendencia.",
    intro:
      "Las alfombras rojas concentran las decisiones de estilo más comentadas del año. Aquí reunimos nuestra cobertura de galas, premios y los looks que definieron cada evento.",
    keywords: ["alfombra-roja", "alfombra roja", "gala", "premios", "look"],
  },
  {
    slug: "la-casa-de-los-famosos",
    name: "La Casa de los Famosos",
    description:
      "La Casa de los Famosos: participantes, nominaciones, eliminaciones y todo lo que pasa dentro de la casa.",
    intro:
      "La Casa de los Famosos es uno de los realities con más seguimiento en México y Estados Unidos. En esta página reunimos la cobertura publicada en Glamour & Estilo sobre sus participantes, las nominaciones y los momentos que marcan cada temporada.",
    keywords: [
      "la-casa-de-los-famosos",
      "casa de los famosos",
      "casa-de-los-famosos",
      "lcdlf",
    ],
  },
  {
    slug: "realities",
    name: "Realities y TV",
    description:
      "Realities y televisión: concursantes, galas de eliminación y las figuras que saltan de la pantalla a la fama.",
    intro:
      "Los realities son hoy la principal cantera de nuevas figuras del entretenimiento en Latinoamérica. Aquí concentramos la cobertura de Glamour & Estilo sobre sus participantes, galas y resultados.",
    keywords: [
      "reality",
      "realities",
      "la-casa-de-los-famosos",
      "casa de los famosos",
      "la granja",
      "la-granja",
      "masterchef",
      "exatlon",
      "exatlón",
      "quien es la mascara",
      "quién es la máscara",
      "top chef",
      "top-chef",
      "nuestra belleza latina",
      "nuestra-belleza-latina",
    ],
  },
];


export const findTopic = (slug: string) => topics.find((t) => t.slug === slug);
