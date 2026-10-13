import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { absoluteRouteUrl } from "@/lib/seo";

export const Route = createFileRoute("/estandares-editoriales")({
  head: () => ({
    meta: [
      { title: "Estándares Editoriales · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Principios editoriales, política de correcciones, uso de fuentes, verificación de hechos y transparencia de Glamour & Estilo.",
      },
      { property: "og:title", content: "Estándares Editoriales · Glamour & Estilo" },
      {
        property: "og:description",
        content: "Principios editoriales, verificación de hechos y política de correcciones.",
      },
      { property: "og:url", content: absoluteRouteUrl("/estandares-editoriales") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
      {
        property: "og:image:secure_url",
        content: "https://glamouryestilo.com/api/public/og/home.jpg",
      },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
    ],
    links: [{ rel: "canonical", href: absoluteRouteUrl("/estandares-editoriales") }],
  }),
  component: StandardsPage,
});

function StandardsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-20">
        <span className="eyebrow">Transparencia</span>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl text-gold">Estándares Editoriales</h1>
        <div className="divider-gold w-32 my-8" />
        <div className="article-prose">
          <p>
            En <strong>Glamour & Estilo</strong> creemos que la moda, la belleza y la cultura de las
            celebridades merecen la misma rigurosidad periodística que cualquier otra sección
            informativa. Estos son los principios que guían nuestro trabajo diario.
          </p>

          <h2>Verificación de hechos</h2>
          <p>
            Toda información factual (nombres, fechas, resultados de certámenes, atribuciones de
            diseño, campañas publicitarias) se contrasta con al menos una fuente primaria:
            comunicados oficiales, cuentas verificadas de las protagonistas, casas de moda o cadenas
            informativas de referencia. Los temas que no reúnen evidencia suficiente quedan
            pendientes de revisión y no se publican automáticamente.
          </p>

          <h2>Uso de fuentes</h2>
          <p>
            Citamos y enlazamos siempre a la fuente original. Cuando publicamos piezas basadas en
            información de otros medios, incluimos el nombre del medio y un enlace directo a la nota
            original.
          </p>

          <h2>Automatización y responsabilidad editorial</h2>
          <p>
            Utilizamos reglas automáticas para detectar temas, recopilar datos oficiales y preparar
            borradores. La recopilación no utiliza modelos generativos ni publica las notas por sí
            sola: los borradores requieren redacción y revisión editorial antes de aparecer en el
            portal. Podemos usar herramientas de IA como apoyo a la redacción, con verificación de
            hechos y responsabilidad de Glamour &amp; Estilo. No presentamos estos materiales como
            entrevistas ni coberturas presenciales si no contamos con ese trabajo propio.
          </p>
          <p>
            Los resúmenes de otros medios sirven para detectar temas. Los rumores, las acusaciones y
            la información incompleta requieren revisión antes de publicarse. El material de
            terceros solo se distribuye con permiso y atribución.
          </p>
          <h2>Imágenes</h2>
          <p>
            Usamos fotografías relacionadas con el protagonista o el hecho de la nota, con permiso
            documentado o licencia abierta y atribución al autor. Las fotografías de archivo se
            identifican como tales y no se presentan como imágenes de un evento distinto o de una
            presentación futura. Que una fotografía aparezca en un sitio oficial no implica que sea
            libre de derechos. No utilizamos imágenes generadas por IA en piezas editoriales.
          </p>
          <h2>Política de correcciones</h2>
          <p>
            Para solicitar una corrección, escribe a{" "}
            <a href="mailto:contacto@glamouryestilo.com">contacto@glamouryestilo.com</a> e incluye
            el enlace de la nota y el dato que requiere revisión. La redacción evaluará la solicitud
            y documentará las correcciones relevantes.
          </p>

          <h2>Independencia editorial</h2>
          <p>
            El contenido publicitario y las notas patrocinadas se identifican claramente. Ninguna
            marca influye en la línea editorial ni en la selección de historias.
          </p>

          <h2>Diversidad</h2>
          <p>
            Priorizamos México, seguido de Latinoamérica y Estados Unidos, y trabajamos activamente
            para dar visibilidad a perfiles diversos en origen, cuerpo, edad y expresión.
          </p>

          <h2>Propiedad y financiación</h2>
          <p>
            Glamour & Estilo es un medio independiente. Nos financiamos mediante publicidad,
            contenidos patrocinados debidamente identificados y servicios editoriales para marcas.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
