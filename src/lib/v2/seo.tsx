/* ============================================================
   SEO — helpers centrales del portal.
   Palabras clave verticales, metadatos ricos y JSON-LD para que
   Google indexe bien: noticias, categorías, AGENDA DE EVENTOS
   (schema.org/Event, crítico para búsquedas de eventos),
   certámenes, tips de belleza y moda.
   ============================================================ */
import type { EventRow } from '@/lib/types';

export const SITE_NAME = 'Glamour & Estilo';
export const SITE_LANG = 'es';

export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

/** URL absoluta (metadataBase) a partir de una ruta. */
export function abs(path = '/'): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Palabras clave maestras del vertical (home + categorías + artículos). */
export const SEO_KEYWORDS = [
  'celebridades', 'famosos', 'noticias de celebridades', 'farándula',
  'moda', 'tendencias de moda', 'alfombra roja', 'estilos de las celebrities',
  'belleza', 'tips de belleza', 'maquillaje', 'skincare', 'cuidado de la piel', 'cabello',
  'certámenes de belleza', 'Miss Universo', 'Miss Mundo', 'Miss Grand International', 'corona de belleza',
  'galas de premios', 'Met Gala', 'Latin Grammy', 'Golden Globes', 'Óscar', 'Goya',
  'eventos', 'agenda de eventos', 'eventos hoy', 'eventos en México', 'eventos en Estados Unidos', 'eventos en Colombia', 'eventos en España',
  'royals', 'Realeza', 'red carpet', 'portada glamour',
  // Secciones «Más» de contenido editorial
  'gastronomía', 'restaurantes', 'gastronomía y vino', 'cocina', 'recetas',
  'turismo', 'viajes', 'viajes de lujo', 'destinos turísticos', 'hoteles de lujo', 'cruceros',
];

/** Diccionario de temas → keywords extra por titular de noticia o evento. */
const TOPIC_KEYWORDS: Array<{ rx: RegExp; kw: string[] }> = [
  { rx: /miss universo/i, kw: ['Miss Universo', 'Miss Universo 2026', 'certamen de belleza'] },
  { rx: /miss (mundo|grand|international|teen|universal)/i, kw: ['Miss Mundo', 'Miss Grand International'] },
  { rx: /latin\s?-?grammy/i, kw: ['Latin Grammy 2026', 'Latin Grammy'] },
  { rx: /met\s?gala/i, kw: ['Met Gala', 'Met Gala 2027'] },
  { rx: /golden globes/i, kw: ['Golden Globes'] },
  { rx: /(óscar|oscar)/i, kw: ['Óscar', 'Academy Awards'] },
  { rx: /goya/i, kw: ['Premios Goya'] },
  { rx: /princesa\s?de\s?asturias/i, kw: ['Premios Princesa de Asturias', 'Oviedo'] },
  { rx: /(alfombra roja|red carpet)/i, kw: ['alfombra roja', 'looks de celebrities'] },
  { rx: /(reina\s?letizia|rey\s?felipe|familia\s?real|royals|princesa\s?leonor|infanta)/i, kw: ['Casa Real', 'royals', 'realeza'] },
  { rx: /(boda|casamiento|matrimonio)/i, kw: ['boda de celebrities'] },
  { rx: /(skin entre ?(cuidados)?|skincare|cuidado de la piel)/i, kw: ['skincare', 'rutinas de belleza'] },
  { rx: /(maquillaje|make ?up|labial)/i, kw: ['maquillaje', 'tutoriales de belleza'] },
  { rx: /(cabello|pelo|corte de pelo|flequillo)/i, kw: ['cabello', 'cortes de pelo'] },
  { rx: /(perfume|fragancia|Eau de)/i, kw: ['perfumes', 'fragancias'] },
  { rx: /(desfile|pasarela|fashion week|semana de la moda)/i, kw: ['fashion week', 'pasarelas', 'moda'] },
  { rx: /(concierto|gira|tour)/i, kw: ['conciertos', 'giras musicales'] },
  { rx: /(gastronom[íi]|restaurante|asador|chef|menú semanal|vin[íi]cola|\\bvino\\b|pasteler|arroz|platos de cuchara)/i, kw: ['gastronomía', 'recetas', 'restaurantes', 'cocina', 'chef'] },
  { rx: /(turismo|turístico|hotel|hoteles|escapada|crucero|vacaciones|destino|viaje en barco|retiros? de yoga|los 10 mejores destinos)/i, kw: ['turismo', 'viajes', 'destinos', 'hoteles', 'escapadas'] },
  { rx: /(documental|estreno|serie)/i, kw: ['estrenos de series', 'documentales'] },
  { rx: /(halloween)/i, kw: ['Halloween', 'disfraz de celebrities'] },
];

/** Palabras clave de una noticia = verticales + las detectadas por el diccionario. */
export function keywordsDeTitular(texto: string, categoryName?: string): string[] {
  const kws = new Set<string>(SEO_KEYWORDS);
  for (const t of TOPIC_KEYWORDS) if (t.rx.test(texto)) t.kw.forEach((k) => kws.add(k));
  if (categoryName) kws.add(categoryName.toLowerCase());
  return [...kws];
}

/* ── JSON-LD ── */

function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** Componente <script ld+json> inyectable. */
export function LdJson({ data }: { data: object | object[] }) {
  // eslint-disable-next-line react/no-danger
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />;
}

export const ORG_LD = {
  '@context': 'https://schema.org',
  '@type': 'NewsMediaOrganization',
  name: SITE_NAME,
  url: siteUrl(),
  logo: { '@type': 'ImageObject', url: abs('/logo-glamour-estilo.png') },
  sameAs: [],
};

export const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: siteUrl(),
  inLanguage: SITE_LANG,
};

/** BreadcrumbList de una ruta progresiva. */
export function breadcrumbLd(items: Array<{ name: string; url: string }>): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

/** CollectionPage + ItemList (categorías y agenda). */
export function collectionLd(name: string, urlPath: string, entries: Array<{ name: string; url: string }>): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: abs(urlPath),
    inLanguage: SITE_LANG,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: entries.slice(0, 30).map((e, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: e.name,
        url: e.url,
      })),
    },
  };
}

/** Schema.org/Event — CRÍTICO: así Google muestra los eventos en búsqueda
 *  (panel de eventos con fecha, lugar y portada) y en Google Maps/busca. */
export function eventLd(ev: EventRow): object {
  const iso = (v: string | Date | null | undefined): string | undefined => {
    if (!v) return undefined;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? undefined : d.toISOString();
  };
  const startDate = iso(ev.starts_at);
  const endDate = iso(ev.ends_at);
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: ev.title,
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(ev.image_url ? { image: [ev.image_url] } : {}),
    ...(ev.description ? { description: ev.description } : {}),
    location: {
      '@type': 'Place',
      ...(ev.venue ? { name: ev.venue } : {}),
      address: {
        '@type': 'PostalAddress',
        ...(ev.city ? { addressLocality: ev.city } : {}),
        addressCountry: ev.country ?? '',
      },
    },
    ...(ev.ticket_url ? { offers: { '@type': 'Offer', url: ev.ticket_url, availability: 'https://schema.org/InStock', validFrom: new Date().toISOString() } } : {}),
    organizer: { '@type': 'Organization', name: SITE_NAME, url: siteUrl() },
  };
}
