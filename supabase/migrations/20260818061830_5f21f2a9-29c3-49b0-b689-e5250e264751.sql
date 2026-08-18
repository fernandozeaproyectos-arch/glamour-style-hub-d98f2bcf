CREATE TABLE public.newsletter_subscribers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','unsubscribed')),
  confirm_token UUID NOT NULL DEFAULT gen_random_uuid(),
  unsubscribe_token UUID NOT NULL DEFAULT gen_random_uuid(),
  source TEXT,
  confirmed_at TIMESTAMPTZ,
  unsubscribed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE, DELETE ON public.newsletter_subscribers TO authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipo autenticado ve suscriptores"
  ON public.newsletter_subscribers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Equipo autenticado administra suscriptores"
  ON public.newsletter_subscribers FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Equipo autenticado elimina suscriptores"
  ON public.newsletter_subscribers FOR DELETE TO authenticated USING (true);

CREATE INDEX newsletter_subscribers_status_idx ON public.newsletter_subscribers (status);

CREATE TABLE public.newsletter_campaigns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  article_slugs TEXT[] NOT NULL DEFAULT '{}',
  recipients INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_delivery' CHECK (status IN ('pending_delivery','sent','failed')),
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

GRANT SELECT ON public.newsletter_campaigns TO authenticated;
GRANT ALL ON public.newsletter_campaigns TO service_role;
ALTER TABLE public.newsletter_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipo autenticado ve campanas"
  ON public.newsletter_campaigns FOR SELECT TO authenticated USING (true);

CREATE TRIGGER newsletter_subscribers_updated_at
  BEFORE UPDATE ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();