> Política vigente, 7 de noviembre de 2026: el propietario restaura el ranking amplio de veinte temas y fija México → Latinoamérica → Estados Unidos/Hollywood → resto del mundo. Esta actualización sustituye la restricción del 6 de noviembre; Europa no tiene prioridad independiente. Continúan excluidos cotilleo local europeo y comparativas de compras sin relevancia. La portada revisa hasta 250 noticias publicadas, selecciona las elegibles de los últimos siete días y las ordena por geografía, tema y fecha; no modifica ni elimina artículos. Esta selección puede cambiar la portada incluso si se agotó el cupo diario de inserciones. Versión comprobable: `mexico-latam-first-20261107`. No requiere SQL.

> Actualización del propietario, 6 de noviembre de 2026: el ranking amplio que sigue se conserva como historial. Para noticias nuevas rige el alcance limitado a celebridades/cantantes latinoamericanos y La Casa de los Famosos, manteniendo Miss Universo y otros certámenes internacionales. La selección exige señales en el titular y no acepta el país de la fuente como prueba de identidad. No cambia la agenda ni retira artículos anteriores. El catálogo de nombres y expresiones es heurístico; las identidades no reconocidas se omiten hasta ampliar las reglas.

# Política editorial aprobada · 5 de noviembre de 2026

## Geografía

México → Latinoamérica → Estados Unidos/Hollywood → Europa → resto del mundo.

## Temas, en el orden recibido

1. Celebridades de México y Latinoamérica.
2. Celebridades internacionales y Hollywood.
3. Cantantes y artistas destacados: actualidad.
4. Conciertos, giras y presentaciones nacionales e internacionales.
5. Miss Universo y principales certámenes internacionales.
6. Entretenimiento, polémicas y tendencias virales.
7. Moda internacional y tendencias.
8. Premios musicales, galas y alfombras rojas.
9. Belleza, maquillaje y cuidado personal.
10. Festivales musicales y grandes eventos de entretenimiento.
11. Cine, películas, series y plataformas de streaming.
12. Miss Mundo, Miss Grand International, Miss International, Miss Earth y Teen Universe.
13. Influencers, creadores de contenido y redes sociales.
14. Modelos, supermodelos y agencias.
15. Certámenes nacionales y regionales.
16. Diseñadores, marcas de lujo, Fashion Weeks y pasarelas.
17. Lanzamientos musicales, álbumes y videoclips.
18. Salud, bienestar, fitness y estilo de vida saludable.
19. Realeza, alta sociedad, viajes y destinos exclusivos.
20. Mujeres influyentes, liderazgo y emprendimiento femenino.

La numeración original reiniciaba después del tercer punto; aquí se conserva la secuencia completa.

## Selección implementada

Antes se recorrían fuentes rotativas y se exigía una categoría diferente por noticia. Ahora se leen titulares con hasta cuatro trabajadores y un presupuesto de descubrimiento de cuarenta segundos; las fuentes mexicanas y latinoamericanas se revisan primero, rotando dentro del mismo nivel. Los candidatos recuperados se ordenan por geografía, tema y fecha RSS. La fuente que responde primero no gana automáticamente. Se mantiene el presupuesto total de ejecución.

Se usan señales deterministas del titular y nombres reconocibles; el país configurado del feed sirve de respaldo. Es una heurística, no una determinación perfecta del país del hecho ni un padrón exhaustivo de celebridades. Un medio español puede aportar una noticia relevante de México o Hollywood. Las notas europeas locales sin vínculo reconocido ni evento o figura internacional quedan excluidas de esta selección. No se desactiva ningún feed ni se retiran artículos existentes.

No se obliga a completar cinco categorías diferentes. La ingesta conserva actualidad de 48 horas, controles de imágenes, cuerpo, duplicados y cupo atómico. Bienestar y ejercicio dejan de estar excluidos globalmente; se mantienen exclusiones de noticias médicas y temas ajenos. Una noticia no se inserta solo por tener prioridad alta.

Meta: 40–50 noticias diarias; máximo cinco por pasada y cincuenta al día en Bogotá. El ranking no garantiza disponer del volumen de noticias verificables ni habilita nuevas fuentes RSS. La agenda sigue separada y sin cupo diario: conciertos, festivales, artistas, premios, certámenes, moda y entretenimiento. No se cambian sus lectores, horarios o reglas de verificación en este parche.

## Comprobación

Pruebas de prioridad y del motor con transporte/base simulados: orden regional, rechazo de cotilleo local europeo, conservación de Hollywood/certámenes internacionales, categoría según relevancia, cupos diarios y rechazo atómico. Build del proyecto comprobado. Persisten incompatibilidades previas de TypeScript en la agenda; no se introducen errores de tipado en este módulo.

Subir a GitHub no acredita despliegue ni una nueva publicación real. Publicar la versión en Lovable y observar la siguiente ejecución y sus artículos para comprobar su aplicación en producción. No hace falta SQL para este cambio.
