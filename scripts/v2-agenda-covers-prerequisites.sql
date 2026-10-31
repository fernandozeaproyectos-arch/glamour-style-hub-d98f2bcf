-- Recupera las tablas auxiliares si la instalación de portadas quedó incompleta.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ge_agenda_cover_registry (
  asset_key text PRIMARY KEY,
  event_key text NOT NULL UNIQUE,
  event_id uuid UNIQUE REFERENCES public.ge_events(id) ON DELETE CASCADE,
  reserved_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ge_agenda_cover_reviews (
  event_id uuid PRIMARY KEY REFERENCES public.ge_events(id) ON DELETE CASCADE,
  reason text NOT NULL,
  retry_after timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ge_agenda_cover_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_agenda_cover_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_agenda_cover_registry, public.ge_agenda_cover_reviews FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ge_agenda_cover_registry, public.ge_agenda_cover_reviews TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT to_regclass('public.ge_agenda_cover_registry') AS tabla_reservas,
       to_regclass('public.ge_agenda_cover_reviews') AS tabla_revision;
