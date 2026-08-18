# Nuevas vías de crecimiento para Glamour & Estilo

Tres oportunidades nuevas, en orden de prioridad, basadas en lo que ya mide el sitio: Instagram es el único canal externo real (57 visitas), la ficha `/personalidades/ximena-alvarez-ut62` fue la segunda página más vista (107), Google trae casi solo búsquedas de marca (6 clics, 123 impresiones) y cada visita ve apenas 1,32 páginas.

## 1. Fichas de nombres de realities y TV (máxima demanda por nombre)

Semrush (base México) muestra que "la casa de los famosos mexico" tiene ~22.200 búsquedas/mes frente a ~390 de "miss universo 2026" y ~590 de "mexicana universal". El sitio ya tiene el módulo de personalidades y una nota de ese reality con 20 visitas: es la vía más rápida a búsquedas por nombre con volumen real.

Qué hacer:
- Ampliar el catálogo de personalidades a los participantes de la temporada en curso de La Casa de los Famosos México (y otros realities de la región), con datos verificables: origen, trayectoria, participación actual, redes oficiales.
- Cada ficha se enlaza desde las notas donde aparece la persona y desde un hub `/temas/la-casa-de-los-famosos` con la cobertura publicada.
- Nada de biografías inventadas: solo datos con fuente. Si no hay dato verificable, la sección se omite.

## 2. Canal de retorno propio (newsletter) para convertir Instagram en visitas recurrentes

Instagram manda tráfico pero no vuelve: 1,32 páginas por visita y casi nada de recirculación. Un canal propio convierte una visita puntual en visitas repetidas sin depender del alcance del algoritmo.

Qué hacer:
- Formulario de suscripción en portada, fin de artículo y fichas de personalidad, guardado en la base del sitio con doble confirmación y baja fácil.
- Boletín semanal automático con la cobertura de la semana (contenido ya publicado; sin redacción por IA).
- Panel de admin para ver suscriptores y disparar el envío.
- Envío de correo: Lovable Emails (o Brevo si prefieres tu propia cuenta) — lo confirmamos antes de implementar.

## 3. Recirculación interna: de una página a tres

Con 520 páginas vistas y 1,32 por visita, el archivo ya publicado no se está aprovechando. Es trabajo de producto, no de contenido nuevo.

Qué hacer:
- Bloque "Sigue leyendo" con notas del mismo tema/personalidad al final de cada artículo y ficha.
- Enlaces automáticos desde las notas al hub temático y a la ficha de la persona mencionada.
- Enlace de vuelta desde las fichas a las notas más recientes (ya existe la base) y desde los hubs a las fichas.
- Medir páginas por visita antes/después para saber si funcionó.

## Detalles técnicos

- Fichas: reutilizar `src/routes/personalidades.$slug.tsx`, el CRUD de `admin.personalidades.tsx` y `src/lib/personalities.functions.ts`; nuevo tema en `src/data/topics.ts` con sus keywords; slugs con nombre real (sin sufijos aleatorios) y redirección 301 desde el slug antiguo cuando se corrija.
- Newsletter: tabla `newsletter_subscribers` (email, estado, token de confirmación, fecha) con RLS y GRANTs; server functions para alta/confirmación/baja; ruta pública `/api/public/hooks/newsletter-weekly` para el envío programado; sección en el panel admin.
- Recirculación: componente compartido de "Sigue leyendo" alimentado por keywords/categoría y por coincidencia de nombre de personalidad, usado en `articulo.$slug.tsx`, `personalidades.$slug.tsx` y `temas.$topic.tsx`.
- Sitemap: incluir las nuevas fichas y el hub nuevo en `src/routes/sitemap[.]xml.ts`.
