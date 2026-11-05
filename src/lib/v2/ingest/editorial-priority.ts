/** Owner's editorial ranking, 2026-11-05. Deterministic signals, never invented geographic facts. */
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const MEXICO =
  /\bmexic[oa]|\bcdmx\b|guadalajara|monterrey|\bunam\b|televisa|tv azteca|luis miguel|gloria trevi|thalia|belinda|danna paola|angela aguilar|christian nodal|peso pluma|salma hayek|eiza gonzalez|ximena navarrete|fatima bosch|casa de los famosos mexico/;
const LATAM =
  /latinoameric|america latina|\blatin[oa]s?\b|colombia|argentina|chile|peru|venezuela|brasil|brazil|ecuador|uruguay|paraguay|bolivia|costa rica|panama|guatemala|honduras|salvador|nicaragua|puerto rico|republica dominicana|bogota|medellin|buenos aires|shakira|karol g|bad bunny|j balvin|maluma|ricky martin|juanes|anitta|bizarrap|tini\b|lali\b|duki\b/;
const HOLLYWOOD =
  /hollywood|estados unidos|los angeles|nueva york|new york|taylor swift|beyonce|lady gaga|ariana grande|billie eilish|selena gomez|jennifer lopez|madonna|brad pitt|angelina jolie|leonardo dicaprio|zendaya|tom cruise|kim kardashian|scarlett johansson|jennifer aniston|jennifer lawrence|anne hathaway|meryl streep|robert downey|chris hemsworth|ryan reynolds|ryan gosling|margot robbie|sydney sweeney|timothee chalamet|pedro pascal|jenna ortega|penelope cruz|javier bardem|antonio banderas/;
const GLOBAL =
  /miss univers[oe]|miss world|miss mundo|miss grand|miss international|miss earth|teen universe|fashion week|grammy|\boscar|golden globe|globos de oro|cannes|met gala|super bowl|gira mundial|world tour|\bnetflix\b|\bdisney\b|\bhbo\b|\bprime video\b|rosalia|dua lipa|harry styles|coldplay|bts\b|blackpink/;
const LATAM_CODES = new Set([
  "CO",
  "AR",
  "CL",
  "PE",
  "VE",
  "BR",
  "EC",
  "UY",
  "PY",
  "BO",
  "CR",
  "PA",
  "GT",
  "HN",
  "SV",
  "NI",
  "PR",
  "DO",
  "CU",
]);
const EUROPE_CODES = new Set([
  "ES",
  "FR",
  "IT",
  "DE",
  "GB",
  "UK",
  "PT",
  "NL",
  "BE",
  "CH",
  "AT",
  "IE",
  "SE",
  "NO",
  "DK",
  "GR",
]);
const topics: RegExp[] = [
  /celebridad|famos[oa]|actriz|actor|cantante|artista/, // subject geography is handled separately
  /hollywood|superestrella/,
  /cantante|artista|musico|interprete/,
  /concierto|gira|tour|presentacion|show en/,
  /miss univers[oe]/,
  /entretenimiento|polemica|viral|reality|casa de los famosos/,
  /moda|tendencia|fashion/,
  /premio|grammy|gala|alfombra roja|red carpet/,
  /belleza|maquillaje|skincare|cuidado personal|cabello|perfume/,
  /festival/,
  /cine|pelicula|serie|streaming|netflix|disney|hbo|prime video/,
  /miss mundo|miss world|miss grand|miss international|miss earth|teen universe/,
  /influencer|creador[ae]? de contenido|redes sociales|tiktoker|youtuber/,
  /supermodelo|modelo|agencia de model/,
  /certamen|reinado|reina de belleza|miss /,
  /disenador|lujo|pasarela|fashion week|chanel|dior|gucci/,
  /album|videoclip|sencillo|single|lanzamiento musical|nueva cancion/,
  /bienestar|fitness|vida saludable|salud|entrenamiento|ejercicio/,
  /realeza|alta sociedad|viaje|destino|rey|reina|princesa/,
  /mujeres influyentes|liderazgo|emprendimiento femenino|empresaria/,
];
export function editorialPriority(title: string, country: string | null) {
  const text = normalize(title),
    code = (country || "").toUpperCase();
  const mx = MEXICO.test(text),
    latam = LATAM.test(text),
    us = HOLLYWOOD.test(text),
    global = GLOBAL.test(text);
  const geography = mx
    ? 0
    : latam
      ? 1
      : us
        ? 2
        : code === "MX"
          ? 0
          : LATAM_CODES.has(code)
            ? 1
            : code === "US"
              ? 2
              : EUROPE_CODES.has(code)
                ? 3
                : 4;
  let topic = topics.findIndex((rx) => rx.test(text));
  if (topic < 0 && (mx || latam || us || global)) topic = 0;
  if (topic < 0) topic = 20;
  // Geography of the publisher is a fallback; Europe-local gossip cannot win just by arriving first.
  const europeLocal = EUROPE_CODES.has(code) && !mx && !latam && !us && !global;
  return { geography, topic, eligible: !europeLocal };
}
export function sourceGeography(country: string | null) {
  const c = (country || "").toUpperCase();
  return c === "MX" ? 0 : LATAM_CODES.has(c) ? 1 : c === "US" ? 2 : EUROPE_CODES.has(c) ? 3 : 4;
}
