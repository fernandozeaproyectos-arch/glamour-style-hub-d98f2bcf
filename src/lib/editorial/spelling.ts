/**
 * Filtro ortográfico determinista (sin IA): reglas fijas para el español.
 * Ampliable agregando entradas a WORDS.
 */
const WORDS: Record<string, string> = {
  tambien: "también", despues: "después", ademas: "además", asi: "así",
  aqui: "aquí", alli: "allí", ahi: "ahí", aun: "aún", jamas: "jamás",
  mexico: "México", peru: "Perú", panama: "Panamá", canada: "Canadá",
  japon: "Japón", espana: "España", "españa": "España", ano: "año", anos: "años",
  edicion: "edición", coronacion: "coronación", participacion: "participación",
  presentacion: "presentación", celebracion: "celebración", television: "televisión",
  musica: "música", pelicula: "película", peliculas: "películas", proximo: "próximo",
  proxima: "próxima", ultimo: "último", ultima: "última", segun: "según",
  dia: "día", dias: "días", tecnica: "técnica", publico: "público", unico: "único",
  unica: "única", exito: "éxito", corazon: "corazón", cancion: "canción",
  numero: "número", rapido: "rápido", facil: "fácil", dificil: "difícil",
  mama: "mamá", papa: "papá", pais: "país", paises: "países", region: "región",
  informacion: "información", tradicion: "tradición", organizacion: "organización",
  cronica: "crónica", fotografia: "fotografía", energia: "energía", tambíen: "también",
};

function matchCase(src: string, fix: string): string {
  if (src === src.toUpperCase() && src.length > 1) return fix.toUpperCase();
  if (src[0] === src[0]!.toUpperCase()) return fix[0]!.toUpperCase() + fix.slice(1);
  return fix;
}

export function fixSpelling(text: string): string {
  if (!text) return text;
  let t = text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/g, "$1 ")
    .replace(/\.{4,}/g, "...");
  t = t.replace(/[A-Za-zÁÉÍÓÚÑáéíóúñ]+/g, (w) => {
    const fix = WORDS[w.toLowerCase()];
    return fix ? matchCase(w, fix) : w;
  });
  // Signos de apertura faltantes.
  t = t.replace(/(^|[.!?]\s+)([^.!?¿¡]{2,}?)\?/g, (m, pre, body) =>
    body.includes("¿") ? m : `${pre}¿${body}?`,
  );
  t = t.replace(/(^|[.!?]\s+)([^.!?¿¡]{2,}?)!/g, (m, pre, body) =>
    body.includes("¡") ? m : `${pre}¡${body}!`,
  );
  // Mayúscula al inicio de cada oración.
  t = t.replace(/(^|[.!?]\s+)([¿¡"«]?)([a-záéíóúñ])/g, (_m, pre, q, c) => `${pre}${q}${c.toUpperCase()}`);
  return t.trim();
}
