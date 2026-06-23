/**
 * Datos curados manualmente — fuente de verdad versionada con el código.
 * Se usan para generar guías, especiales y rankings sin depender de IA
 * ni de fuentes externas. Toda la información es verificable y se
 * mantiene actualizada con cada revisión editorial del repositorio.
 */
import parisFW from "@/assets/editorial/paris-fashion-week.jpg";
import milanFW from "@/assets/editorial/milan-fashion-week.jpg";
import nycFW from "@/assets/editorial/nyc-fashion-week.jpg";
import londonFW from "@/assets/editorial/london-fashion-week.jpg";
import saoPauloFW from "@/assets/editorial/sao-paulo-fashion-week.jpg";
import missUniverso from "@/assets/editorial/miss-universo.jpg";
import mexicanaUniversal from "@/assets/editorial/mexicana-universal.jpg";
import missMundo from "@/assets/editorial/miss-mundo.jpg";
import missInternational from "@/assets/editorial/miss-international.jpg";
import missGrand from "@/assets/editorial/miss-grand.jpg";
import missSupranational from "@/assets/editorial/miss-supranational.jpg";
import missEarth from "@/assets/editorial/miss-earth.jpg";

export interface PageantInfo {
  slug: string;
  name: string;
  origin: string;
  founded: number;
  description: string;
  highlights: string[];
  /** Bloques editoriales para artículos profundos: contexto, antecedentes, impacto, qué sigue. */
  context: string;
  background: string;
  impact: string;
  whatsNext: string;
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
      "La transmisión llega a más de 160 países y se ha consolidado como un escaparate clave para la industria de la moda y la belleza latinoamericana.",
      "Desde 2023 la organización admite candidatas casadas, madres y mayores de 28 años, marcando un giro decisivo en sus reglas históricas.",
    ],
    context:
      "Miss Universo opera hoy bajo la gestión de JKN Global Group, tras la venta de la organización por parte del grupo IMG. La franquicia se ha reposicionado como una marca centrada en empoderamiento femenino, diversidad e inclusión, sin renunciar a su componente de gran espectáculo televisivo.",
    background:
      "El certamen nació en California como una iniciativa de la marca de trajes de baño Catalina Swimwear y, con los años, se transformó en un fenómeno de cultura pop. América Latina lo ha convertido casi en una tradición nacional: Venezuela acumula siete coronas, Puerto Rico cinco y México tres, cifras que reflejan el peso cultural del concurso en la región.",
    impact:
      "Para una candidata, llegar a la final de Miss Universo equivale a un contrato editorial inmediato con marcas de moda, belleza y lifestyle. Las ganadoras pasan un año viajando como portavoces de causas sociales y suelen pivotar hacia carreras en televisión, modelaje internacional o emprendimiento.",
    whatsNext:
      "Las próximas ediciones se proyectan con cambios graduales en formato y reglamento: más peso a la entrevista, paneles temáticos sobre liderazgo femenino y una integración más profunda con plataformas digitales y redes sociales como espacios oficiales de votación y conversación.",
    image: missUniverso,
  },
  {
    slug: "mexicana-universal",
    name: "Mexicana Universal",
    origin: "México",
    founded: 2017,
    description:
      "Mexicana Universal es el certamen nacional que selecciona a la representante de México en Miss Universo. Fundado por Lupita Jones, sustituyó a Nuestra Belleza México y se distingue por su enfoque en preparación integral.",
    highlights: [
      "Evalúa pasarela, oratoria, dominio del inglés y compromiso social.",
      "Cada estado del país presenta una candidata seleccionada en certámenes estatales previos.",
      "Andrea Meza, ganadora en 2017, llevó la corona de Miss Universo a México en 2020.",
      "Las concentraciones nacionales incluyen módulos de medios, pasarela, etiqueta y vocería pública.",
    ],
    context:
      "El certamen funciona como una academia intensiva: las 32 representantes estatales conviven varias semanas en una concentración donde reciben asesoría de figuras como Lupita Jones, Jimena Navarrete y entrenadores internacionales en pasarela, comunicación e imagen.",
    background:
      "Tras décadas de Nuestra Belleza México, la franquicia se renovó en 2017 para alinearse con la nueva era de Miss Universo. El cambio buscó profesionalizar la formación, ampliar la cobertura mediática y restituir a México como una potencia constante en el top final de los grandes certámenes internacionales.",
    impact:
      "Para las concursantes, Mexicana Universal es una plataforma de proyección continental: muchas ex candidatas firman con agencias de modelaje en Ciudad de México, Madrid o Miami, conducen programas de entretenimiento o se convierten en figuras de campañas de moda y belleza.",
    whatsNext:
      "La organización ha anunciado un mayor énfasis en presencia digital, contenidos exclusivos detrás de cámaras y colaboraciones con diseñadores mexicanos para los trajes típicos y de gala, en línea con la estrategia editorial de las grandes franquicias internacionales.",
    image: mexicanaUniversal,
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
      "El desafío 'Beauty with a Purpose' es prueba decisiva y suele inclinar la balanza en la final.",
      "La organización opera una red internacional de proyectos sociales financiados por las concursantes.",
    ],
    context:
      "Miss Mundo se ha distinguido por sostener una identidad menos televisiva y más institucional que Miss Universo. Su narrativa gira en torno a la causa social que cada candidata presenta y a una red global de fundaciones que reciben fondos a través del propio certamen.",
    background:
      "Creado originalmente como un evento puntual del Festival de Gran Bretaña, terminó consolidándose como un fenómeno permanente. Su sede ha rotado entre Reino Unido, Sudáfrica, India y Estados Unidos según la edición.",
    impact:
      "Las ganadoras dedican su año de reinado a recorrer proyectos sociales, lo que ha posicionado a Miss Mundo como un certamen con peso en agendas humanitarias y de cooperación internacional, además de su componente puramente estético.",
    whatsNext:
      "La organización trabaja en una nueva etapa con producción audiovisual modernizada, presencia continua en streaming y un calendario regional reforzado en Asia y América Latina, las dos regiones que más candidatas y audiencia aportan.",
    image: missMundo,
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
      "El certamen integra programas oficiales con el Ministerio de Asuntos Exteriores de Japón.",
    ],
    context:
      "Miss International se diferencia por su perfil diplomático: las candidatas residen en Tokio durante semanas y participan en visitas oficiales, ceremonias culturales y encuentros con autoridades japonesas y embajadas, lo que da al certamen una dimensión institucional poco común.",
    background:
      "El certamen surgió en Long Beach, California, y se trasladó definitivamente a Japón en los años setenta. Desde entonces ha mantenido un formato sobrio, sin las grandes producciones televisivas de otras franquicias, pero con prestigio sostenido entre las llamadas 'Grand Slam' de los certámenes mundiales.",
    impact:
      "Para América Latina, especialmente Venezuela, Colombia y México, Miss International ha sido históricamente una de las puertas más fiables para colocar reinas en el circuito asiático y proyectarlas internacionalmente.",
    whatsNext:
      "La organización camina hacia una producción más visual, con cobertura simultánea en redes y mayor protagonismo de las candidatas latinoamericanas en los desfiles temáticos y galas culturales.",
    image: missInternational,
  },
  {
    slug: "miss-grand-international",
    name: "Miss Grand International",
    origin: "Tailandia",
    founded: 2013,
    description:
      "Miss Grand International es uno de los certámenes más jóvenes del Big Six de la belleza, fundado en Tailandia. Su lema 'Stop the War and Violence' acompaña una propuesta visual de gran espectáculo escénico.",
    highlights: [
      "Su sede habitual es Bangkok, con producción televisiva de alto presupuesto.",
      "Ha consolidado a Tailandia como potencia mediática en el circuito asiático.",
      "Reúne a más de 70 candidatas en cada edición.",
      "Latinoamérica figura entre las regiones con mayor número de finalistas y ganadoras recientes.",
    ],
    context:
      "Miss Grand se ha convertido en un fenómeno digital: sus retransmisiones generan picos de audiencia online en YouTube y TikTok, y sus candidatas suelen acumular bases de seguidores millonarias antes incluso de la final.",
    background:
      "Fundada por el empresario tailandés Nawat Itsaragrisil, la franquicia capitalizó el auge de Asia como nuevo polo de poder en los certámenes internacionales y abrió una vía paralela a las marcas históricas occidentales.",
    impact:
      "Para una candidata latinoamericana, llegar al top de Miss Grand International suele traducirse en contratos con marcas asiáticas, presencia editorial en revistas regionales y una carrera profesional vinculada a campañas en Tailandia, Filipinas e Indonesia.",
    whatsNext:
      "La organización proyecta una expansión adicional en América Latina con franquicias nacionales reforzadas, formato televisivo modernizado y mayor producción de contenido digital exclusivo durante las concentraciones.",
    image: missGrand,
  },
  {
    slug: "miss-supranational",
    name: "Miss Supranational",
    origin: "Polonia",
    founded: 2009,
    description:
      "Miss Supranational nació en Polonia y se ha posicionado como uno de los certámenes europeos con mayor proyección internacional, conocido por su producción cuidada y su énfasis en pasarela.",
    highlights: [
      "Su sede tradicional se encuentra en Małopolska, al sur de Polonia.",
      "Tailandia, India, Filipinas y América Latina dominan recientemente el palmarés.",
      "Forma parte del llamado Big Six de los certámenes internacionales.",
      "La organización combina galas regionales y desafíos temáticos durante toda la concentración.",
    ],
    context:
      "Miss Supranational ha consolidado un formato híbrido entre certamen tradicional y festival de pasarela: las candidatas participan en sesiones fotográficas oficiales, desfiles temáticos y giras por ciudades polacas que aumentan su exposición editorial.",
    background:
      "Creado por la World Beauty Association, el certamen aprovechó el vacío competitivo en Europa Central y se convirtió en una vía alternativa para reinas con perfil de pasarela e imagen editorial, especialmente provenientes de Asia y América Latina.",
    impact:
      "Ganar Miss Supranational suele abrir puertas en agencias europeas de modelaje, plataformas de moda en Varsovia, Berlín y Milán y campañas de marcas internacionales con presencia en Europa del Este.",
    whatsNext:
      "La organización planea ampliar su calendario con apariciones internacionales más frecuentes de la reina vigente y reforzar la cobertura televisiva en español para responder al peso creciente del público latinoamericano.",
    image: missSupranational,
  },
  {
    slug: "miss-earth",
    name: "Miss Earth",
    origin: "Filipinas",
    founded: 2001,
    description:
      "Miss Earth es el certamen internacional con eje en el activismo ambiental. Sus candidatas representan a sus países en campañas y proyectos vinculados a la sostenibilidad y la educación ecológica.",
    highlights: [
      "Su sede histórica es Manila, en Filipinas.",
      "Cada candidata desarrolla un proyecto ambiental durante su año de reinado.",
      "La organización colabora con agencias de la ONU y ONGs medioambientales.",
      "Forma parte del Big Four histórico, junto a Miss Universo, Miss Mundo y Miss International.",
    ],
    context:
      "Miss Earth combina lo estético con una agenda ambiental concreta: las candidatas presentan iniciativas de reforestación, educación ambiental y gestión de residuos durante toda la concentración, y su trabajo es evaluado por un jurado especializado.",
    background:
      "El certamen surgió a inicios de los 2000 en pleno auge del discurso de sostenibilidad global y se posicionó rápidamente entre los grandes concursos del mundo por su consistencia temática y su producción televisiva.",
    impact:
      "Las ganadoras se convierten en portavoces visibles del activismo ambiental y suelen integrarse a campañas internacionales de organismos especializados, además de su carrera editorial y mediática.",
    whatsNext:
      "La organización continúa expandiendo su red de proyectos nacionales, con un foco creciente en América Latina, donde candidatas y franquicias han ganado peso editorial en los últimos años.",
    image: missEarth,
  },
];

