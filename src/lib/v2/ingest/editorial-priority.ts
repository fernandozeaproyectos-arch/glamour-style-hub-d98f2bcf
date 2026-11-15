import { musicCoveragePriority } from "./music-focus";
export const EDITORIAL_POLICY_VERSION = "mexico-latam-music-cdmx-gdl-20261114";
/** Owner's editorial ranking, 2026-11-05. Deterministic signals, never invented geographic facts. */
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const MEXICO =
  /\bmexic[oa]|\bcdmx\b|guadalajara|zapopan|tlajomulco|auditorio telmex|teatro diana|conjunto santander|arena vfg|c3 stage|monterrey|\bunam\b|televisa|tv azteca|\benjambre\b|\bsiddhartha\b|\bcaloncho\b|\bporter\b|\binspector\b|\breik\b|\bzoe\b|cafe tacvba|luis miguel|gloria trevi|thalia|belinda|danna paola|angela aguilar|christian nodal|peso pluma|salma hayek|eiza gonzalez|ximena navarrete|fatima bosch|casa de los famosos mexico/;
const LATAM =
  /latinoameric|america latina|centroameric|sudameric|caribe|puertorriquen|cubana|cubano|\bcuba\b|argentin|chilen|peruan|venezolan|\blatin[oa]s?\b|colombia|argentina|chile|peru|venezuela|brasil|brazil|ecuador|uruguay|paraguay|bolivia|costa rica|panama|guatemala|honduras|salvador|nicaragua|puerto rico|republica dominicana|bogota|medellin|buenos aires|shakira|karol g|bad bunny|j balvin|maluma|ricky martin|juanes|anitta|bizarrap|tini\b|lali\b|duki\b/;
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
  let geography = mx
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
              : 3;
  let topic = topics.findIndex((rx) => rx.test(text));
  if (topic < 0 && (mx || latam || us || global)) topic = 0;
  if (topic < 0) topic = 20;
  // Owner narrowed news to Latin American entertainment; pageants remain international.
  const pageant =
    /miss univers[oe]|miss world|miss mundo|miss grand|miss international|miss internacional|miss earth|teen universe|miss teen|miss supranational|miss supranacional|miss intercontinental|miss charm|reina hispanoamericana|miss mexico|miss colombia|miss venezuela|miss argentina|miss brasil|miss peru|miss chile|miss ecuador|miss bolivia|miss uruguay|miss paraguay|miss dominican|miss costa rica|miss guatemala|miss nicaragua|miss honduras|miss salvador|miss panama|miss puerto rico|certamen de belleza|reinado de belleza|reina de belleza|nuestra belleza|senorita colombia/.test(
      text,
    );
  const reality =
    /la casa de los famosos|\blcdlf\b/.test(text) && !/espana|gran hermano/.test(text);
  const latinCelebrity =
    /luis miguel|gloria trevi|thalia|belinda|danna paola|angela aguilar|christian nodal|peso pluma|salma hayek|eiza gonzalez|shakira|karol g|bad bunny|j balvin|maluma|ricky martin|juanes|anitta|bizarrap|\btini\b|\blali\b|\bduki\b|karol sevilla|karin leon|carin leon|alejandro fernandez|vicente fernandez|pepe aguilar|yuri\b|paulina rubio|lucero\b|mijares|maite perroni|anahi\b|dulce maria|william levy|sebastian rulli|angelique boyer|andrea legarreta|galilea montijo|wendy guevara|nicola porcella|alicia machado|niurka|maripily|lupillo rivera|manelyk|brenda bezares|mario bezares|poncho de nigris|adrian marcelo|natalia lafourcade|mon laferte|cazzu\b|nathy peluso|ricardo arjona|ricardo montaner|camilo\b|evaluna|chayanne|daddy yankee|ozuna\b|rauw alejandro|nicky jam|don omar|becky g|natti natasha|lali esposito|emilia mernes|fito paez|julieta venegas|sofia vergara|danna\b/.test(
      text,
    );
  if (latinCelebrity && !mx && !latam) geography = 1;
  const localSpain =
    /nuria roca|tamara falco|isabel preysler|belen esteban|ana rosa quintana|terelu|rocio carrasco|reina letizia|princesa leonor|infanta sofia/.test(
      text,
    );
  const affiliateFiller =
    /productos? de belleza|editora de compras|mejores ofertas|codigo de descuento|los \d+ perfumes|prob[eé].*tratamiento|tratamiento.*glass hair/.test(
      text,
    );
  const relevantOrigin =
    mx || latam || us || global || code === "MX" || LATAM_CODES.has(code) || code === "US";
  const eligible =
    pageant ||
    reality ||
    (!affiliateFiller && !localSpain && (latinCelebrity || (relevantOrigin && topic < 20)));

  return {
    geography: reality ? Math.min(geography, 1) : pageant && !mx && !latam ? 2 : geography,
    topic: pageant ? (/miss univers[oe]/.test(text) ? 0 : 2) : reality ? 0 : topic,
    eligible,
    musicFocus: musicCoveragePriority(title),
  };
}
export function sourceGeography(country: string | null) {
  const c = (country || "").toUpperCase();
  return c === "MX" ? 0 : LATAM_CODES.has(c) ? 1 : c === "US" ? 2 : 3;
}
