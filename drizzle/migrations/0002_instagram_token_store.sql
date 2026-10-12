CREATE TABLE public.instagram_token (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  access_token text NOT NULL,
  refreshed_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
GRANT ALL ON public.instagram_token TO service_role;
ALTER TABLE public.instagram_token ENABLE ROW LEVEL SECURITY;