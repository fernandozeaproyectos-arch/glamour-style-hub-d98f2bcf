CREATE TABLE public.magazine_editions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_number integer NOT NULL,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  cover_theme text,
  cover_image_url text,
  cover_headline text,
  cover_article_slug text,
  range_start date NOT NULL,
  range_end date NOT NULL,
  publish_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  excluded_slugs text[] NOT NULL DEFAULT '{}',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.magazine_editions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.magazine_editions TO authenticated;
GRANT ALL ON public.magazine_editions TO service_role;

ALTER TABLE public.magazine_editions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published editions are public"
  ON public.magazine_editions FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "Admins can read all editions"
  ON public.magazine_editions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create editions"
  ON public.magazine_editions FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update editions"
  ON public.magazine_editions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete editions"
  ON public.magazine_editions FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.magazine_job_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL DEFAULT 'publish-edition',
  status text NOT NULL,
  message text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  edition_id uuid REFERENCES public.magazine_editions(id) ON DELETE SET NULL,
  edition_slug text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.magazine_job_runs TO authenticated;
GRANT ALL ON public.magazine_job_runs TO service_role;

ALTER TABLE public.magazine_job_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read job runs"
  ON public.magazine_job_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_magazine_editions_publish_date ON public.magazine_editions (publish_date DESC);
CREATE INDEX idx_magazine_job_runs_created_at ON public.magazine_job_runs (created_at DESC);

CREATE TRIGGER update_magazine_editions_updated_at
  BEFORE UPDATE ON public.magazine_editions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();