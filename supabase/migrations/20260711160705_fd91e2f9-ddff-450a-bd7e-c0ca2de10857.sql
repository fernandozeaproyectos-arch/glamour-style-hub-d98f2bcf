UPDATE public.articles
SET content = regexp_replace(content, '<p>\s*<em>\s*Información reportada originalmente[\s\S]*?</em>\s*</p>', '', 'gi')
WHERE content ~* 'Información reportada originalmente';

UPDATE public.articles
SET content = regexp_replace(content, '<em>\s*Información reportada originalmente[\s\S]*?</em>', '', 'gi')
WHERE content ~* 'Información reportada originalmente';

UPDATE public.articles
SET content = regexp_replace(content, 'Información reportada originalmente por[^<.]*\.?\s*(<a[^>]*>[^<]*</a>)?\s*\.?', '', 'gi')
WHERE content ~* 'Información reportada originalmente' OR content ~* 'Leer la nota completa';