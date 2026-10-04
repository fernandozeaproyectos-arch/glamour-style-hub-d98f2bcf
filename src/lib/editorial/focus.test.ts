import { describe, expect, it } from "vitest";
import { editorialPriority, enforceFocusQuota, isFocusDraft } from "./focus";
import type { DraftArticle } from "./types";

function draft(title: string, categorySlug = "celebridades"): DraftArticle {
  return {
    type: "external", title, excerpt: title, contentHtml: `<p>${title}</p>`,
    categorySlug, tags: [], coverImageUrl: "https://example.com/image.jpg",
    coverImageAlt: title, fingerprintInput: title, sourceName: "Fuente", sourceUrl: "https://example.com",
  };
}

describe("prioridad editorial", () => {
  it("prioriza México antes que otros mercados", () => {
    expect(editorialPriority(draft("Concierto en el Auditorio Nacional de México"))).toBe(0);
    expect(editorialPriority(draft("Celebridad internacional"))).toBe(2);
  });

  it("incluye certámenes y realities en el foco", () => {
    expect(isFocusDraft(draft("Miss Universo anuncia su final"))).toBe(true);
    expect(isFocusDraft(draft("La Casa de los Famosos confirma participantes"))).toBe(true);
  });

  it("reserva 7 de 10 espacios para el foco y 3 para otras historias", () => {
    const focus = Array.from({ length: 10 }, (_, i) => draft(`Miss Universo candidata ${i}`, "certamenes"));
    const other = Array.from({ length: 10 }, (_, i) => draft(`Celebridad ${i}`));
    const selected = enforceFocusQuota([...focus, ...other], 10);
    expect(selected.filter(isFocusDraft)).toHaveLength(7);
    expect(selected.filter((item) => !isFocusDraft(item))).toHaveLength(3);
  });
});