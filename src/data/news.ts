// Catálogo editorial de secciones de Glamour & Estilo.
// Fuente única para etiquetas de categoría en la revista digital (flipbook y PDF).

export type Category = {
  slug: string;
  name: string;
  description: string;
  accent: string;
};

export const categories: Category[] = [
  {
    slug: "certamenes",
    name: "Certámenes",
    description: "Reinas de belleza, certámenes de Latinoamérica y Miss Universo.",
    accent: "text-gold-deep",
  },
  {
    slug: "moda",
    name: "Moda",
    description: "Pasarelas, colecciones y estilo de calle de las capitales.",
    accent: "text-gold-deep",
  },
  {
    slug: "belleza",
    name: "Belleza",
    description: "Skincare, maquillaje, peinados y cultura del cuidado.",
    accent: "text-gold-deep",
  },
  {
    slug: "celebridades",
    name: "Celebridades",
    description: "Vidas, romances y looks de las estrellas.",
    accent: "text-gold-deep",
  },
  {
    slug: "glamour",
    name: "Glamour",
    description: "Alfombras rojas, galas y la vida social del lujo.",
    accent: "text-gold-deep",
  },
  {
    slug: "turismo",
    name: "Estilo de Vida",
    description: "Destinos, hoteles y experiencias de lujo.",
    accent: "text-gold-deep",
  },
  {
    slug: "gastronomia",
    name: "Gastronomía",
    description: "Restaurantes, chefs y cultura culinaria.",
    accent: "text-gold-deep",
  },
];
