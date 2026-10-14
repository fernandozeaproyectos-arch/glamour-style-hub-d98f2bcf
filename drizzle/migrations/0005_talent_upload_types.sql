DROP POLICY IF EXISTS "Public can upload talent files" ON storage.objects;
CREATE POLICY "Public can upload talent files" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (
  (bucket_id IN ('talent-books','talent-cvs') AND lower(storage.extension(name)) = 'pdf')
  OR (bucket_id = 'talent-photos' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'))
);