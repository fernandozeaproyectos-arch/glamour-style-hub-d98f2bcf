import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { absoluteRouteUrl } from "@/lib/seo";

export const Route = createFileRoute("/estandares-editoriales")({
  head: () => ({
    meta: [
      { title: "Estándares Editoriales · Glamour & Estilo" },
      { name: "description", content: "Principios editoriales, política de correcciones, uso de fuentes, verificación de hechos y transparencia de Glamour & Estilo." },
      { property: "og:title", content: "Estándares Editoriales · Glamour & Estilo" },
      { property: "og:description", content: "Principios editoriales, verificación de hechos y política de correcciones." },
      { property: "og:url", content: absoluteRouteUrl("/estandares-editoriales") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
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
            En <strong>Glamour & Estilo</strong> creemos que la moda, la belleza y
            la cultura de las celebridades merecen la misma rigurosidad periodística
            que cualquier otra sección informativa. Estos son los principios que
            guían nuestro trabajo diario.
          </p>

          <h2>Verificación de hechos</h2>
          <p>
            Toda información factual (nombres, fechas, resultados de certámenes,
            atribuciones de diseño, campañas publicitarias) se contrasta con al
            menos una fuente primaria: comunicados oficiales, cuentas verificadas
            de las protagonistas, casas de moda o cadenas informativas de
            referencia. Cuando un dato no se ha podido verificar, lo indicamos
            expresamente en el texto.
          </p>

          <h2>Uso de fuentes</h2>
          <p>
            Citamos y enlazamos siempre a la fuente original. Cuando publicamos
            piezas basadas en información de otros medios, incluimos el nombre del
            medio y un enlace directo a la nota original.
          </p>

          <h2>Cero uso de IA en redacción</h2>
          <p>
            El contenido editorial de Glamour & Estilo es redactado por personas.
            No utilizamos modelos generativos de texto para escribir artículos,
            perfiles ni columnas de opinión. La IA se usa exclusivamente para
            tareas técnicas internas (clasificación, deduplicación) que no
            producen contenido publicado.
          </p>

          <h2>Imágenes</h2>
          <p>
            Publicamos únicamente imágenes cuya fuente hemos podido verificar.
            Cada portada indica su procedencia y no utilizamos imágenes generadas
            por IA en piezas editoriales.
          </p>

          <h2>Política de correcciones</h2>
          <p>
            Si detectas un error, escríbenos a{" "}
            <a href="mailto:contacto@glamouryestilo.com">contacto@glamouryestilo.com</a>.
            Corregimos en menos de 24 horas y marcamos la nota con la fecha de
            actualización.
          </p>

          <h2>Independencia editorial</h2>
          <p>
            El contenido publicitario y las notas patrocinadas se identifican
            claramente. Ninguna marca influye en la línea editorial ni en la
            selección de historias.
          </p>

          <h2>Diversidad</h2>
          <p>
            Priorizamos la cobertura de talento latinoamericano (el 90% de
            nuestras notas) y trabajamos activamente para dar visibilidad a
            perfiles diversos en origen, cuerpo, edad y expresión.
          </p>

          <h2>Propiedad y financiación</h2>
          <p>
            Glamour & Estilo es un medio independiente. Nos financiamos mediante
            publicidad, contenidos patrocinados debidamente identificados y
            servicios editoriales para marcas.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
