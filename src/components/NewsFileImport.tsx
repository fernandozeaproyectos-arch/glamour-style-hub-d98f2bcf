import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "./ui/button";
import { parseNewsImport, MAX_IMPORT_BYTES, type NewsImport } from "@/lib/news-import";
import { importNewsDrafts } from "@/lib/news-import.functions";

export function NewsFileImport({ onImported }: { onImported: () => void }) {
  const send = useServerFn(importNewsDrafts);
  const [json, setJson] = useState("");
  const [batch, setBatch] = useState<NewsImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Awaited<ReturnType<typeof send>>["results"]>([]);
  return (
    <section className="max-w-6xl mx-auto px-4 pt-6 space-y-3" aria-label="Importar noticias">
      <h2 className="text-xl">Importar archivo de noticias</h2>
      <p className="text-sm">
        Carga un JSON para revisar sus noticias y guardarlas como borradores privados.
      </p>
      <input
        aria-label="Archivo JSON de noticias"
        type="file"
        accept=".json,application/json"
        disabled={busy}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          setBatch(null);
          setJson("");
          setResults([]);
          setError("");
          if (!file) return;
          try {
            if (file.size > MAX_IMPORT_BYTES) throw new Error("El archivo supera 2 MB");
            const text = await file.text();
            const parsed = parseNewsImport(text);
            setJson(text);
            setBatch(parsed);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Archivo inválido");
          }
        }}
      />
      {batch && (
        <>
          <ul className="text-sm">
            {batch.articles.map((a) => (
              <li key={a.story_key}>
                {a.title} · {a.category_slug}
              </li>
            ))}
          </ul>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const response = await send({ data: { json } });
                setResults(response.results);
                onImported();
              } catch (err) {
                setError(err instanceof Error ? err.message : "No se completó la importación");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Importando…" : `Importar ${batch.articles.length} borradores`}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <ul aria-live="polite" className="text-sm">
        {results.map((r, i) => (
          <li key={i}>
            {r.title}:{" "}
            {r.status === "created"
              ? "Borrador creado"
              : r.status === "duplicate"
                ? "Ya existe; sin cambios"
                : `Error: ${r.error}`}
            {r.id ? ` · ${r.id}` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
