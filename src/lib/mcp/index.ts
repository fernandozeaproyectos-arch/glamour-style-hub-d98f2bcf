import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getBrandGuidelines from "./tools/get-brand-guidelines";
import listRecentArticles from "./tools/list-recent-articles";
import agendaDirectory from "./tools/agenda-directory";
import saveAgendaCatalog from "./tools/save-agenda-catalog";
import listAgenda from "./tools/list-agenda";
import saveAgendaEvent from "./tools/save-agenda-event";
import getArticle from "./tools/get-article";
import publishArticle from "./tools/publish-article";
import updateArticle from "./tools/update-article";
import publishToInstagram from "./tools/publish-to-instagram";

// El issuer debe ser el host directo de Supabase (no el proxy .lovable.cloud).
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "glamour-estilo",
  title: "Glamour & Estilo",
  version: "0.3.0",
  instructions:
    "Herramientas editoriales de Glamour & Estilo, medio digital de moda, belleza, certámenes y entretenimiento LATAM. Llama primero a get_brand_guidelines para conocer el tono, la estructura y las reglas de imágenes; usa list_recent_articles para evitar duplicados; get_agenda_directory y upsert_agenda_catalog gestionan recintos y fuentes verificadas; list_agenda y upsert_agenda_event gestionan fichas y funciones, independientes de noticias; publish_article y update_article gestionan el contenido del sitio; publish_to_instagram publica en @glamouryestilo.official.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    getBrandGuidelines,
    listRecentArticles,
    getArticle,
    listAgenda,
    agendaDirectory,
    saveAgendaCatalog,
    saveAgendaEvent,
    publishArticle,
    updateArticle,
    publishToInstagram,
  ],
});
