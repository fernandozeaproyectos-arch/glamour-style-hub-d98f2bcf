import { expect, test } from 'bun:test';
import { cleanSourceMaterial, extractArticleParagraphs, hasInterfaceText } from '../src/lib/v2/ingest/source-content';
import { rewriteItem } from '../src/lib/v2/ingest/rewriter';

const article = [
  'La cantante mexicana presentó su nuevo disco durante una conferencia celebrada en Ciudad de México.',
  'El lanzamiento reúne doce canciones grabadas durante el último año con músicos invitados.',
  'La gira comenzará en noviembre con presentaciones en distintos recintos del país.',
  'La producción cuenta con colaboraciones de artistas mexicanos y arreglos de cuerdas.',
  'Las fechas de los conciertos se consultan en la página oficial del proyecto musical.',
  'La organización confirmó que los boletos estarán disponibles en los canales del recinto.',
];
const widgets = [
  'Ahora puedes elegir los Boletines que quieras recibir con la mejor información.',
  'Cerrar Bienvenido, has creado tu cuenta en EL TIEMPO. Conoce y personaliza tu perfil. Cerrar Hola {nombre} Verifica tu email {email} para mantener activa tu cuenta y acceder a todos los beneficios.',
  'Verificar correo Enviamos un mensaje de verificación a tu correo {email} Ábrelo y selecciona el enlace de confirmación para activar tu cuenta.',
  'Cerrar Cerrar El correo electrónico de verificación se enviará a Revisa tu bandeja de entrada y si no, en tu carpeta de correo no deseado.',
  'Cerrar Cultura Gente Cine y Tv Arte y Teatro Música y Libros Gastronomía Entretenimiento Recetas Restaurantes Películas Chat noti IA James Rodríguez, es un futbolista colombiano que juega como centrocampista en el São Paulo Futebol Clube.',
  'Te recomiendo estos artículos para ampliar tu búsqueda.',
  'PERIODISTA DE ALCANCE DIGITAL 16.11.2026 12:20 Actualizado: 16.11.2026 12:20 Ingrese o regístrese acá para guardar los artículos en su zona de usuario y leerlos cuando quiera Añadir EL TIEMPO como fuente preferida de información Añadir.',
];
const paragraphs = (texts: string[]) => texts.map(text => `<p>${text}</p>`).join('');
const item = {title:'Una cantante mexicana presenta su nuevo disco',content:article.join(' '),link:'https://example.org/music',pubDate:new Date(),sourceName:'Prueba',categoryName:'Música'};

test('the screenshot interface is excluded before the paragraph limit and sentence splitting', () => {
  const html = paragraphs(Array(20).fill(widgets[1])) + '<article itemprop="articleBody">' + paragraphs([...widgets, ...article]) + '</article>';
  expect(extractArticleParagraphs(html)).toEqual(article);
  expect(cleanSourceMaterial(paragraphs(widgets))).toBe('');
  expect(rewriteItem({...item,content:widgets.join('\n\n'),extraText:null})).toBeNull();
});
test('specific body excludes unrelated article cards, hidden widgets and recommendations', () => {
  const html='<main><article>'+paragraphs(Array(10).fill('Otra cantante ajena a la noticia anunció una gira por todos los países del continente.'))+'</article><article><div itemprop="articleBody"><aside>'+paragraphs(['Una recomendación relacionada que no pertenece a la noticia principal del portal.'])+'</aside><div role="dialog">'+paragraphs([article[0]])+'</div><div hidden>'+paragraphs([article[1]])+'</div>'+paragraphs(article.slice(2))+'</div></article></main>';
  expect(extractArticleParagraphs(html)).toEqual(article.slice(2));
});
test('an empty article body never falls back to widgets or unrelated page text', () => {
  expect(extractArticleParagraphs(paragraphs(article)+'<article><form>'+paragraphs(article)+'</form></article>')).toEqual([]);
});
test('shorter valid RSS wins over a longer contaminated source page', () => {
  const result=rewriteItem({...item,extraText:Array(12).fill(widgets.join('\n\n')).join('\n\n')});
  expect(result).toEqual(rewriteItem(item));
  expect(JSON.stringify(result)).not.toMatch(/EL TIEMPO|James Rodríguez|verificaci[oó]n|Boletines/);
});
test('HTML fragments and accents survive while real account-related reporting stays available', () => {
  expect(cleanSourceMaterial('<b>México &amp; música</b> continúa su gira.')).toBe('México & música continúa su gira.');
  const factual='La cantante explicó por correo que decidió cerrar su cuenta después de terminar la gira por México.';
  expect(hasInterfaceText(factual)).toBe(false);
  expect(extractArticleParagraphs('<main>'+paragraphs([factual,...article])+'</main>')[0]).toBe(factual);
});
test('title alone never becomes an article and contaminated title fails closed', () => {
  expect(rewriteItem({...item,content:null})).toBeNull();
  expect(rewriteItem({...item,title:'Verificar correo {email}'})).toBeNull();
});
test('plain RSS entities keep their previous decoding behavior', () => {
  const result = rewriteItem({...item,content:article.join(' ').replace('mexicana', 'mexicana &amp; compositora')});
  expect(result?.lead).toContain('mexicana & compositora');
  expect(JSON.stringify(result)).not.toContain('&amp;');
});
