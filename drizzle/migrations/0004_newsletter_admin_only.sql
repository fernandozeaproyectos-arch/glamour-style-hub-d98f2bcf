DROP POLICY IF EXISTS "Equipo autenticado ve campanas" ON public.newsletter_campaigns;
CREATE POLICY "Admins ven campanas" ON public.newsletter_campaigns FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
DROP POLICY IF EXISTS "Equipo autenticado administra suscriptores" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Equipo autenticado elimina suscriptores" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Equipo autenticado ve suscriptores" ON public.newsletter_subscribers;
CREATE POLICY "Admins ven suscriptores" ON public.newsletter_subscribers FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins editan suscriptores" ON public.newsletter_subscribers FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins eliminan suscriptores" ON public.newsletter_subscribers FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));