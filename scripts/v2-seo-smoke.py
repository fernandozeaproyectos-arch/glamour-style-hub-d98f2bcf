"""Read-only HTTP checks for the deployed v2 SEO, or a running development server."""
import argparse
import json
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser

class Head(HTMLParser):
    def __init__(self):
        super().__init__(); self.meta = {}; self.canonical = []; self.ld = []; self.in_ld = False; self.buf = ''
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta': self.meta[a.get('name', a.get('property'))] = a.get('content')
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical.append(a['href'])
        if tag == 'script' and a.get('type') == 'application/ld+json': self.in_ld = True; self.buf = ''
    def handle_data(self, data):
        if self.in_ld: self.buf += data
    def handle_endtag(self, tag):
        if tag == 'script' and self.in_ld: self.ld.append(json.loads(self.buf)); self.in_ld = False

args = argparse.ArgumentParser(); args.add_argument('--base', required=True); base = args.parse_args().base.rstrip('/')
ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'n': 'http://www.google.com/schemas/sitemap-news/0.9'}
checks = []
def get(path):
    try:
        with urllib.request.urlopen(base + path, timeout=60) as r: return r.status, r.read().decode(), r.headers
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), e.headers

def html(path, canonical):
    status, body, _ = get(path); assert status == 200, (path, status)
    h = Head(); h.feed(body)
    assert h.canonical == ['https://glamouryestilo.com' + canonical], (path, h.canonical)
    assert h.meta.get('description') and h.meta.get('og:image') and h.meta.get('twitter:title'), path
    checks.append(path); return h

home = html('/', '/')
assert any(isinstance(item, list) and any(x.get('@type') == 'NewsMediaOrganization' for x in item) for item in home.ld)
status, body, _ = get('/robots.txt'); assert status == 200
assert 'sitemap-agenda.xml' not in body and 'sitemap-news.xml' in body
status, xml, _ = get('/sitemap.xml'); assert status == 200
index = ET.fromstring(xml); assert index.tag.endswith('sitemapindex')
article = None; category = None
for loc in index.findall('s:sitemap/s:loc', ns):
    path = loc.text.replace('https://glamouryestilo.com', '', 1)
    code, xml, _ = get(path); assert code == 200, (path, code)
    root = ET.fromstring(xml)
    if 'tipo=noticias' in path and article is None:
        first = root.find('s:url/s:loc', ns)
        if first is not None: article = first.text.replace('https://glamouryestilo.com', '', 1)
    if 'tipo=paginas' in path:
        category = next((x.text.replace('https://glamouryestilo.com', '', 1) for x in root.findall('s:url/s:loc', ns) if '/categorias/' in x.text), None)
    if path == '/sitemap-news.xml':
        now = datetime.now(timezone.utc)
        for d in root.findall('s:url/n:news/n:publication_date', ns):
            date = datetime.fromisoformat(d.text.replace('Z', '+00:00'))
            assert now - timedelta(hours=48, minutes=1) <= date <= now + timedelta(minutes=1)
    checks.append(path)
if article:
    h = html(article, article)
    assert any(isinstance(x, dict) and x.get('@type') == 'NewsArticle' for x in h.ld)
if category: html(category, category)
code, _, headers = get('/noticias/no-existe-verificacion-seo-20261030')
assert code == 404 and 'noindex' in headers.get('X-Robots-Tag', '')
code, body, headers = get('/admin/login'); assert code == 200 and 'noindex' in headers.get('X-Robots-Tag', '')
code, xml, _ = get('/feed.xml'); assert code == 200; ET.fromstring(xml)
print(json.dumps({'result': 'PASS', 'http_checks': checks, 'extra_checks': ['404 noindex', 'admin noindex', 'feed XML'], 'publications_performed': 0}, ensure_ascii=False))
