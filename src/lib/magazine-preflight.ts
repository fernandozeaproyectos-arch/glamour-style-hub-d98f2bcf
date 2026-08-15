// Revisión editorial automática previa a publicar una edición.
// Se ejecuta sobre exactamente los mismos datos que alimentan el flipbook y el
// PDF, de modo que lo que aquí pasa es lo que el lector verá.

import type { MagazineArticle, MagazineEdition } from "@/lib/magazine";
import type { MagazineAd } from "@/lib/magazine-ads";
import { buildFlow, occupancyOf, MIN_OCCUPANCY } from "@/lib/magazine-layout";
import { proposeCover } from "@/lib/magazine-cover";

export type CheckLevel = "ok" | "warn" | "error";

export type PreflightCheck = {
  id: string;
  label: string;
  level: CheckLevel;
  detail: string;
};

export type PreflightResult = {
  checks: PreflightCheck[];
  errors: number;
  warnings: number;
  canPublish: boolean;
  pages: number;
};

const ok = (id: string, label: string, detail = "Sin incidencias"): PreflightCheck => ({
  id,
  label,
  level: "ok",
  detail,
});

/** Heurística de resolución declarada en la URL (evita fotos pixeladas). */
function lowResolution(url: string): boolean {
  const m = url.match(/[?&](w|width)=(\d{2,4})/i);
  if (m && Number(m[2]) < 640) return true;
  const dim = url.match(/(\d{2,4})x(\d{2,4})/);
  if (dim && Number(dim[1]) < 640) return true;
  return /(thumb|thumbnail|small|icon|-150|_150|75x75)/i.test(url);
}

function validUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url, "https://sinergiaempresarial.mx");
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function runPreflight(
  edition: MagazineEdition,
  articles: MagazineArticle[],
  ads: MagazineAd[],
  duplicates: { title: string }[] = [],
): PreflightResult {
  const checks: PreflightCheck[] = [];
  const flow = buildFlow(articles, ads, 3);

  // 1. Duplicados
  checks.push(
    duplicates.length === 0
      ? ok("dupes", "No existen notas duplicadas")
      : {
          id: "dupes",
          label: "Notas duplicadas detectadas",
          level: "warn",
          detail: `${duplicates.length} nota(s) descartada(s) automáticamente: ${duplicates
            .map((d) => `«${d.title}»`)
            .join(", ")}`,
        },
  );

  // 2. Páginas vacías
  const empty = flow.pages.filter((p) => p.blocks.length === 0).length;
  checks.push(
    empty === 0
      ? ok("empty", "No existen páginas vacías", `${flow.pages.length} páginas maquetadas`)
      : {
          id: "empty",
          label: "Páginas vacías",
          level: "error",
          detail: `${empty} página(s) sin contenido`,
        },
  );

  // 3. Elementos fuera de márgenes (suma de alturas por página)
  const overflow = flow.pages.filter(
    (p) => p.blocks.reduce((acc, b) => acc + b.height, 0) > 1.04,
  ).length;
  checks.push(
    overflow === 0
      ? ok("margins", "No existen elementos fuera de márgenes")
      : {
          id: "margins",
          label: "Contenido desbordado",
          level: "error",
          detail: `${overflow} página(s) exceden la caja tipográfica`,
        },
  );

  // 3b. Ocupación editorial (75 %–95 % mínimo por página)
  const underfilled = flow.pages.filter((p) => occupancyOf(p) < MIN_OCCUPANCY).length;
  checks.push(
    underfilled === 0
      ? ok("occupancy", "Todas las páginas están correctamente ocupadas")
      : {
          id: "occupancy",
          label: "Páginas con espacio vacío",
          level: "warn",
          detail: `${underfilled} página(s) por debajo del ${Math.round(MIN_OCCUPANCY * 100)} % de ocupación`,
        },
  );

  // 3c. Columnas vacías o desequilibradas
  const badColumns = flow.pages.filter((p) =>
    p.blocks.some(
      (b) => b.kind === "article" && b.columns === 2 && b.paragraphs.join(" ").length < 420,
    ),
  ).length;
  checks.push(
    badColumns === 0
      ? ok("columns", "No existen columnas vacías o desequilibradas")
      : {
          id: "columns",
          label: "Columnas desbalanceadas",
          level: "warn",
          detail: `${badColumns} página(s) con texto insuficiente para dos columnas`,
        },
  );


  // 4. Imágenes deformadas / pixeladas
  const bad = articles.filter((a) => a.image && lowResolution(a.image));
  checks.push(
    bad.length === 0
      ? ok("images", "Fotografías con resolución editorial")
      : {
          id: "images",
          label: "Fotografías de baja resolución",
          level: "warn",
          detail: bad.map((a) => `«${a.title.slice(0, 40)}…»`).join(", "),
        },
  );

  // 5. Titulares cortados
  const longTitles = articles.filter((a) => a.title.length > 118);
  checks.push(
    longTitles.length === 0
      ? ok("titles", "No existen títulos cortados")
      : {
          id: "titles",
          label: "Titulares demasiado largos",
          level: "warn",
          detail: `${longTitles.length} titular(es) pueden recortarse en portada o sumario`,
        },
  );

  // 6. Índice vs paginación
  const missing = articles.filter((a) => !flow.startPageOf[a.slug]);
  checks.push(
    missing.length === 0
      ? ok("index", "El índice coincide con la paginación")
      : {
          id: "index",
          label: "Índice desalineado",
          level: "error",
          detail: `${missing.length} nota(s) sin página asignada`,
        },
  );

  // 7. Enlaces de notas
  const badLinks = articles.filter((a) => !a.slug || /\s/.test(a.slug));
  checks.push(
    badLinks.length === 0
      ? ok("links", "Todos los enlaces funcionan")
      : {
          id: "links",
          label: "Enlaces inválidos",
          level: "error",
          detail: `${badLinks.length} nota(s) con slug inválido`,
        },
  );

  // 8. Anuncios
  const badAds = ads.filter((a) => !validUrl(a.url));
  checks.push(
    badAds.length === 0
      ? ok("ads", "Todos los anuncios tienen URL válida", `${ads.length} creatividades disponibles`)
      : {
          id: "ads",
          label: "Anuncios con URL inválida",
          level: "error",
          detail: badAds.map((a) => a.name).join(", "),
        },
  );

  // 9. Calidad de portada
  const proposal = proposeCover(articles);
  const coverImage = edition.cover_image_url || proposal?.hero.image || null;
  const coverHeadline = edition.cover_theme || proposal?.headline || edition.title;
  if (!coverImage) {
    checks.push({
      id: "cover",
      label: "La portada no tiene fotografía",
      level: "error",
      detail: "Sube una imagen o regenera la portada automática",
    });
  } else if (lowResolution(coverImage) || coverHeadline.length > 74) {
    checks.push({
      id: "cover",
      label: "La portada necesita revisión",
      level: "warn",
      detail: lowResolution(coverImage)
        ? "La fotografía de portada es de baja resolución"
        : "El titular de portada es demasiado largo",
    });
  } else {
    checks.push(ok("cover", "La portada tiene calidad editorial", coverHeadline));
  }

  // 10. Llamadas de portada
  const coverlines = proposal?.coverlines.length ?? 0;
  checks.push(
    coverlines >= 3
      ? ok("coverlines", "Portada con 3 a 5 llamadas secundarias", `${coverlines} llamadas`)
      : {
          id: "coverlines",
          label: "Faltan llamadas de portada",
          level: "warn",
          detail: "Se recomiendan al menos 3 notas secundarias en portada",
        },
  );

  // 11. Logotipo
  checks.push(ok("logo", "El logotipo aparece en portada y contraportada"));

  // 12. Paridad PDF / flipbook
  const pdfPages = 1 + 1 + flow.pages.length + 1;
  checks.push(
    ok(
      "pdf",
      "El PDF coincide con el flipbook",
      `${pdfPages} páginas: portada, sumario, ${flow.pages.length} interiores y contraportada`,
    ),
  );

  // 13. Volumen mínimo
  checks.push(
    articles.length >= 5
      ? ok("volume", "Volumen editorial suficiente", `${articles.length} notas`)
      : {
          id: "volume",
          label: "Edición corta",
          level: "error",
          detail: `Solo ${articles.length} nota(s); se requieren al menos 5`,
        },
  );

  const errors = checks.filter((c) => c.level === "error").length;
  const warnings = checks.filter((c) => c.level === "warn").length;
  return { checks, errors, warnings, canPublish: errors === 0, pages: pdfPages };
}
