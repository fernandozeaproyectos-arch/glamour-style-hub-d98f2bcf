/** Artist/concert focus requested by the owner. Location must be present in the headline. */
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const MUSIC =
  /cantante|cantautor|musico|musical|concierto|recital|festival|gira|\btour\b|album|videoclip|sencillo|nueva cancion|banda de rock|grupo musical|rock alternativo/;
const ARTISTS =
  /\benjambre\b|\bsiddhartha\b|\bcaloncho\b|amanda miguel|jerry rivera|david bisbal|\bporter\b|\binspector\b|\breik\b|\bzoe\b|cafe tacvba|babas[oó]nicos|lila downs|silvio rodriguez|jorge drexler|espinoza paz|\bmana\b|alejandro fernandez|luis miguel|karol g|shakira|peso pluma|christian nodal|angela aguilar|carin leon|julion alvarez|gloria trevi|natalia lafourcade|ha.ash|mon laferte/;
const METRO =
  /ciudad de mexico|\bcdmx\b|guadalajara|zapopan|tlajomulco|auditorio nacional|auditorio telmex|teatro diana|conjunto santander|arena vfg|arena guadalajara|c3 stage|palacio de los deportes|estadio gnp|teatro metropolitan|foro puebla|pepsi center|foro indie rocks|lunario|palcco/;
export function musicCoveragePriority(title: string): number {
  const text = normalize(title);
  if (!MUSIC.test(text) && !ARTISTS.test(text)) return 2;
  const foreignCity =
    /costa rica|san jose|bogota|medellin|buenos aires|santiago de chile|\blima\b|madrid|barcelona/.test(
      text,
    );
  const explicitMetro = /ciudad de mexico|\bcdmx\b|guadalajara|zapopan|tlajomulco/.test(text);
  return METRO.test(text) && (!foreignCity || explicitMetro) ? 0 : 1;
}
