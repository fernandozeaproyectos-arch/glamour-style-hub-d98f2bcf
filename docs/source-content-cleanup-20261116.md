# Contaminación editorial de EL TIEMPO · 2026-11-16

El extractor recorría todos los `<p>` del HTML y conservaba los primeros 16 que superaban filtros genéricos. Los formularios de registro, personalización y verificación de correo aparecían antes del cuerpo real. El redactor comparaba la longitud del material sin limpiar y prefería esa interfaz extensa al resumen RSS útil.

## Intervención real

- Auditoría de 1.997 noticias públicas: dos coincidencias con marcadores específicos de registro de la captura.
- Respaldo completo antes de cambiar datos en `/workspace/artifacts/content-cleanup-20261116/flagged-backup.json` (fuera del repositorio).
- Mediante el editor administrativo autenticado se cambiaron a `draft` las filas `50c4f5de-a41b-48fc-9671-33914188109a` y `e0e1f0a8-c44b-4665-a7a6-fd22ae8b792d`. Se conservaron sus demás campos; no se sustituyó el cuerpo por información inventada.
- Se verificó el estado borrador tras recargar el editor y HTTP 404 en ambos enlaces públicos. Los resultados están en `quarantine-results.json`, junto al respaldo.
- Comprobación posterior: 1.995 noticias públicas, cero coincidencias con el conjunto de marcadores específicos del filtro nuevo.
- Las notas permanecen en revisión porque su texto almacenado no contiene un artículo recuperable sobre el titular. La revisión por marcadores no acredita una auditoría semántica de todo el archivo.

## Prevención

`source-content.ts` analiza el DOM sin ejecutar scripts, elimina interfaces y elementos ocultos, prioriza contenedores del cuerpo editorial y filtra párrafos contaminados antes de dividirlos en oraciones. Un contenedor identificado vacío no activa una búsqueda por toda la página. Las páginas antiguas sin contenedor conservan la alternativa filtrada de párrafos.

El redactor limpia RSS y página por separado, elige el material útil más extenso y no usa el titular como supuesto cuerpo. Una última validación evita insertar marcadores de interfaz. Los descartes sin material se cuentan en `skippedNoBody`, no como duplicados. La ingesta sigue con otros candidatos y futuras ejecuciones; no cambia la programación ni añade cupo diario.

## Validación y despliegue

Pruebas de regresión reproducen el texto de la captura, más de 16 widgets antes del artículo, cuerpo específico frente a recomendaciones, contenedor vacío, RSS válido frente a HTML contaminado, entidades HTML, conservación de referencias legítimas a correo/cuentas y rechazo del titular como único material. La prueba del motor comprueba el contador de descartes y una ejecución posterior con publicación válida.

Validación local: 30 pruebas aprobadas, `tsc --noEmit` y compilación de producción correctas.

El cambio de código necesita el despliegue normal de Lovable en la rama conectada. Retirar las dos notas mediante el admin ya tuvo efecto en producción; eso no demuestra que el filtro nuevo esté desplegado.
