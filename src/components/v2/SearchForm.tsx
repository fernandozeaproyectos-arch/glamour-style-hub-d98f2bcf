import { useId } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { normalizeSearch } from "@/lib/v2/search";

export default function SearchForm({
  defaultQuery = "",
  onSearch,
}: {
  defaultQuery?: string;
  onSearch?: () => void;
}) {
  const id = useId();
  const navigate = useNavigate();
  return (
    <form
      role="search"
      aria-label="Buscar noticias y eventos"
      action="/buscar"
      method="get"
      className="flex w-full items-center gap-2 rounded-full border border-line-gold bg-white/[0.03] pl-4 pr-1.5 focus-within:border-gold transition-colors"
      onSubmit={(event) => {
        event.preventDefault();
        const input = new FormData(event.currentTarget).get("q");
        const search = normalizeSearch({ q: input });
        if (search.q.length < 2) return;
        onSearch?.();
        void navigate({ to: "/buscar", search });
      }}
    >
      <Search size={17} className="shrink-0 text-gold" aria-hidden="true" />
      <label htmlFor={id} className="sr-only">
        Buscar noticias, artistas, ciudades o recintos
      </label>
      <input
        key={defaultQuery}
        id={id}
        type="search"
        name="q"
        defaultValue={defaultQuery}
        placeholder="Noticias, artistas, ciudades…"
        required
        minLength={2}
        maxLength={100}
        enterKeyHint="search"
        className="min-w-0 flex-1 bg-transparent py-3 text-sm text-cream placeholder:text-muted outline-none"
      />
      <button
        type="submit"
        className="min-h-10 shrink-0 rounded-full bg-gold px-4 text-xs font-bold text-ink hover:bg-gold-hi focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        Buscar
      </button>
    </form>
  );
}
