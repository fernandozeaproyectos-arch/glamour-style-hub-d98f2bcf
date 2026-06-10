
-- Roles enum + table + has_role
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Talent applications
CREATE TYPE public.talent_category AS ENUM (
  'reina_belleza','modelo','conductora','edecan','influencer',
  'creadora_contenido','actriz','presentadora','empresaria','otra'
);

CREATE TYPE public.talent_status AS ENUM (
  'nuevo','en_revision','aprobado','vinculado','no_seleccionado'
);

CREATE TABLE public.talent_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  email text NOT NULL,
  phone text,
  instagram text NOT NULL,
  facebook text,
  tiktok text,
  youtube text,
  website text,
  category public.talent_category NOT NULL,
  experience text,
  languages text,
  availability text[] NOT NULL DEFAULT '{}',
  book_url text,
  cv_url text,
  photo_urls text[] NOT NULL DEFAULT '{}',
  consent_accepted boolean NOT NULL DEFAULT false,
  status public.talent_status NOT NULL DEFAULT 'nuevo',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.talent_applications TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.talent_applications TO authenticated;
GRANT ALL ON public.talent_applications TO service_role;

ALTER TABLE public.talent_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can apply" ON public.talent_applications
  FOR INSERT TO anon, authenticated
  WITH CHECK (consent_accepted = true);

CREATE POLICY "Admins read applications" ON public.talent_applications
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins update applications" ON public.talent_applications
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins delete applications" ON public.talent_applications
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_talent_applications_updated_at
  BEFORE UPDATE ON public.talent_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX talent_applications_status_idx ON public.talent_applications(status);
CREATE INDEX talent_applications_category_idx ON public.talent_applications(category);
CREATE INDEX talent_applications_created_idx ON public.talent_applications(created_at DESC);
