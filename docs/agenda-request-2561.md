# Solicitud inmediata 2561

Resultado real aportado por el propietario el 2 de noviembre de 2026:

- HTTP 200, `timed_out: false`, `error_msg: null`, `ok: true`, `errors: []`.
- Ejecución `916740bb-a451-4e1c-9943-3f7273444c61`.
- 40 fuentes, 123 páginas comprobadas, 357 candidatos detectados.
- 3 inserciones confirmadas, 327 candidatos en revisión, 27 ya existentes, 0 actualizaciones.
- La búsqueda de recintos comprobó 12, enlazó 0 y dejó 12 en revisión; no equivale a cobertura nueva.

Publicaciones confirmadas también mediante lectura pública de la base:

| Evento                                                                                                                                     | Ciudad           | ID                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- | ------------------------------------ |
| [Camila: Adiós... World Tour](https://glamouryestilo.com/agenda/camila-adios-world-tour-2026-12-10-fddb568c22)                             | Mérida           | a334ac91-52dc-499b-9da2-3ce670f69974 |
| [Gloria Trevi: Celebration](https://glamouryestilo.com/agenda/gloria-trevi-celebration-2026-12-11-b1e5047ad5)                              | Mérida           | 5046e534-2fe7-4ac9-bfe2-6642584154ec |
| [Karol G: Viajado por el mundo, Tropitour](https://glamouryestilo.com/agenda/karol-g-viajado-por-el-mundo-tropitour-2026-11-13-14e29d8fbf) | Ciudad de México | 320e6f1a-e5fc-4329-ba45-2029b10a4c12 |

Las tres páginas respondieron HTTP 200 y sus tres fotografías respondieron HTTP 200 con `image/jpeg`. Las licencias guardadas fueron CC BY 2.0, CC BY 2.0 y CC BY 3.0, respectivamente. Son imágenes de archivo, no fotografías de las funciones futuras.

## Corrección posterior

El informe anterior no desglosa los 327 pendientes; no permite atribuirlos todos a la misma causa. El nuevo informe incluye `reviewReasons` y `reviewWaiting`, también visibles en administración. Los candidatos que siguen dentro de su espera conservan su motivo y se cuentan como pendientes, no como búsquedas fotográficas nuevas.

Se corrigió un defecto comprobable del código: si quedaban menos de 15 segundos de presupuesto, la búsqueda de portada devolvía vacío y el motor podía clasificarlo como falta de fotografía durante seis horas. Ahora se registra `photo-budget-exhausted` y se permite reintentar a los 30 minutos. Esto no elimina comprobaciones de licencia, identidad, unicidad ni accesibilidad y no demuestra que explique todos los pendientes de la solicitud 2561. La regresión simula ese agotamiento y comprueba el plazo de reintento.

Esta corrección requiere desplegar el código; no se han modificado retrospectivamente los registros privados ni las fechas de espera de producción desde Codex. No es necesario instalar tablas ni cambiar cron.
