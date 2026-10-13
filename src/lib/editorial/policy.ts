import type { DraftArticle } from "./types";
import { isEditorialCover } from "./cover-data";
import { validPhotoEvidence } from "./photo-policy";

export function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

export function publicHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      host.includes(".") &&
      !/^[\d.]+$/.test(host) &&
      !host.includes(":") &&
      !/(^|\.)(localhost|local|internal|test|invalid)$/.test(host)
    );
  } catch {
    return false;
  }
}

export function sameSourceOrigin(url: string, feed: string): boolean {
  return (
    publicHttpsUrl(url) && publicHttpsUrl(feed) && new URL(url).origin === new URL(feed).origin
  );
}

/** Un medio reconocido sigue siendo secundario; rumores y acusaciones requieren revisión. */
export function sensitiveTopic(text: string): boolean {
  return /\b(rumor(?:es)?|supuestamente|presuntamente|filtraci[oó]n|habr[ií]a|estar[ií]a|acus[aó]|acusaci[oó]n|abuso|denuncia|divorcio|enfermedad|hospitalizad[oa]|falleci[oó]|muerte|embarazo)\b|sin confirmar|al parecer/i.test(
    text,
  );
}

export function publicationReviewReason(draft: DraftArticle): string | undefined {
  if (draft.reviewReason) return draft.reviewReason;
  if (draft.publicationMode === "review" || draft.publicationMode === "excerpt")
    return "contenido-no-publicable";
  if (draft.sourceType !== "official" && draft.sourceType !== "authorized")
    return "pendiente-verificación-editorial";
  if (!draft.evidence || !sameSourceOrigin(draft.evidence.url, draft.sourceUrl))
    return "evidencia-ausente";
  if (!Number.isFinite(Date.parse(draft.evidence.checkedAt))) return "verificación-sin-fecha";
  if (draft.evidence.kind === "licensed_full_text" && !draft.evidence.permission?.trim())
    return "permiso-de-texto-ausente";
  if (draft.evidence.kind === "structured_event" && draft.sourceType !== "official")
    return "evento-sin-fuente-primaria";
  if (!draft.imagePermission?.trim()) return "permiso-de-imagen-ausente";
  if (
    draft.evidence.kind === "structured_event" &&
    (isEditorialCover(draft.coverImageUrl) ||
      !validPhotoEvidence(draft.photo, draft.photoSubject, draft.coverImageUrl))
  )
    return "fotografía-real-del-protagonista-pendiente";
  if (!publicHttpsUrl(draft.coverImageUrl) || draft.coverImageAlt.trim().length < 4)
    return "imagen-autorizada-pendiente";
  if (sensitiveTopic(`${draft.title} ${draft.contentHtml}`))
    return "tema-sensible-requiere-revisión";
  const plain = draft.contentHtml
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length < 400 || (draft.contentHtml.match(/<p[\s>]/g) ?? []).length < 2)
    return "contenido-incompleto";
  return undefined;
}
