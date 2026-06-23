
CREATE POLICY "Public read article covers"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'article-covers');
