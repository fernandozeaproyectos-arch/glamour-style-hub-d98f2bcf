import assert from "node:assert/strict";
import { buildByMode, resolveOfficialTitle } from "../src/lib/editorial/sources/external.server";

const paragraphs = [
  "Primer párrafo completo del comunicado oficial con información verificable para el público.",
  "Segundo párrafo completo con la fecha, el recinto y otros detalles confirmados por la organización.",
  "Tercer párrafo completo que no debe desaparecer al publicar el comunicado en el sitio.",
  "Cuarto párrafo completo que comprueba que la salida no se limita a tres frases ni 250 caracteres.",
];

const result = buildByMode(
  { name: "Organización Oficial", type: "official" },
  "Comunicado oficial",
  "https://example.com/comunicado",
  paragraphs,
  paragraphs.join(" "),
);

for (const paragraph of paragraphs) assert.ok(result.html.includes(paragraph));
assert.ok(result.html.includes("Fuente oficial: Organización Oficial"));
assert.ok(result.html.includes("https://example.com/comunicado"));
assert.ok(!result.html.includes("Redacción Glamour & Estilo"));
assert.ok(result.html.length > 250);
assert.equal(
  resolveOfficialTitle("Public Statement", paragraphs),
  "Primer párrafo completo del comunicado oficial con información verificable para el público",
);
assert.equal(
  resolveOfficialTitle("Título informativo del comunicado", paragraphs),
  "Título informativo del comunicado",
);