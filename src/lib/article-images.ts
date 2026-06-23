import londonFWAsset from "@/assets/editorial/london-fashion-week.jpg.asset.json";
import mexicanaUniversalAsset from "@/assets/editorial/mexicana-universal.jpg.asset.json";
import milanFWAsset from "@/assets/editorial/milan-fashion-week.jpg.asset.json";
import missEarthAsset from "@/assets/editorial/miss-earth.jpg.asset.json";
import missGrandAsset from "@/assets/editorial/miss-grand.jpg.asset.json";
import missInternationalAsset from "@/assets/editorial/miss-international.jpg.asset.json";
import missMundoAsset from "@/assets/editorial/miss-mundo.jpg.asset.json";
import missSupranationalAsset from "@/assets/editorial/miss-supranational.jpg.asset.json";
import missUniversoAsset from "@/assets/editorial/miss-universo.jpg.asset.json";
import nycFWAsset from "@/assets/editorial/nyc-fashion-week.jpg.asset.json";
import parisFWAsset from "@/assets/editorial/paris-fashion-week.jpg.asset.json";
import saoPauloFWAsset from "@/assets/editorial/sao-paulo-fashion-week.jpg.asset.json";

interface AssetPointer {
  url: string;
}

export interface ArticleImageLike {
  title: string;
  category_slug?: string | null;
  tags?: string[] | null;
  cover_image_url?: string | null;
}

export const EDITORIAL_COVER_IMAGES = {
  londonFW: (londonFWAsset as AssetPointer).url,
  mexicanaUniversal: (mexicanaUniversalAsset as AssetPointer).url,
  milanFW: (milanFWAsset as AssetPointer).url,
  missEarth: (missEarthAsset as AssetPointer).url,
  missGrand: (missGrandAsset as AssetPointer).url,
  missInternational: (missInternationalAsset as AssetPointer).url,
  missMundo: (missMundoAsset as AssetPointer).url,
  missSupranational: (missSupranationalAsset as AssetPointer).url,
  missUniverso: (missUniversoAsset as AssetPointer).url,
  nycFW: (nycFWAsset as AssetPointer).url,
  parisFW: (parisFWAsset as AssetPointer).url,
  saoPauloFW: (saoPauloFWAsset as AssetPointer).url,
};

const STOCK_RE = /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold|placeholder|dummyimage|lorempixel|via\.placeholder)/i;
const JUNK_RE = /(logo|sprite|favicon|avatar|default[-_]?(image|cover|thumb)|blank|transparent\.gif|1x1)/i;

function searchable(article: Pick<ArticleImageLike, "title" | "category_slug" | "tags">): string {
  return [article.title, article.category_slug, ...(article.tags ?? [])]
    .join(" ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function isArticleCoverUrlAllowed(url: string | null | undefined): boolean {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return false;
  if (STOCK_RE.test(trimmed) || JUNK_RE.test(trimmed)) return false;

  // Permitidos:
  //  - assets permanentes propios (/__l5e/...)
  //  - bucket público de portadas (article-covers)
  //  - cualquier imagen remota https (la portada real de la nota en su medio)
  if (trimmed.startsWith("/__l5e/")) return true;
  if (/\/storage\/v1\/object\/public\/article-covers\//.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed) && /\.(jpe?g|png|webp|avif|gif)(\?|$)/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true; // muchos CDNs sirven imágenes sin extensión
  return false;
}

export function getOfficialCoverForArticle(article: Pick<ArticleImageLike, "title" | "category_slug" | "tags">): string {
  const text = searchable(article);

  if (text.includes("sao paulo") || text.includes("são paulo")) return EDITORIAL_COVER_IMAGES.saoPauloFW;
  if (text.includes("london") || text.includes("londres")) return EDITORIAL_COVER_IMAGES.londonFW;
  if (text.includes("milan") || text.includes("milan")) return EDITORIAL_COVER_IMAGES.milanFW;
  if (text.includes("new york") || text.includes("nueva york") || text.includes("nyfw")) return EDITORIAL_COVER_IMAGES.nycFW;
  if (text.includes("paris") || text.includes("fashion week") || text.includes("moda")) return EDITORIAL_COVER_IMAGES.parisFW;

  if (text.includes("mexicana universal") || text.includes("miss mexico")) return EDITORIAL_COVER_IMAGES.mexicanaUniversal;
  if (text.includes("miss mundo") || text.includes("miss world")) return EDITORIAL_COVER_IMAGES.missMundo;
  if (text.includes("miss international")) return EDITORIAL_COVER_IMAGES.missInternational;
  if (text.includes("miss grand")) return EDITORIAL_COVER_IMAGES.missGrand;
  if (text.includes("supranational") || text.includes("supranacional")) return EDITORIAL_COVER_IMAGES.missSupranational;
  if (text.includes("miss earth") || text.includes("miss tierra")) return EDITORIAL_COVER_IMAGES.missEarth;
  if (text.includes("miss universo") || text.includes("miss universe") || text.includes("certamen") || text.includes("reina")) return EDITORIAL_COVER_IMAGES.missUniverso;

  if (article.category_slug === "certamenes") return EDITORIAL_COVER_IMAGES.missUniverso;
  if (article.category_slug === "moda") return EDITORIAL_COVER_IMAGES.parisFW;
  if (article.category_slug === "belleza") return EDITORIAL_COVER_IMAGES.missUniverso;
  if (article.category_slug === "celebridades") return EDITORIAL_COVER_IMAGES.mexicanaUniversal;
  return EDITORIAL_COVER_IMAGES.parisFW;
}

export function getRenderableArticleImage(article: ArticleImageLike): string {
  return isArticleCoverUrlAllowed(article.cover_image_url)
    ? article.cover_image_url!.trim()
    : getOfficialCoverForArticle(article);
}

export function recoverArticleImage(img: HTMLImageElement, article: ArticleImageLike) {
  const fallback = getOfficialCoverForArticle(article);
  const current = img.getAttribute("src") ?? "";

  if (current === fallback) {
    img.style.visibility = "hidden";
    return;
  }

  img.src = fallback;
  img.alt = article.title;
}