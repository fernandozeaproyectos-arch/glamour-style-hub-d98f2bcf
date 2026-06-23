/**
 * Datos curados manualmente — fuente de verdad versionada con el código.
 * Se usan para generar guías, especiales y rankings sin depender de IA
 * ni de fuentes externas.
 */
import parisFW from "@/assets/editorial/paris-fashion-week.jpg";
import milanFW from "@/assets/editorial/milan-fashion-week.jpg";
import nycFW from "@/assets/editorial/nyc-fashion-week.jpg";
import missUniverso from "@/assets/editorial/miss-universo.jpg";
import mexicanaUniversal from "@/assets/editorial/mexicana-universal.jpg";
import missMundo from "@/assets/editorial/miss-mundo.jpg";
import missInternational from "@/assets/editorial/miss-international.jpg";

export interface PageantInfo {
  slug: string;
  name: string;
  origin: string;
  founded: number;
  description: string;
  highlights: string[];
  image: string;
}

export const PAGEANTS: PageantInfo[] = [
  {
    slug: "miss-universo",
    name: "Miss Universo",
    origin: "Estados Unidos",
    founded: 1952,
    description:
      "Miss Universo es uno de los certámenes de belleza más prestigiosos del mundo, fundado en 1952. Cada año reúne a representantes de más de noventa países que compiten en pruebas de pasarela, traje típico y entrevista personal.",
    highlights: [
      "Países con más coronas: Estados Unidos, Venezuela y Puerto Rico encabezan el palmarés histórico.",
      "México ha conquistado la corona en tres ocasiones, con Lupita Jones (1991), Ximena Navarrete (2010) y Andrea Meza (2020).",
      "La edición se transmite anualmente a más de 160 países y es un escaparate clave para la industria de la moda y la belleza latinoamericana.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Miss_Universe_Logo.svg/640px-Miss_Universe_Logo.svg.png",
  },
  {
    slug: "mexicana-universal",
    name: "Mexicana Universal",
    origin: "México",
    founded: 2017,
    description:
      "Mexicana Universal es el certamen nacional que selecciona a la representante de México en Miss Universo. Fundado por Lupita Jones, sustituyó a Nuestra Belleza México y se distingue por su enfoque en preparación integral.",
    highlights: [
      "El certamen evalúa pasarela, oratoria, dominio del inglés y compromiso social.",
      "Cada estado del país presenta una candidata seleccionada en certámenes estatales previos.",
      "Ha consolidado a México como una de las potencias latinoamericanas en certámenes internacionales.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Mexicana_Universal_logo.png/640px-Mexicana_Universal_logo.png",
  },
  {
    slug: "miss-mundo",
    name: "Miss Mundo",
    origin: "Reino Unido",
    founded: 1951,
    description:
      "Miss Mundo es el concurso de belleza más antiguo aún en activo. Su filosofía 'Belleza con propósito' destaca proyectos sociales presentados por cada candidata.",
    highlights: [
      "Fue fundado en Londres por Eric Morley con motivo del Festival de Gran Bretaña.",
      "Venezuela, India y Reino Unido lideran el palmarés histórico.",
      "La final integra el desafío 'Beauty with a Purpose' como prueba decisiva.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Miss_World_logo.svg/640px-Miss_World_logo.svg.png",
  },
  {
    slug: "miss-international",
    name: "Miss International",
    origin: "Japón",
    founded: 1960,
    description:
      "Miss International se celebra anualmente en Tokio y promueve la diplomacia cultural a través de la belleza. Las candidatas representan a sus países en programas de intercambio.",
    highlights: [
      "Venezuela ostenta el mayor número de coronas internacionales.",
      "La edición se realiza tradicionalmente en el Tokyo Dome City Hall.",
      "Cada ganadora se convierte en embajadora de buena voluntad durante un año.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Miss_International_Logo.png/640px-Miss_International_Logo.png",
  },
];

export interface FashionWeekInfo {
  slug: string;
  city: string;
  description: string;
  highlights: string[];
  image: string;
}

export const FASHION_WEEKS: FashionWeekInfo[] = [
  {
    slug: "paris-fashion-week",
    city: "París",
    description:
      "Paris Fashion Week es la cita más influyente del calendario internacional, celebrada dos veces al año. Reúne a las maisons históricas — Chanel, Dior, Saint Laurent, Louis Vuitton — y a las nuevas voces del prêt-à-porter.",
    highlights: [
      "Se celebra en febrero–marzo (otoño/invierno) y septiembre–octubre (primavera/verano).",
      "La Fédération de la Haute Couture et de la Mode regula el calendario oficial.",
      "Cierra la temporada de las Big Four: Nueva York, Londres, Milán y París.",
    ],
    image: "https://images.weserv.nl/?url=upload.wikimedia.org/wikipedia/commons/thumb/4/47/Eiffel_Tower_from_the_Tour_Montparnasse_3%2C_Paris_May_2014.jpg/800px-Eiffel_Tower_from_the_Tour_Montparnasse_3%2C_Paris_May_2014.jpg",
  },
  {
    slug: "milan-fashion-week",
    city: "Milán",
    description:
      "Milan Fashion Week es el corazón del lujo italiano. Casas como Prada, Versace, Armani, Gucci y Dolce & Gabbana presentan sus colecciones en una semana que define las tendencias del año.",
    highlights: [
      "Organizada por la Camera Nazionale della Moda Italiana.",
      "Los desfiles ocurren en palazzos históricos y espacios industriales reconvertidos.",
      "Es la antesala directa de Paris Fashion Week en el calendario internacional.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Milano_Duomo_2017.jpg/800px-Milano_Duomo_2017.jpg",
  },
  {
    slug: "nueva-york-fashion-week",
    city: "Nueva York",
    description:
      "New York Fashion Week abre el calendario internacional. Plataforma de diseñadores americanos y de diversidad creativa, combina nombres establecidos con talento emergente.",
    highlights: [
      "Fundada en 1943 por Eleanor Lambert como Press Week.",
      "El IMG Fashion Week se celebra principalmente en Spring Studios.",
      "Históricamente da espacio a diseñadores latinoamericanos como Carolina Herrera y Óscar de la Renta.",
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Manhattan_at_Dusk_by_slonecker.jpg/800px-Manhattan_at_Dusk_by_slonecker.jpg",
  },
];

export interface GuideTopic {
  slug: string;
  category: string;
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
  image: string;
  tags: string[];
}

export const GUIDES: GuideTopic[] = [
  {
    slug: "como-se-elige-a-miss-universo",
    category: "certamenes",
    title: "Cómo se elige a Miss Universo: el proceso paso a paso",
    intro:
      "Convertirse en Miss Universo es el resultado de meses de preparación y de una competencia que evalúa mucho más que la belleza física. Esta guía explica cada etapa del certamen, desde la llegada de las candidatas hasta la coronación final.",
    sections: [
      { heading: "Llegada y registro", body: "Las candidatas arriban al país sede entre dos y tres semanas antes de la final. Reciben acreditaciones, pasan por sesiones fotográficas oficiales y participan en eventos de bienvenida con autoridades locales y patrocinadores." },
      { heading: "Etapa preliminar", body: "Días antes de la gala, las representantes compiten en pruebas privadas frente al jurado: entrevista personal, desfile en traje de baño y desfile en traje de gala. Esta puntuación define el grupo de semifinalistas." },
      { heading: "Traje típico", body: "Una de las galas más mediáticas. Cada candidata presenta un atuendo inspirado en la identidad cultural de su país. Algunos diseños se convierten en piezas icónicas que se recuerdan durante décadas." },
      { heading: "Gala final", body: "El programa televisado abre con la presentación de las semifinalistas. La competencia se reduce en rondas: traje de baño, traje de gala y preguntas finales. La nueva Miss Universo es coronada por la titular saliente." },
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Miss_Universe_Logo.svg/640px-Miss_Universe_Logo.svg.png",
    tags: ["certamenes", "Miss Universo", "Guía"],
  },
  {
    slug: "calendario-fashion-weeks",
    category: "moda",
    title: "Calendario internacional de Fashion Weeks: las Big Four explicadas",
    intro:
      "El calendario internacional de la moda gira en torno a cuatro ciudades: Nueva York, Londres, Milán y París. Cada una marca tendencias y abre sus puertas a editores, compradores y celebridades dos veces al año.",
    sections: [
      { heading: "Nueva York", body: "Inaugura el calendario en febrero y septiembre. Reúne a marcas estadounidenses y a diseñadores latinoamericanos con presencia internacional. Los desfiles se concentran en Spring Studios y otras sedes del bajo Manhattan." },
      { heading: "Londres", body: "Le sigue inmediatamente y se distingue por su apuesta al talento emergente, la sastrería británica y propuestas conceptuales. Es la semana más experimental de las cuatro." },
      { heading: "Milán", body: "Vuelve la mirada al lujo italiano. Es la temporada en la que Prada, Versace, Gucci, Armani y Dolce & Gabbana fijan el estándar de la temporada para la industria del prêt-à-porter." },
      { heading: "París", body: "Cierra el ciclo con las maisons más influyentes del mundo y las casas de alta costura. Las colecciones presentadas aquí suelen definir el rumbo estético del año." },
    ],
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Eiffel_Tower_from_the_Tour_Montparnasse_3%2C_Paris_May_2014.jpg/800px-Eiffel_Tower_from_the_Tour_Montparnasse_3%2C_Paris_May_2014.jpg",
    tags: ["moda", "Fashion Week", "Guía"],
  },
];
