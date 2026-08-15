// Páginas de casa (calidad revista) + tipo compartido de anuncio.
// Formatos: página completa, media, tercio y cuarto de página.
// En Glamour & Estilo estas páginas promueven las plataformas propias:
// media kit, directorio de talento, personalidades y el boletín editorial.

export type AdSize = "full" | "half" | "third" | "quarter";

export type MagazineAd = {
  id: string;
  name: string;
  kicker: string;
  headline: string;
  body: string;
  cta: string;
  url: string;
  image_url: string | null;
  logo_url: string | null;
  size: AdSize;
  house: boolean;
  /** Paleta editorial del anuncio. */
  theme?: "ink" | "gold" | "paper" | "glam";
  /** Línea de datos/credenciales que refuerza el anuncio. */
  facts?: string[];
};

export const AD_HEIGHT: Record<AdSize, number> = {
  full: 1,
  half: 0.5,
  third: 0.34,
  quarter: 0.25,
};

type Brand = {
  name: string;
  kicker: string;
  url: string;
  cta: string;
  theme: NonNullable<MagazineAd["theme"]>;
  facts: string[];
  copy: Record<AdSize, { headline: string; body: string }>;
};

const BRANDS: Brand[] = [
  {
    name: "Glamour & Estilo",
    kicker: "Revista digital de moda y estilo",
    url: "https://glamouryestilo.com",
    cta: "glamouryestilo.com",
    theme: "ink",
    facts: ["Moda", "Belleza", "Certámenes", "Estilo de vida"],
    copy: {
      full: {
        headline: "El estilo no se persigue: se edita.",
        body: "Moda, belleza, certámenes y la vida social de Latinoamérica narrados con criterio editorial. Cada quincena, una edición hecha para leerse despacio.",
      },
      half: {
        headline: "Una mirada editorial al glamour latinoamericano.",
        body: "Pasarelas, protagonistas y tendencias con firma propia.",
      },
      third: {
        headline: "Moda, belleza y certámenes con criterio.",
        body: "Descubre la edición completa.",
      },
      quarter: { headline: "El estilo es una decisión.", body: "" },
    },
  },
  {
    name: "Media Kit 2026",
    kicker: "Alianzas de marca",
    url: "https://glamouryestilo.com/mediakit",
    cta: "glamouryestilo.com/mediakit",
    theme: "gold",
    facts: ["Contenido patrocinado", "Portadas", "Instagram", "Newsletter"],
    copy: {
      full: {
        headline: "Su marca, contada como un reportaje de moda.",
        body: "Producción editorial, portadas digitales y campañas en Instagram para casas de moda, belleza y lujo que buscan a la audiencia correcta.",
      },
      half: {
        headline: "Publicidad que se lee como editorial.",
        body: "Formatos, tarifas y paquetes a la medida en nuestro media kit.",
      },
      third: {
        headline: "Anuncie con criterio editorial.",
        body: "Consulte el media kit 2026.",
      },
      quarter: { headline: "Alianzas de marca 2026.", body: "" },
    },
  },
  {
    name: "Directorio de Talento",
    kicker: "Modelos · Diseño · Belleza",
    url: "https://glamouryestilo.com/talento",
    cta: "glamouryestilo.com/talento",
    theme: "paper",
    facts: ["Modelos", "Reinas de belleza", "Estilistas", "Fotografía"],
    copy: {
      full: {
        headline: "El talento latinoamericano merece una vitrina a su altura.",
        body: "Modelos, reinas de belleza, estilistas y fotógrafos con perfil profesional publicado y visible para casas de moda y agencias de la región.",
      },
      half: {
        headline: "Registre su perfil profesional.",
        body: "Una vitrina editorial para el talento de la industria.",
      },
      third: {
        headline: "Talento con vitrina editorial.",
        body: "Postule su perfil.",
      },
      quarter: { headline: "Directorio de talento.", body: "" },
    },
  },
  {
    name: "Personalidades",
    kicker: "Perfiles y entrevistas",
    url: "https://glamouryestilo.com/personalidades",
    cta: "glamouryestilo.com/personalidades",
    theme: "glam",
    facts: ["Perfiles", "Entrevistas", "Trayectorias", "Portadas"],
    copy: {
      full: {
        headline: "Detrás de cada portada hay una trayectoria.",
        body: "Perfiles extensos de las figuras que definen la moda, la belleza y los certámenes en Latinoamérica, con archivo fotográfico y contexto.",
      },
      half: {
        headline: "Las protagonistas, en profundidad.",
        body: "Perfiles y entrevistas del archivo editorial.",
      },
      third: { headline: "Perfiles con profundidad.", body: "Lea el archivo." },
      quarter: { headline: "Las protagonistas del estilo.", body: "" },
    },
  },
];

function build(brand: Brand, size: AdSize): MagazineAd {
  return {
    id: `house-${brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${size}`,
    name: brand.name,
    kicker: brand.kicker,
    headline: brand.copy[size].headline,
    body: brand.copy[size].body,
    cta: brand.cta,
    url: brand.url,
    image_url: null,
    logo_url: null,
    size,
    house: true,
    theme: brand.theme,
    facts: size === "full" || size === "half" ? brand.facts : [],
  };
}

/** Catálogo completo de páginas de casa en los cuatro formatos. */
export const HOUSE_ADS: MagazineAd[] = BRANDS.flatMap((b) =>
  (["full", "half", "third", "quarter"] as AdSize[]).map((s) => build(b, s)),
);
