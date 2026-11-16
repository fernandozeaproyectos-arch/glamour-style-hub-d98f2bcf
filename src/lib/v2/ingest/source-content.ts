import { parseHTML } from 'linkedom';

/** High-specificity interface markers, not generic words such as «cuenta» or «correo». */
const INTERFACE_TEXT = /\{\s*(?:nombre|email|correo)\s*\}|has creado tu cuenta|(?:conoce y )?personaliza tu perfil|verifica(?:r)? tu (?:email|correo)|verificar correo|mensaje de verificaci[oó]n a tu correo|correo electr[oó]nico de verificaci[oó]n|(?:enlace de confirmaci[oó]n para|para mantener) activa(?:r)? tu cuenta|carpeta de correo no deseado|chat noti\s*ia|te recomiendo estos art[ií]culos|ingrese o reg[ií]strese|zona de usuario|fuente preferida de informaci[oó]n|puedes elegir los boletines|periodista de alcance digital/i;

export function hasInterfaceText(text: string): boolean {
  return INTERFACE_TEXT.test(text);
}

const NON_ARTICLE = [
  'script', 'style', 'noscript', 'template', 'nav', 'footer', 'header', 'form',
  'dialog', 'aside', '[role="dialog"]', '[role="navigation"]', '[hidden]',
  '[aria-hidden="true"]', '[inert]',
  '[class*="newsletter"]', '[class*="paywall"]', '[class*="subscribe"]',
  '[class*="subscription"]', '[class*="related-articles"]', '[class*="relatedArticles"]',
  '[class*="login"]', '[id*="login"]', '[class*="register"]', '[class*="modal"]',
].join(',');

function cleanDocument(html: string) {
  const { document } = parseHTML(html);
  for (const node of document.querySelectorAll(NON_ARTICLE)) node.remove();
  return document;
}

function normalize(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

/** Remove a whole contaminated paragraph BEFORE splitting it into sentences. */
export function cleanSourceMaterial(raw: string): string {
  const paragraphs = /<\/?[a-z][\s\S]*>/i.test(raw)
    ? (() => {
      const doc = cleanDocument(raw);
      const nodes = [...doc.querySelectorAll('p')];
      return nodes.length ? nodes.map(n => n.textContent ?? '') : [[...doc.childNodes].map(n => n.textContent ?? '').join(' ')];
    })()
    : raw.split(/\n+/);
  return paragraphs.map(normalize).filter(text => text && !hasInterfaceText(text)).join('\n\n');
}

/** Prefer actual article containers over page-wide widgets. No script execution. */
export function extractArticleParagraphs(html: string, isBoilerplate: (text: string) => boolean = () => false): string[] {
  const doc = cleanDocument(html);
  const read = (root: ParentNode) => [...root.querySelectorAll('p')]
    .map(n => normalize(n.textContent ?? ''))
    .filter(text => text.length >= 45 && text.length <= 1400 && !hasInterfaceText(text) && !isBoilerplate(text));

  // Specific article-body selectors precede generic article/main containers.
  for (const selector of [
    '[itemprop="articleBody"]', '.article-body, .article_body, .article-content, .story-body, .articulo-contenido, .contenido-articulo, .cuerpo-texto',
    'article', 'main, [role="main"]',
  ]) {
    const roots = [...doc.querySelectorAll(selector)];
    if (!roots.length) continue;
    const candidates = roots.map(root => read(root)).sort((a, b) => b.join(' ').length - a.join(' ').length);
    // An empty identified body must not fall back to unrelated page paragraphs.
    return [...new Set(candidates[0] ?? [])].slice(0, 16);
  }
  return [...new Set(read(doc))].slice(0, 16);
}
