/* ============================================================
   SEO — helpers centrales del portal.
   Canónicas, metadatos sociales y JSON-LD basados en los datos
   visibles de noticias, categorías, revista y eventos.
   ============================================================ */
import type { EventRow } from "@/lib/v2/types";

export const SITE_NAME = "Glamour & Estilo";
export const SITE_LANG = "es";

export function siteUrl(): string {
  return "https://glamouryestilo.com";
}

/** URL absoluta (metadataBase) a partir de una ruta. */
export function abs(path = "/"): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export const INDEX_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
export const DEFAULT_IMAGE = abs("/og-glamour-estilo-20261104.jpg");

export function cleanDescription(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 170);
}

/** One server-rendered source of canonical and sharing metadata per page. */
export function pageSeo({
  title,
  description,
  path,
  image,
  type = "website",
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: "website" | "article";
  noindex?: boolean;
}) {
  const summary = cleanDescription(description);
  const photo = image && /^https?:\/\//i.test(image) ? image : DEFAULT_IMAGE;
  return {
    meta: [
      { title },
      { name: "description", content: summary },
      { name: "robots", content: noindex ? "noindex, follow" : INDEX_ROBOTS },
      { property: "og:type", content: type },
      { property: "og:locale", content: "es_MX" },
      { property: "og:title", content: title },
      { property: "og:description", content: summary },
      { property: "og:url", content: abs(path) },
      { property: "og:image", content: photo },
      { property: "og:image:alt", content: title },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: summary },
      { name: "twitter:image", content: photo },
      { name: "twitter:image:alt", content: title },
    ],
    links: [{ rel: "canonical", href: abs(path) }],
  };
}

/* ── JSON-LD ── */

function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Componente <script ld+json> inyectable. */
export function LdJson({ data }: { data: object | object[] }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />
  );
}

export const ORG_LD = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  "@id": abs("/#organization"),
  name: SITE_NAME,
  url: siteUrl(),
  logo: { "@type": "ImageObject", url: abs("/logo-glamour-estilo.png") },
};

export const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": abs("/#website"),
  publisher: { "@id": abs("/#organization") },
  name: SITE_NAME,
  url: siteUrl(),
  inLanguage: SITE_LANG,
};

/** BreadcrumbList de una ruta progresiva. */
export function breadcrumbLd(items: Array<{ name: string; url: string }>): object {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

/** CollectionPage + ItemList (categorías y agenda). */
export function collectionLd(
  name: string,
  urlPath: string,
  entries: Array<{ name: string; url: string }>,
): object {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    url: abs(urlPath),
    inLanguage: SITE_LANG,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: entries.slice(0, 30).map((e, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: e.name,
        url: e.url,
      })),
    },
  };
}

/** Event data mirrors the visible record. Rich-result eligibility is decided by Google. */
export function eventLd(ev: EventRow): object {
  const iso = (v: string | Date | null | undefined): string | undefined => {
    if (!v) return undefined;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? undefined : d.toISOString();
  };
  const startDate =
    ev.agenda_date_precision === "date" && ev.agenda_starts_on
      ? ev.agenda_starts_on
      : iso(ev.starts_at);
  const endDate = iso(ev.ends_at);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ev.title,
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    eventStatus:
      ev.agenda_status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : ev.agenda_status === "postponed"
          ? "https://schema.org/EventPostponed"
          : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(ev.image_url ? { image: [ev.image_url] } : {}),
    ...(ev.description ? { description: ev.description } : {}),
    location: {
      "@type": "Place",
      ...(ev.venue ? { name: ev.venue } : {}),
      address: {
        "@type": "PostalAddress",
        ...(ev.city ? { addressLocality: ev.city } : {}),
        addressCountry: ev.country ?? "",
      },
    },
    url: abs(`/agenda/${ev.slug}`),
  };
}