export interface FashionWeekInfo {
  slug: string;
  city: string;
  tier: "diamante" | "oro" | "plata";
  description: string;
  highlights: string[];
  context: string;
  background: string;
  impact: string;
  whatsNext: string;
  image: string;
}

export const FASHION_WEEKS: FashionWeekInfo[] = [
  {
    slug: "paris-fashion-week",
    city: "París",
    tier: "diamante",
    description:
      "Paris Fashion Week es la cita más influyente del calendario internacional. Reúne a las maisons históricas — Chanel, Dior, Saint Laurent, Louis Vuitton — y a las nuevas voces del prêt-à-porter de lujo.",
    highlights: [
      "Se celebra en febrero–marzo (otoño/invierno) y septiembre–octubre (primavera/verano).",
      "La Fédération de la Haute Couture et de la Mode regula el calendario oficial.",
      "Cierra la temporada de las Big Four: Nueva York, Londres, Milán y París.",
      "Es la plataforma natural de la alta costura, con un calendario propio en enero y julio.",
    ],
    context:
      "París concentra el poder simbólico de la industria: las casas que desfilan aquí marcan la dirección estética que el resto del mundo replica durante los siguientes seis meses. Las primeras filas concentran a editores de Vogue, Harper's Bazaar y compradores de los principales grandes almacenes globales.",
    background:
      "La ciudad ha sido capital de la moda desde el siglo XIX, cuando Charles Frederick Worth fundó la primera maison de alta costura. Esa herencia explica por qué París sigue siendo la única ciudad con calendario oficial de haute couture reconocido institucionalmente.",
    impact:
      "Para una modelo latinoamericana, abrir o cerrar un desfile en París equivale a un salto inmediato de categoría: campañas con marcas francesas, contratos con agencias parisinas y un acceso directo al circuito editorial europeo.",
    whatsNext:
      "Las próximas ediciones consolidan tendencias visibles: mayor presencia de diseñadores asiáticos en el calendario oficial, integración de tecnología en los desfiles y experimentación con formatos híbridos físico-digitales.",
    image: parisFW,
  },
  {
    slug: "milan-fashion-week",
    city: "Milán",
    tier: "diamante",
    description:
      "Milan Fashion Week es el corazón del lujo italiano. Casas como Prada, Versace, Armani, Gucci y Dolce & Gabbana presentan sus colecciones en una semana que define las tendencias del año.",
    highlights: [
      "Organizada por la Camera Nazionale della Moda Italiana.",
      "Los desfiles ocurren en palazzos históricos y espacios industriales reconvertidos.",
      "Es la antesala directa de Paris Fashion Week en el calendario internacional.",
      "Milán concentra el cluster industrial textil más sofisticado del mundo.",
    ],
    context:
      "Milán es la ciudad donde la moda dialoga con la industria: las casas italianas combinan herencia artesanal con producción de alto volumen y suelen presentar las propuestas más comerciales del calendario europeo.",
    background:
      "La semana milanesa se consolidó en los años setenta y ochenta de la mano de Armani, Versace y Prada, generación que redefinió la estética del lujo italiano y proyectó la ciudad como referencia global.",
    impact:
      "Para las modelos, Milán es la plataforma de las campañas masivas: muchas castings derivan en contratos publicitarios con marcas globales y editoriales en revistas italianas con distribución internacional.",
    whatsNext:
      "Las próximas temporadas avanzan hacia un calendario más diverso, con presencia creciente de diseñadores emergentes y nombres latinoamericanos invitados por la Camera della Moda.",
    image: milanFW,
  },
  {
    slug: "nueva-york-fashion-week",
    city: "Nueva York",
    tier: "diamante",
    description:
      "New York Fashion Week abre el calendario internacional. Plataforma de diseñadores americanos y de diversidad creativa, combina nombres establecidos con talento emergente.",
    highlights: [
      "Fundada en 1943 por Eleanor Lambert como Press Week.",
      "El IMG Fashion Week se celebra principalmente en Spring Studios.",
      "Históricamente da espacio a diseñadores latinoamericanos como Carolina Herrera y Óscar de la Renta.",
      "Es la semana con mayor presencia de marcas con enfoque comercial directo al consumidor.",
    ],
    context:
      "Nueva York funciona como termómetro inicial de cada temporada: lo que aquí se valida tiene altas probabilidades de replicarse en Londres, Milán y París. La industria estadounidense ha integrado a marcas con fuerte ADN digital, lo que ha modernizado el formato.",
    background:
      "La semana surgió durante la Segunda Guerra Mundial, cuando la imposibilidad de viajar a París obligó a la prensa estadounidense a crear su propio calendario. Esa pragmatismo sigue caracterizando a la edición neoyorquina.",
    impact:
      "Para las modelos latinoamericanas, Nueva York es a menudo el primer gran escenario internacional, con agencias como IMG, Wilhelmina o The Society reclutando talento durante los castings de cada temporada.",
    whatsNext:
      "El CFDA continúa apostando por integrar tecnología, formatos híbridos y diseñadores con compromisos de sostenibilidad concretos como ejes editoriales centrales del calendario.",
    image: nycFW,
  },
  {
    slug: "london-fashion-week",
    city: "Londres",
    tier: "diamante",
    description:
      "London Fashion Week es la semana más experimental del calendario internacional. Apuesta abiertamente por diseñadores emergentes, sastrería británica y propuestas conceptuales.",
    highlights: [
      "Organizada por el British Fashion Council desde 1984.",
      "Es la cuna de figuras como Alexander McQueen, Stella McCartney y JW Anderson.",
      "Combina marcas heritage como Burberry con nuevas voces internacionales.",
      "Tiene un fuerte componente académico vinculado a Central Saint Martins y al Royal College of Art.",
    ],
    context:
      "Londres opera como laboratorio creativo: muchas propuestas vistas aquí terminan filtrándose a los catálogos comerciales de las grandes maisons en temporadas posteriores. Para la prensa especializada, la semana es lectura obligada de tendencias incipientes.",
    background:
      "La ciudad transformó su escena de moda a mediados de los años ochenta y noventa con la consolidación de las escuelas británicas, que siguen siendo proveedoras directas de talento para las casas europeas más influyentes.",
    impact:
      "Para una modelo, abrir un desfile en Londres puede ser el paso previo a entrar al circuito de París o Milán, especialmente cuando la apertura ocurre con un diseñador respaldado por el British Fashion Council.",
    whatsNext:
      "El BFC continúa expandiendo programas de mentoring y becas para diseñadores internacionales, con un foco creciente en talento de África, Asia y América Latina.",
    image: londonFW,
  },
  {
    slug: "sao-paulo-fashion-week",
    city: "São Paulo",
    tier: "oro",
    description:
      "São Paulo Fashion Week es la cita más importante de la moda latinoamericana y la semana que ha proyectado a Brasil como referencia global en tendencias, modelos y diseñadores.",
    highlights: [
      "Fundada en 1996, originalmente como Morumbi Fashion.",
      "Plataforma histórica de modelos como Gisele Bündchen, Adriana Lima y Lais Ribeiro.",
      "Apuesta editorial fuerte por la sostenibilidad y el casting diverso.",
      "Trabaja en alianza con marcas locales como Osklen, Lenny Niemeyer y PatBO.",
    ],
    context:
      "São Paulo Fashion Week es la pasarela donde América Latina dialoga con el mercado global: editores europeos y estadounidenses asisten cada temporada para identificar talento, tejido cultural y narrativas estéticas únicas en la región.",
    background:
      "La semana paulista cambió el mapa internacional al introducir, en los años 2000, una generación de modelos brasileñas que dominaron las grandes campañas mundiales. Su impacto sigue presente en los castings actuales.",
    impact:
      "Para las modelos brasileñas y latinoamericanas, la semana funciona como puerta directa al circuito de Nueva York, Milán y París, además de consolidar contratos regionales con marcas y revistas continentales.",
    whatsNext:
      "Las próximas ediciones apuestan por desfiles con casting cien por ciento diverso, alianzas con casas europeas y un fuerte componente de moda circular y materiales sostenibles.",
    image: saoPauloFW,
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
      "Convertirse en Miss Universo es el resultado de meses de preparación y de una competencia que evalúa mucho más que la belleza física. Esta guía explica cada etapa del certamen, desde la llegada de las candidatas hasta la coronación final, con el contexto histórico y editorial que da sentido a cada decisión del jurado.",
    sections: [
      { heading: "Qué es Miss Universo hoy", body: "Miss Universo es, junto con Miss Mundo y Miss Internacional, uno de los tres grandes certámenes del llamado Grand Slam de la belleza global. Funciona como franquicia, con licencias nacionales que organizan procesos internos para definir a la representante que viajará a la final mundial." },
      { heading: "Llegada y registro", body: "Las candidatas arriban al país sede entre dos y tres semanas antes de la final. Reciben acreditaciones, pasan por sesiones fotográficas oficiales y participan en eventos de bienvenida con autoridades locales y patrocinadores. Cada aparición pública cuenta como evaluación informal por parte de la organización." },
      { heading: "Etapa preliminar", body: "Días antes de la gala, las representantes compiten en pruebas privadas frente al jurado: entrevista personal, desfile en traje de baño y desfile en traje de gala. Esta puntuación define el grupo de semifinalistas y suele ser determinante para llegar al top final televisado." },
      { heading: "Traje típico", body: "Una de las galas más mediáticas. Cada candidata presenta un atuendo inspirado en la identidad cultural de su país. Algunos diseños se convierten en piezas icónicas que se recuerdan durante décadas y suelen ser piezas trabajadas por diseñadores reconocidos en cada país." },
      { heading: "Gala final", body: "El programa televisado abre con la presentación de las semifinalistas. La competencia se reduce en rondas: traje de baño, traje de gala y preguntas finales. La nueva Miss Universo es coronada por la titular saliente en una ceremonia que se ha convertido en parte del imaginario popular." },
      { heading: "Después de la corona", body: "La nueva Miss Universo se traslada a la ciudad sede de la organización durante su año de reinado y emprende una agenda internacional de viajes, campañas, alianzas con marcas y proyectos sociales que definirán su carrera profesional posterior al certamen." },
    ],
    image: missUniverso,
    tags: ["certamenes", "Miss Universo", "Guía"],
  },
  {
    slug: "calendario-fashion-weeks",
    category: "moda",
    title: "Calendario internacional de Fashion Weeks: las Big Four explicadas",
    intro:
      "El calendario internacional de la moda gira en torno a cuatro ciudades: Nueva York, Londres, Milán y París. Cada una marca tendencias y abre sus puertas a editores, compradores y celebridades dos veces al año. Esta guía detalla por qué importa cada semana, qué se decide en ella y cómo se complementan entre sí.",
    sections: [
      { heading: "Por qué existen las Big Four", body: "Estas cuatro ciudades concentran el grueso de la producción editorial, publicitaria y comercial de la moda global. Sus calendarios están coordinados por las federaciones nacionales para que editores, compradores y celebridades puedan recorrerlas en una misma gira de cuatro semanas." },
      { heading: "Nueva York", body: "Inaugura el calendario en febrero y septiembre. Reúne a marcas estadounidenses y a diseñadores latinoamericanos con presencia internacional. Los desfiles se concentran en Spring Studios y otras sedes del bajo Manhattan, y suelen marcar la pauta comercial directa al consumidor." },
      { heading: "Londres", body: "Le sigue inmediatamente y se distingue por su apuesta al talento emergente, la sastrería británica y propuestas conceptuales. Es la semana más experimental de las cuatro y funciona como semillero para las casas que luego desfilan en Milán y París." },
      { heading: "Milán", body: "Vuelve la mirada al lujo italiano. Es la temporada en la que Prada, Versace, Gucci, Armani y Dolce & Gabbana fijan el estándar de la temporada para la industria del prêt-à-porter. Sus colecciones definen el tono comercial del año." },
      { heading: "París", body: "Cierra el ciclo con las maisons más influyentes del mundo y las casas de alta costura. Las colecciones presentadas aquí suelen definir el rumbo estético del año y atraen a los principales medios editoriales internacionales." },
      { heading: "Más allá de las Big Four", body: "Otras semanas como São Paulo, Tokio, Shanghái o Madrid han ganado terreno y se han convertido en plataformas decisivas para diseñadores y modelos de sus regiones, con creciente cobertura editorial internacional." },
    ],
    image: parisFW,
    tags: ["moda", "Fashion Week", "Guía"],
  },
  {
    slug: "como-funciona-la-industria-del-modelaje",
    category: "moda",
    title: "Cómo funciona la industria del modelaje internacional",
    intro:
      "El modelaje profesional se sostiene en una red global de agencias, castings, agencias madre y management. Esta guía explica cómo opera la industria, cómo se firman contratos internacionales y qué papel cumplen las Fashion Weeks en la carrera de una modelo.",
    sections: [
      { heading: "Las agencias madre", body: "Cada modelo cuenta con una agencia madre en su país de origen que gestiona su carrera localmente y la conecta con agencias internacionales mediante contratos de representación. La agencia madre cobra una comisión sobre cada contrato firmado en el extranjero." },
      { heading: "Castings y placement", body: "Antes de cada Fashion Week, las agencias internacionales seleccionan modelos a partir de pruebas y polaroids. Si una modelo es confirmada, se traslada a la ciudad sede durante semanas, comparte modelos apartment y realiza decenas de castings al día." },
      { heading: "Contratos y tarifas", body: "Las tarifas se negocian entre la agencia madre y la agencia internacional. Una modelo puede cobrar desde un fee simbólico por desfilar en una semana emergente hasta cifras de seis cifras por una campaña global con una casa de lujo." },
      { heading: "Editoriales y campañas", body: "Las editoriales en revistas como Vogue, Harper's Bazaar o Elle no suelen pagar grandes sumas, pero funcionan como inversión: una portada o una historia editorial fuerte se traduce después en contratos publicitarios mucho más altos." },
      { heading: "Latinoamérica en el circuito", body: "Modelos brasileñas, mexicanas, colombianas, venezolanas y argentinas tienen una larga tradición de proyección global. Hoy, las nuevas generaciones se mueven entre São Paulo, Nueva York, París y Milán con agencias que las representan en cada plaza." },
    ],
    image: nycFW,
    tags: ["moda", "Modelaje", "Guía"],
  },
];
