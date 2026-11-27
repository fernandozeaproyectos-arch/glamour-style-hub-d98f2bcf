# Restauración del Media Kit histórico — 2026-11-27

## Procedencia

- Referencia solicitada: `1a8ddf1bf7f122a8980cb77009e0b938e97cc6fb`.
- Última página disponible antes de la retirada en `9cbb522`: `src/routes/mediakit.tsx`, revisión `f37176475f25b823474794092b2a0320b56c5976` (2026-08-21).
- Último generador PDF disponible: `src/lib/media-kit-pdf.ts`, revisión `ea931618e7546f2d04f6022450d13b65b38e6572` (2026-08-05).
- La ruta histórica `/media-kit` redirigía a `/mediakit`. Ahora `/media-kit` contiene la página y `/mediakit` devuelve 301 hacia ella.
- Logotipo: puntero original de recursos recuperado del historial. El generador PDF coincide exactamente con el histórico salvo la ruta de importación de ese puntero.

## Adaptaciones limitadas

Se conserva todo el contenido editorial, cifras, tarifas, contactos y fechas de la edición 2026. No se consultaron ni actualizaron métricas. La página reutiliza el encabezado y pie v2 ya presentes; los enlaces del pie y menú móvil apuntan a `/media-kit`. La tipografía, colores y controles se adaptan a los tokens y componentes v2, sin recuperar la navegación retirada ni sus automatizaciones. No se instalaron dependencias: jsPDF y AutoTable ya estaban disponibles.

## Comprobaciones en preview

- Compilación automática: `build OK`.
- `/media-kit`: HTTP 200, título propio y metadatos sociales.
- Pie: enlace `/media-kit` y navegación comprobados.
- Menú móvil: enlace visible, apertura de la página y cierre del menú comprobados.
- Escritorio y móvil: descarga real `Glamour-y-Estilo-Media-Kit-2026.pdf`, 1.208.705 bytes y 11 páginas.
- PDF: portada corregida revisada visualmente; cifras, tarifas, edición y correo comprobados mediante extracción de texto.
- Vista móvil de 390 × 844: sin desbordamiento horizontal; tarifas y paquetes conservados.
- Alias `/mediakit`: HTTP 301.
- Portada, revista, agenda y modelos: HTTP 200.
- Navegación de escritorio: ningún error JavaScript observado durante el recorrido.

No se publicó el portal ni se modificaron datos, noticias, tareas automáticas o permisos. El cambio previo de `bun.lock` no pertenece a esta restauración y se deja sin incluir en su commit.