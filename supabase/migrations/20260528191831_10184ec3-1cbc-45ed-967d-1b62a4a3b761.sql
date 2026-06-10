
INSERT INTO storage.buckets (id, name, public) VALUES ('article-covers', 'article-covers', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read article covers"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'article-covers');
