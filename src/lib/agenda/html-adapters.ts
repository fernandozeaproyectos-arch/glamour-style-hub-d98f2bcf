/**
 * Deterministic readers for official venue pages that publish dates in HTML
 * but not as schema.org Event data. Each adapter is bound to one hostname and
 * only emits facts printed on that page (name, date/time, hall, ticket link).
 */
type Node = Record<string, unknown>;

const MONTHS: Record<string, string> = {
  ene: "01", feb: "02", mar: "03", abr: "04", may: "05", jun: "06",
  jul: "07", ago: "08", sep: "09", sept: "09", oct: "10", nov: "11", dic: "12",
};
const clean = (s: string) =>
  s.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** "15 oct 2026 21:00 h" -> "2026-10-15T21:00" */
export function spanishDate(s: string): string | null {
  const m = /(\d{1,2})\s+([a-zé]{3,4})\.?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/i.exec(s);
  const mm = m && MONTHS[m[2].toLowerCase()];
  if (!m || !mm) return null;
  const date = `${m[3]}-${mm}-${m[1].padStart(2, "0")}`;
  return m[4] ? `${date}T${m[4].padStart(2, "0")}:${m[5]}` : date;
}

function conjuntoSantander(html: string, url: string): Node[] {
  const title = clean(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "");
  if (!title) return [];
  const nodes: Node[] = [];
  for (const block of html.split('class="fecha-info"').slice(1, 51)) {
    const startDate = spanishDate(clean(/<p class="fecha">([\s\S]*?)<\/p>/i.exec(block)?.[1] ?? ""));
    if (!startDate) continue;
    const ticket = /href="(https:\/\/boletos\.conjuntosantander\.com\/[^"]+)"/.exec(block)?.[1];
    nodes.push({
      "@type": "Event",
      name: title,
      startDate,
      url,
      location: {
        name: "Conjunto Santander de Artes Escénicas",
        address: { addressLocality: "Zapopan", addressCountry: "MX" },
      },
      ...(ticket ? { offers: { url: ticket.replace(/&amp;/g, "&") } } : {}),
    });
  }
  return nodes;
}


const FULL_MONTHS: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7,
  agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};
const WEEKDAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Year-less listings ("Miércoles 14 Octubre 21:00 hrs"): choose this year or
 * next, and accept only when the printed weekday matches that calendar date.
 */
export function weekdayDate(s: string, now = new Date()): string | null {
  const m = /([a-záéíóú]+)\s+(?:de\s+)?(\d{1,2})\s+(?:de\s+)?([a-z]+)\s+(\d{1,2}):(\d{2})/i.exec(fold(s));
  if (!m) return null;
  const wd = WEEKDAYS.indexOf(m[1]);
  const month = FULL_MONTHS[m[3]];
  if (wd < 0 || !month) return null;
  const day = Number(m[2]);
  for (const year of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCMonth() !== month - 1) return null;
    // Next year is considered only once this year's date has passed.
    if (d.getTime() < now.getTime() - 2 * 86400000) continue;
    if (d.getUTCDay() !== wd) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}`;
  }
  return null;
}

function auditorioTelmex(html: string, url: string): Node[] {
  const nodes: Node[] = [];
  for (const m of html.matchAll(
    /<a href="(evento\.php\?e=\d+)">[\s\S]*?<p class="infoTit">([\s\S]*?)<\/p>\s*<p class="infoTxt">([\s\S]*?)<\/p>/gi,
  )) {
    const name = clean(m[2]);
    const eventUrl = new URL(m[1], url).href;
    for (const line of m[3].split(/<br\s*\/?>/i)) {
      const startDate = weekdayDate(clean(line));
      if (!name || !startDate) continue;
      nodes.push({
        "@type": "Event",
        name,
        startDate,
        url: eventUrl,
        location: { name: "Auditorio Telmex", address: { addressLocality: "Zapopan", addressCountry: "MX" } },
      });
    }
  }
  return nodes;
}

/** OCESA pages embed their own event records (name, venue, local date). */
function ocesa(html: string, url: string): Node[] {
  const data = html.replace(/\\"/g, '"');
  const nodes: Node[] = [];
  const seen = new Set<string>();
  for (const m of data.matchAll(
    /"venue":\{"id":\d+,"name":"([^"]{2,120})","city":"([^"]{2,80})","country":"([^"]{2,60})"/g,
  )) {
    const before = data.slice(Math.max(0, m.index! - 2500), m.index);
    const after = data.slice(m.index!, m.index! + 2500);
    const name = [...before.matchAll(/"promoterIds":\[[\d,]*\],"name":"([^"]{2,200})"/g)].pop()?.[1];
    const date = [...before.matchAll(/"eventDate":"(\d{4}-\d{2}-\d{2})T00:00:00Z?"/g)].pop()?.[1];
    const path = /"url":"(\/todos-los-eventos\/[a-z0-9-]+)"/.exec(after)?.[1];
    if (!name || !date || !path) continue;
    const key = `${path}|${date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    nodes.push({
      "@type": "Event",
      name,
      startDate: date,
      url: new URL(path, url).href,
      // OCESA labels metro areas loosely (Zapopan as "Guadalajara"); match by venue + country.
      location: { name: m[1], address: { addressCountry: m[3] } },
    });
  }
  return nodes;
}

