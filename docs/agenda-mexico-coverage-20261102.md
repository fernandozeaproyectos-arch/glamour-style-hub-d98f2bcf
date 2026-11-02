# Agenda: ampliación con prioridad México

Estado del parche: preparado para desplegar; no acredita nuevas publicaciones por sí solo.

## Cambio

- El colector omite las portadas ya verificadas cuando los hechos del evento no cambiaron. Antes consumía en cada pasada el presupuesto de 12 imágenes con los mismos eventos, sin llegar al resto del RSS. La comparación de fechas reconoce los formatos UTC equivalentes de PostgreSQL y del parser.
- Dentro del lote reservado por la función existente, procesa México primero y después el mayor déficit por ciudad. No altera las reservas, el cron de 30 minutos, el cupo de noticias ni Instagram.
- Meta de seguimiento: 31 eventos próximos por cada una de las 50 ciudades de los 17 países. Es una meta, no un límite ni una garantía de disponibilidad en las fuentes. El panel mantiene visibles las ciudades con cero y diferencia un fallo de consulta de una cobertura de cero.
- Lectura paginada del conteo para no truncar en 1.000 filas. Cuenta registros del motor con fecha futura, estado programado y portada, agrupando municipios por zona metropolitana solo para la cobertura.
- Catálogo ampliado con 17 sitios mexicanos identificados mediante nombre, país, municipio y P856 de Wikidata. **No son 17 RSS comprobados.** El colector consulta sus carteleras, descubre RSS/Atom/iCal anunciados y publica solo candidatos con fecha y recinto confirmados y una foto pertinente de licencia comprobada, distinta por evento.
- La primera pasada registra los destinos nuevos que falten, sin cambiar fuentes ya existentes ni reactivar pausas. Conserva los destinos internacionales. No requiere otro SQL para esta ampliación.
- Preserva la ciudad física: por ejemplo Telmex en Zapopan y Estadio BBVA en Guadalupe; su conteo se agrupa en Guadalajara y Monterrey, respectivamente.

## Validación

Regresión con 40 eventos RSS: 12 + 12 + 12 + 4 inserciones, siguiente pasada 0; 40 fotos diferentes, sin duplicación. Es una prueba simulada, no 40 publicaciones reales.

## Comprobación real previa al despliegue

Consulta pública: `2026-11-02T04:21:32.608Z`. 126 registros próximos del motor dentro de las ciudades del inventario; 0 ciudades alcanzan 31. Excluye entradas heredadas/manuales del conteo del motor.

| País                 | Ciudad / zona           | Próximos del motor | Faltan para 31 |
| -------------------- | ----------------------- | -----------------: | -------------: |
| México               | Cancún                  |                  0 |             31 |
| México               | Ciudad de México        |                 19 |             12 |
| México               | Guadalajara             |                  4 |             27 |
| México               | Monterrey               |                  0 |             31 |
| México               | Mérida                  |                  0 |             31 |
| México               | Puebla                  |                  0 |             31 |
| México               | Querétaro               |                  1 |             30 |
| Argentina            | Buenos Aires            |                  0 |             31 |
| Argentina            | Córdoba                 |                  0 |             31 |
| Argentina            | Rosario                 |                  0 |             31 |
| Bolivia              | La Paz                  |                  0 |             31 |
| Bolivia              | Santa Cruz de la Sierra |                  0 |             31 |
| Brasil               | Belo Horizonte          |                  0 |             31 |
| Brasil               | Brasilia                |                  0 |             31 |
| Brasil               | Río de Janeiro          |                  0 |             31 |
| Brasil               | São Paulo               |                  0 |             31 |
| Canadá               | Montreal                |                  0 |             31 |
| Canadá               | Toronto                 |                 11 |             20 |
| Canadá               | Vancouver               |                 12 |             19 |
| Chile                | Santiago                |                  0 |             31 |
| Chile                | Viña del Mar            |                  0 |             31 |
| Colombia             | Barranquilla            |                  0 |             31 |
| Colombia             | Bogotá                  |                  0 |             31 |
| Colombia             | Cali                    |                  0 |             31 |
| Colombia             | Cartagena de Indias     |                  0 |             31 |
| Colombia             | Medellín                |                  1 |             30 |
| Costa Rica           | San José                |                  0 |             31 |
| República Dominicana | Punta Cana              |                  0 |             31 |
| República Dominicana | Santo Domingo           |                  0 |             31 |
| Ecuador              | Guayaquil               |                  0 |             31 |
| Ecuador              | Quito                   |                  0 |             31 |
| Panamá               | Ciudad de Panamá        |                  0 |             31 |
| Perú                 | Lima                    |                  1 |             30 |
| Puerto Rico          | San Juan                |                  0 |             31 |
| Paraguay             | Asunción                |                  0 |             31 |
| Estados Unidos       | Atlanta                 |                  0 |             31 |
| Estados Unidos       | Boston                  |                  9 |             22 |
| Estados Unidos       | Chicago                 |                 10 |             21 |
| Estados Unidos       | Dallas                  |                  7 |             24 |
| Estados Unidos       | Houston                 |                  7 |             24 |
| Estados Unidos       | Las Vegas               |                  1 |             30 |
| Estados Unidos       | Los Ángeles             |                  9 |             22 |
| Estados Unidos       | Miami                   |                  9 |             22 |
| Estados Unidos       | Nueva York              |                  7 |             24 |
| Estados Unidos       | Orlando                 |                  3 |             28 |
| Estados Unidos       | San Francisco           |                  0 |             31 |
| Estados Unidos       | Seattle                 |                 12 |             19 |
| Estados Unidos       | Washington D.C.         |                  3 |             28 |
| Uruguay              | Montevideo              |                  0 |             31 |
| Venezuela            | Caracas                 |                  0 |             31 |

