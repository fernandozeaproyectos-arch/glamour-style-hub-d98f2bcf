
INSERT INTO public.sources (name, rss_url, category_slug, is_active) VALUES
('Google News · Miss World', 'https://news.google.com/rss/search?q=%22Miss+World%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Miss Grand International', 'https://news.google.com/rss/search?q=%22Miss+Grand+International%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Miss Supranational', 'https://news.google.com/rss/search?q=%22Miss+Supranational%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Miss Earth', 'https://news.google.com/rss/search?q=%22Miss+Earth%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Miss International', 'https://news.google.com/rss/search?q=%22Miss+International%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Miss Cosmos', 'https://news.google.com/rss/search?q=%22Miss+Cosmo%22&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Fátima Bosch', 'https://news.google.com/rss/search?q=%22F%C3%A1tima+Bosch%22+Miss+Universo&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true),
('Google News · Reinas Latinoamérica', 'https://news.google.com/rss/search?q=reina+belleza+latinoam%C3%A9rica&hl=es-419&gl=MX&ceid=MX:es', 'certamenes', true)
ON CONFLICT (rss_url) DO UPDATE SET is_active = true, category_slug = EXCLUDED.category_slug;
