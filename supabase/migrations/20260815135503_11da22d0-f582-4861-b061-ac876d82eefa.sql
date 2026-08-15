update public.magazine_editions e
set cover_image_url = (
  select a.cover_image_url from public.articles a
  where a.is_published = true and a.cover_image_url is not null
    and a.published_at >= (e.range_start::timestamptz)
    and a.published_at <= (e.range_end::timestamptz + interval '1 day')
  order by a.published_at desc limit 1
)
where e.cover_image_url is null;