CREATE TABLE public.instagram_posts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id UUID REFERENCES public.articles(id) ON DELETE SET NULL,
  article_slug TEXT,
  source_title TEXT NOT NULL,
  image_url TEXT NOT NULL,
  art_direction JSONB NOT NULL DEFAULT '{}'::jsonb,
  design JSONB NOT NULL DEFAULT '{}'::jsonb,
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'generado',
  scheduled_date DATE,
  slot TEXT,
  scheduled_at TIMESTAMPTZ,
  rendered_image_url TEXT,
  instagram_media_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT instagram_posts_status_check CHECK (status IN ('generado','revision','aprobado','programado','publicado','fallido')),
  CONSTRAINT instagram_posts_slot_check CHECK (slot IS NULL OR slot IN ('07:00','12:00','16:00','20:00'))
);

CREATE UNIQUE INDEX instagram_posts_slot_unique
  ON public.instagram_posts (scheduled_date, slot)
  WHERE scheduled_date IS NOT NULL AND slot IS NOT NULL AND status <> 'fallido';

CREATE INDEX instagram_posts_status_idx ON public.instagram_posts (status, scheduled_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.instagram_posts TO authenticated;
GRANT ALL ON public.instagram_posts TO service_role;
ALTER TABLE public.instagram_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage instagram posts" ON public.instagram_posts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.instagram_settings (
  id BOOLEAN NOT NULL PRIMARY KEY DEFAULT true,
  auto_publish BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT instagram_settings_singleton CHECK (id)
);

GRANT SELECT, INSERT, UPDATE ON public.instagram_settings TO authenticated;
GRANT ALL ON public.instagram_settings TO service_role;
ALTER TABLE public.instagram_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage instagram settings" ON public.instagram_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.instagram_settings (id, auto_publish) VALUES (true, false);

CREATE TRIGGER update_instagram_posts_updated_at
  BEFORE UPDATE ON public.instagram_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();