## Sitios mexicanos identificados

La evidencia de identidad no demuestra que hoy exista un RSS, que permita su lectura ni que haya eventos futuros. No se han comprobado sus carteleras desde este entorno: los dominios nuevos aún requieren activar el borrador de red guardado en Codex.

| Ciudad del inventario | Municipio identificado | Recinto                                    | Sitio oficial según metadatos                                         | Evidencia                                |
| --------------------- | ---------------------- | ------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------- |
| Ciudad de México      | Ciudad de México       | Estadio GNP Seguros                        | https://www.estadiognpseguros.com/                                    | https://www.wikidata.org/wiki/Q1347689   |
| Mérida                | Mérida                 | Foro GNP Seguros                           | https://forognpseguros.mx/                                            | https://www.wikidata.org/wiki/Q25408832  |
| Monterrey             | Guadalupe              | Estadio BBVA                               | https://www.estadio-bbva.mx/                                          | https://www.wikidata.org/wiki/Q3058827   |
| Ciudad de México      | Ciudad de México       | Arena CDMX                                 | https://www.arenaciudaddemexico.com/site/index.php                    | https://www.wikidata.org/wiki/Q6826206   |
| Ciudad de México      | Ciudad de México       | Auditorio Nacional                         | https://www.auditorio.com.mx/                                         | https://www.wikidata.org/wiki/Q286179    |
| Guadalajara           | Zapopan                | Auditorio Telmex                           | https://www.auditorio-telmex.com/                                     | https://www.wikidata.org/wiki/Q3302696   |
| Monterrey             | Monterrey              | Arena Monterrey                            | https://www.arenamonterrey.com/                                       | https://www.wikidata.org/wiki/Q3098366   |
| Ciudad de México      | Ciudad de México       | Palacio de los Deportes                    | https://palaciodelosdeportes.mx/                                      | https://www.wikidata.org/wiki/Q301937    |
| Guadalajara           | Guadalajara            | Teatro Diana                               | https://teatrodiana.com/                                              | https://www.wikidata.org/wiki/Q5401636   |
| Ciudad de México      | Ciudad de México       | Teatro Metropólitan                        | https://www.ocesa.com.mx/content/view/52/60/                          | https://www.wikidata.org/wiki/Q1446543   |
| Guadalajara           | Guadalajara            | Teatro Degollado                           | https://sc.jalisco.gob.mx/patrimonio/teatros-y-foros/teatro-degollado | https://www.wikidata.org/wiki/Q2398791   |
| Monterrey             | Monterrey              | Parque Fundidora                           | https://www.parquefundidora.org/en                                    | https://www.wikidata.org/wiki/Q919965    |
| Puebla                | Puebla                 | Complejo Cultural Universitario (CCU BUAP) | https://www.buap.mx/content/complejo-cultural-universitario           | https://www.wikidata.org/wiki/Q119853713 |
| Ciudad de México      | Ciudad de México       | Palacio de Bellas Artes                    | https://palacio.inba.gob.mx/                                          | https://www.wikidata.org/wiki/Q1139081   |
| Guadalajara           | Zapopan                | Estadio Akron                              | https://akronestadio.mx/                                              | https://www.wikidata.org/wiki/Q666183    |
| Ciudad de México      | Ciudad de México       | Estadio Azteca                             | https://estadiobanorte.com.mx/                                        | https://www.wikidata.org/wiki/Q320454    |
| Guadalajara           | Guadalajara            | Estadio Jalisco                            | https://www.estadiojalisco.net/                                       | https://www.wikidata.org/wiki/Q1346716   |

## Despliegue y comprobación pendiente

1. Publicar este cambio desde Lovable con las variables privadas ya configuradas en el servidor. No es necesario ejecutar de nuevo el instalador ni crear otra tarea.
2. Comprobar una pasada real de `v2-agenda`: sitios registrados, fuentes leídas, eventos creados con sus IDs y errores. La tarea existente debe seguir siendo única y estar activa cada 30 minutos.
3. Verificar eventos nuevos en `/agenda` y el déficit por ciudad en administración. Fuentes sin fechas explícitas, bloqueadas o sin foto pertinente quedan pendientes con su motivo; no cuentan como cobertura conseguida.
4. Para continuar la investigación desde Codex, activar la configuración de red preparada y el acceso privado autorizado en el gestor seguro del entorno. El borrador de configuración no cambia el entorno en ejecución hasta que se guarde y publique desde la interfaz.
