
CREATE POLICY "Public can upload talent files"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id IN ('talent-books','talent-cvs','talent-photos'));

CREATE POLICY "Admins can read talent files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id IN ('talent-books','talent-cvs','talent-photos')
  AND public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can delete talent files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id IN ('talent-books','talent-cvs','talent-photos')
  AND public.has_role(auth.uid(), 'admin')
);
