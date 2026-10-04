import assert from "node:assert/strict";
import { buildByMode, configuredSourceType, resolveOfficialTitle } from "../src/lib/editorial/sources/external.server";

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

assert.equal(configuredSourceType("Quién"), "external");
const quienDetector = buildByMode(
  { name: "Quién", type: configuredSourceType("Quién") },
  "Tema de espectáculos detectado",
  "https://example.com/tema",
  recognizedParagraphs,
  recognizedParagraphs.join(" "),
);
assert.equal(quienDetector.mode, "review");
assert.equal(quienDetector.reviewReason, "Pendiente de fuente oficial o autorización");
assert.ok(!quienDetector.html.includes(recognizedParagraphs[0]));

const recognizedParagraphs = [
  "La organización confirmó el programa completo y explicó los principales detalles del encuentro para el público mexicano.",
  "La presentación contará con artistas invitados y actividades familiares desde las primeras horas de la tarde.",
  "Los accesos estarán disponibles mediante los canales oficiales anunciados por el recinto y la promotora responsable.",
  "El calendario contempla una apertura escalonada para facilitar el ingreso de los asistentes y evitar concentraciones.",
  "La producción recomendó revisar los horarios publicados antes de trasladarse y conservar el comprobante de compra.",
  "También se informó que cualquier cambio será comunicado exclusivamente mediante las cuentas oficiales del evento.",
];
const recognized = buildByMode(
  { name: "Medio Reconocido", type: "recognized" },
  "Presentación confirmada para el público mexicano",
  "https://example.com/cobertura",
  recognizedParagraphs,
  recognizedParagraphs.join(" "),
);
assert.equal(recognized.mode, "official_brief");
assert.ok(recognized.html.length > 400);
assert.ok(recognized.html.includes("Fuente: Medio Reconocido"));

const insufficient = buildByMode(
  { name: "Medio Reconocido", type: "recognized" },
  "Información breve",
  "https://example.com/breve",
  ["Solo existe una descripción breve que no permite construir una cobertura útil y completa."],
  "Solo existe una descripción breve que no permite construir una cobertura útil y completa.",
);
assert.equal(insufficient.mode, "review");
assert.ok(["texto-insuficiente", "información-insuficiente"].includes(insufficient.reviewReason ?? ""));