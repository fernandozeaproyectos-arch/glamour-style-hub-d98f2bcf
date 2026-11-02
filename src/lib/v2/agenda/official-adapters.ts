import { sameOrigin } from "./transport.server";
interface OcesaEvent {
  name?: string;
  image?: string;
  imageUrl?: string;
  eventDate?: string;
  isDeleted?: boolean;
  url?: string;
  mainEventInformation?: string;
  lineup?: Array<{ name?: string; isPrimary?: boolean; type?: string }>;
  venue?: { name?: string; city?: string; country?: string };
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries(
    [...tag.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map((m) => [m[1].toLowerCase(), m[3]]),
  );
}
function label(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(
      /&([aeiou])acute;/gi,
      (_m, letter: string) =>
        ({ a: "á", e: "é", i: "í", o: "ó", u: "ú" })[letter.toLowerCase()] || letter,
    )
    .replace(/&ntilde;/gi, "ñ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** Verified Auditorio detail header: day only, since its time fields disagree. */
function auditorioFacts(html: string): unknown[] {
  let venueConfirmed = false;
  for (const match of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(match[1]);
      if (
        data["@type"] === "Organization" &&
        data.name === "Auditorio Nacional" &&
        data.address?.addressRegion === "CDMX" &&
        data.address?.addressCountry === "MX"
      )
        venueConfirmed = true;
    } catch {
      /* unverified venue must not supply location */
    }
  }
  if (!venueConfirmed) return [];
  const start = html.search(/<div\b[^>]*class=["'][^"']*\bheader-titulo\b/i);
  if (start < 0) return [];
  const end = html.indexOf("</section>", start);
  if (end < 0) return [];
  const header = html.slice(start, end);
  const title = [...header.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi)].find(
    (m) => attributes(m[1]).itemprop === "name",
  );
  if (
    !title ||
    !/itemprop=["']location["']/.test(header) ||
    !/<p\b[^>]*itemprop=["']name["'][^>]*>\s*Auditorio Nacional\s*<\/p>/i.test(header)
  )
    return [];
  const dates = [...header.matchAll(/<li\b([^>]*)>/gi)]
    .map((m) => attributes(m[1]))
    .filter((a) => a.itemprop === "startDate" && /^\d{4}-\d{2}-\d{2}[ T]/.test(a.content ?? ""))
    .map((a) => a.content.slice(0, 10));
  return [...new Set(dates)].map((date) => ({
    "@type": "Event",
    name: label(title[2]),
    startDate: date,
    location: {
      name: "Auditorio Nacional",
      address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
    },
  }));
}

/** Read an embedded JSON array without executing source scripts or expressions. */
function jsonArray(text: string, start: number): unknown[] | undefined {
  let depth = 0,
    quoted = false,
    escaped = false;
  for (let i = start; i < text.length && i - start < 1_000_000; i++) {
    const char = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === "[") depth++;
    else if (char === "]" && --depth === 0) {
      try {
        const result = JSON.parse(text.slice(start, i + 1));
        return Array.isArray(result) ? result : undefined;
      } catch {
        return undefined;
      }
    }
  }
}

function ocesaFacts(html: string, url: string): unknown[] {
  const chunks: string[] = [];
  for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const call = match[1].match(/^\s*self\.__next_f\.push\((\[[\s\S]*\])\)\s*;?\s*$/);
    if (!call) continue;
    try {
      const data = JSON.parse(call[1]);
      if (data[0] === 1 && typeof data[1] === "string") chunks.push(data[1]);
    } catch {
      /* unsupported application data is never executed */
    }
  }
  const text = chunks.join("");
  const events: unknown[] = [];
  for (const match of text.matchAll(/"events"\s*:\s*\[/g)) {
    if (match.index! > 0 && text[match.index! - 1] === "\\") continue;
    for (const raw of (jsonArray(text, match.index! + match[0].lastIndexOf("[")) ?? []).slice(
      0,
      30,
    )) {
      if (!raw || typeof raw !== "object") continue;
      const event = raw as OcesaEvent;
      if (
        event.isDeleted !== false ||
        typeof event.eventDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T/.test(event.eventDate) ||
        !event.venue
      )
        continue;
      if (typeof event.url !== "string") continue;
      let eventUrl: string;
      try {
        eventUrl = new URL(event.url, url).href;
      } catch {
        continue;
      }
      if (!sameOrigin(eventUrl, url)) continue;
      const notice = label(`${event.name} ${event.mainEventInformation ?? ""}`);
      const status = /\b(?:cancelad[oa]s?|cancelled|canceled)\b/i.test(notice)
        ? "EventCancelled"
        : /\b(?:pospuest[oa]s?|postponed)\b/i.test(notice)
          ? "EventPostponed"
          : /\b(?:reprogramad[oa]s?|rescheduled)\b/i.test(notice)
            ? "EventRescheduled"
            : null;
      events.push({
        "@type": "Event",
        name: event.name,
        image: event.image || event.imageUrl,
        startDate: event.eventDate.slice(0, 10),
        ...(status ? { eventStatus: "https://schema.org/" + status } : {}),
        url: eventUrl,
        performer: Array.isArray(event.lineup)
          ? event.lineup
              .filter((p) => p.isPrimary === true || p.type === "headline")
              .filter((p) => typeof p.name === "string")
              .map((p) => ({ name: p.name }))
          : [],
        location: {
          name: event.venue.name,
          address: {
            addressLocality:
              event.venue.city === "Mexico City" ? "Ciudad de México" : event.venue.city,
            addressCountry: event.venue.country === "Mexico" ? "MX" : event.venue.country,
          },
        },
      });
    }
  }
  return events;
}

/** Reused explicit-year venue formats from v1; no year/weekday inference. */
function printedSpanishDate(raw: string): string | null {
  const months: Record<string, string> = {
    ene: "01",
    enero: "01",
    feb: "02",
    febrero: "02",
    mar: "03",
    marzo: "03",
    abr: "04",
    abril: "04",
    may: "05",
    mayo: "05",
    jun: "06",
    junio: "06",
    jul: "07",
    julio: "07",
    ago: "08",
    agosto: "08",
    sep: "09",
    sept: "09",
    septiembre: "09",
    oct: "10",
    octubre: "10",
    nov: "11",
    noviembre: "11",
    dic: "12",
    diciembre: "12",
  };
  const match = label(raw).match(
    /\b(\d{1,2})\s+(?:de\s+)?([a-z]+)\.?\s+(?:de\s+)?(\d{4})\b(?:\s*(?:-|–|a las)?\s*(\d{1,2}):(\d{2}))?/i,
  );
  if (!match || !months[match[2].toLowerCase()]) return null;
  const date = `${match[3]}-${months[match[2].toLowerCase()]}-${match[1].padStart(2, "0")}`;
  return match[4] ? `${date}T${match[4].padStart(2, "0")}:${match[5]}` : date;
}
function venueFact(
  name: string,
  startDate: string,
  url: string,
  venue: string,
  city: string,
  country: string,
) {
  return {
    "@type": "Event",
    name,
    startDate,
    url,
    location: { name: venue, address: { addressLocality: city, addressCountry: country } },
  };
}
function metropolitanoFacts(html: string, url: string): unknown[] {
  const body = html.split("window.__NUXT__")[0];
  const facts: unknown[] = [];
  const seen = new Set<string>();
  for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attributes(m[1]).href;
    if (!href || !/^\/programacion\/eventos\/[a-z0-9-]+\/\d+\/?$/i.test(href)) continue;
    const after = body
      .slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 400)
      .split(/<a\b/i)[0];
    const text = label(m[2] + " " + after);
    const d = text.match(
      /(?:[a-záéíóú]{3,4}\.\s+)?\b\d{1,2}\s+[a-z]{3,4}\.?\s+\d{4}\b(?:\s*-\s*\d{1,2}:\d{2})?/i,
    );
    if (!d) continue;
    const name = text
      .slice(0, d.index)
      .replace(/\b(?:Agotado|Nuevo|Gratis)\b/gi, "")
      .replace(/[\s|–-]+$/, "")
      .trim();
    const start = printedSpanishDate(d[0]);
    if (!name || !start || seen.has(href + start)) continue;
    seen.add(href + start);
    facts.push(
      venueFact(
        name,
        start,
        new URL(href, url).href,
        "Teatro Metropolitano de Medellín",
        "Medellín",
        "CO",
      ),
    );
    if (facts.length >= 100) break;
  }
  return facts;
}
function granTeatroFacts(html: string, url: string): unknown[] {
  const facts: unknown[] = [];
  for (const card of html.split(/class=["'][^"']*\bcard-body\b[^"']*["']/i).slice(1, 101)) {
    const link = card.match(/<h3\b[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    const href = link && attributes(link[1]).href;
    const start = printedSpanishDate(card.match(/<time\b[^>]*>([\s\S]*?)<\/time>/i)?.[1] || "");
    if (!link || !href || !/^\/evento\//.test(href) || !start) continue;
    const name = label(link[2]);
    if (name)
      facts.push(
        venueFact(
          name,
          start,
          new URL(href, url).href,
          "Gran Teatro Nacional del Perú",
          "Lima",
          "PE",
        ),
      );
  }
  return facts;
}
function santanderFacts(html: string, url: string): unknown[] {
  const name = label(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "");
  if (!name) return [];
  const facts: unknown[] = [];
  for (const block of html.split(/class=["'][^"']*\bfecha-info\b[^"']*["']/i).slice(1, 51)) {
    const start = printedSpanishDate(
      block.match(/<p\b[^>]*class=["'][^"']*\bfecha\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)?.[1] || "",
    );
    if (start)
      facts.push(
        venueFact(name, start, url, "Conjunto Santander de las Artes Escénicas", "Zapopan", "MX"),
      );
  }
  return facts;
}

/** Telmex detail pages print the year and each performance; listings omit the year. */
function telmexFacts(html: string, url: string): unknown[] {
  const u = new URL(url);
  if (u.pathname !== "/evento.php" || !/^\d+$/.test(u.searchParams.get("e") || "")) return [];
  const heading = html.match(
    /<p\b[^>]*class=["'][^"']*\btitInfo\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i,
  );
  const name = label(heading?.[1] || "");
  if (
    !name ||
    !/Auditorio\s+Telmex/i.test(label(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ""))
  )
    return [];
  const facts: unknown[] = [];
  for (const block of html.matchAll(
    /<p\b[^>]*class=["'][^"']*\bsubTitInfo\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/gi,
  )) {
    for (const line of block[1].split(/<br\s*\/?\s*>/i)) {
      const start = printedSpanishDate(line);
      if (start) facts.push(venueFact(name, start, url, "Auditorio Telmex", "Zapopan", "MX"));
    }
  }
  return [...new Map(facts.map((f) => [JSON.stringify(f), f])).values()];
}

/** The calendar declares year/month in HTML; never infer them from today's date. */
function colonFacts(html: string, url: string): unknown[] {
  const u = new URL(url);
  if (!/^\/calendario\/?$/.test(u.pathname)) return [];
  const table = [...html.matchAll(/<table\b([^>]*)>/gi)]
    .map((m) => attributes(m[1]))
    .find((a) => a.id === "calendar-table");
  if (
    !table ||
    !/^\d{4}$/.test(table["data-currentyear"] || "") ||
    !/^\d{1,2}$/.test(table["data-currentmonth"] || "")
  )
    return [];
  const year = table["data-currentyear"],
    month = table["data-currentmonth"];
  if (
    Number(month) < 1 ||
    Number(month) > 12 ||
    (u.searchParams.has("a") && u.searchParams.get("a") !== year) ||
    (u.searchParams.has("mes") && Number(u.searchParams.get("mes")) !== Number(month))
  )
    return [];
  const facts: unknown[] = [];
  for (const block of html
    .split(/<div\b[^>]*class=["'][^"']*\bcalendar-item\b[^"']*["'][^>]*>/i)
    .slice(1, 151)) {
    const name = label(block.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || "");
    const day = label(
      block.match(
        /<div\b[^>]*class=["'][^"']*\bday-number\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
      )?.[1] || "",
    ).match(/^(\d{1,2})\.$/)?.[1];
    const hour = label(
      block.match(
        /<div\b[^>]*class=["'][^"']*\bday-hour\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
      )?.[1] || "",
    ).match(/(?:^|_)(\d{1,2})[.:](\d{2})\s*hs\b/i);
    const category = label(
      block.match(/<div\b[^>]*class=["']category["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || "",
    );
    if (!name || !day || /fuera|itinerante|otros espacios/i.test(category)) continue;
    const link = [...block.matchAll(/<a\b([^>]*)>/gi)]
      .map((m) => attributes(m[1]).href)
      .find((href) => href && /\/produccion\//.test(href));
    if (!link) continue;
    let detail: string;
    try {
      detail = new URL(link, url).href;
    } catch {
      continue;
    }
    if (!sameOrigin(detail, url)) continue;
    const start =
      `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` +
      (hour ? `T${hour[1].padStart(2, "0")}:${hour[2]}` : "");
    const venue =
      category === "CETC"
        ? "CETC del Teatro Colón"
        : category === "Salón Dorado"
          ? "Salón Dorado del Teatro Colón"
          : "Teatro Colón";
    facts.push(venueFact(name, start, detail, venue, "Buenos Aires", "AR"));
  }
  return facts;
}

/** Pure adapters reused from the verified source reader; no v1 tables are queried. */
export function officialFacts(html: string, url: string): unknown[] {
  const u = new URL(url);
  if (
    u.hostname.replace(/^www\./, "") === "auditorio.com.mx" &&
    /^\/cartelera\/\d{4}\//.test(u.pathname)
  )
    return auditorioFacts(html);
  if (
    [
      "ocesa.com.mx",
      "forognpseguros.mx",
      "estadiognpseguros.com",
      "palaciodelosdeportes.mx",
    ].includes(u.hostname.replace(/^www\./, ""))
  )
    return ocesaFacts(html, url);
  if (u.hostname.replace(/^www\./, "") === "teatrometropolitano.com")
    return metropolitanoFacts(html, url);
  if (u.hostname.replace(/^www\./, "") === "granteatronacional.pe")
    return granTeatroFacts(html, url);
  if (u.hostname.replace(/^www\./, "") === "conjuntosantander.com")
    return santanderFacts(html, url);
  if (u.hostname.replace(/^www\./, "") === "auditorio-telmex.com") return telmexFacts(html, url);
  if (u.hostname.replace(/^www\./, "") === "teatrocolon.org.ar") return colonFacts(html, url);
  return [];
}