const EN_MONTHS: Record<string, string> = {
  january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
};
/** Venue CMS used by several US arenas: "info clearfix" blocks with m-date spans. */
const ARENA_CMS: Record<string, { venue: string; city: string }> = {
  "www.t-mobilearena.com": { venue: "T-Mobile Arena", city: "Las Vegas" },
  "houstontoyotacenter.com": { venue: "Toyota Center", city: "Houston" },
  "www.houstontoyotacenter.com": { venue: "Toyota Center", city: "Houston" },
};
function arenaCms(html: string, url: string): Node[] {
  const site = ARENA_CMS[new URL(url).hostname];
  if (!site) return [];
  const nodes: Node[] = [];
  for (const block of html.split('class="info clearfix"').slice(1, 101)) {
    const month = EN_MONTHS[clean(/m-date__month">([^<]+)</.exec(block)?.[1] ?? "").toLowerCase()];
    const day = /m-date__day">(\d{1,2})</.exec(block)?.[1];
    const year = /m-date__year">,?\s*(\d{4})</.exec(block)?.[1];
    const time = /class="start">\s*(\d{1,2}):(\d{2})\s*([AP]M)/i.exec(block);
    const link = /<h3 class="title[^"]*">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    if (!month || !day || !year || !link) continue;
    const name = clean(link[2]);
    // Sports fixtures are outside the entertainment agenda.
    if (!name || /\bvs\.?\b/i.test(name)) continue;
    let startDate = `${year}-${month}-${day.padStart(2, "0")}`;
    if (time) {
      let h = Number(time[1]) % 12;
      if (time[3].toUpperCase() === "PM") h += 12;
      startDate += `T${String(h).padStart(2, "0")}:${time[2]}`;
    }
    nodes.push({
      "@type": "Event",
      name,
      startDate,
      url: new URL(link[1], url).href,
      location: { name: site.venue, address: { addressLocality: site.city, addressCountry: "US" } },
    });
  }
  return nodes;
}

const ADAPTERS: Record<string, (html: string, url: string) => Node[]> = {
  "www.conjuntosantander.com": conjuntoSantander,
  "www.auditorio-telmex.com": auditorioTelmex,
  "www.ocesa.com.mx": ocesa,
};

export function htmlAdapterNodes(html: string, url: string): Node[] {
  try {
    const host = new URL(url).hostname;
    const adapter = ADAPTERS[host] ?? (ARENA_CMS[host] ? arenaCms : undefined);
    return adapter ? adapter(html, url).slice(0, 100) : [];
  } catch {
    return [];
  }
}
