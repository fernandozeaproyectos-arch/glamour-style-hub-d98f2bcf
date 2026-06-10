export const TALENT_CATEGORIES = [
  { value: "reina_belleza", label: "Reina de Belleza" },
  { value: "modelo", label: "Modelo" },
  { value: "conductora", label: "Conductora" },
  { value: "edecan", label: "Edecán" },
  { value: "influencer", label: "Influencer" },
  { value: "creadora_contenido", label: "Creadora de Contenido" },
  { value: "actriz", label: "Actriz" },
  { value: "presentadora", label: "Presentadora" },
  { value: "empresaria", label: "Empresaria con Imagen Pública" },
  { value: "otra", label: "Otra" },
] as const;

export const TALENT_AVAILABILITY = [
  "Eventos corporativos",
  "Pasarelas",
  "Activaciones de marca",
  "Comerciales",
  "Fotografía publicitaria",
  "Producción de contenido",
  "Entrevistas",
  "Conducción de eventos",
  "Viajes promocionales",
  "Embajadora de marca",
  "Otros",
] as const;

export const TALENT_STATUSES = [
  { value: "nuevo", label: "Nuevo" },
  { value: "en_revision", label: "En revisión" },
  { value: "aprobado", label: "Aprobado" },
  { value: "vinculado", label: "Vinculado" },
  { value: "no_seleccionado", label: "No seleccionado" },
] as const;

export type TalentCategory = (typeof TALENT_CATEGORIES)[number]["value"];
export type TalentStatus = (typeof TALENT_STATUSES)[number]["value"];
