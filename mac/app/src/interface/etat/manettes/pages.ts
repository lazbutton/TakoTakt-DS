// Les huit pas que montrent les pads de l'APC, et la mesure que montre l'écran : l'un suit l'autre. Une page compte
// toujours huit pas ; une mesure en a seize à la double croche, huit à la croche, douze en triolets, trente-deux à la
// triple. Une page est à la mesure où elle commence.

/** Le premier pas de la mesure regardée, dans le motif : un motif plus court que la boucle s'y répète. */
const debutDe = (mesure: number, colonnes: number, longueur: number): number =>
  (mesure * colonnes) % Math.max(longueur, 1);

/** La page à montrer : celle qu'on a demandée si elle est dans la mesure regardée, sinon la première de la mesure. */
export function pageDe(demandee: number, mesure: number, colonnes: number, longueur: number): number {
  const debut = debutDe(mesure, colonnes, longueur);
  const premier = demandee * 8;
  const dedans = premier >= debut && premier < debut + colonnes && premier < longueur;
  return dedans ? demandee : Math.min(Math.ceil(debut / 8), Math.ceil(longueur / 8) - 1);
}
/** La mesure à regarder pour voir cette page. */
export const mesureDeLaPage = (page: number, colonnes: number): number => Math.floor((page * 8) / colonnes);
/** Où est la page dans sa mesure : le repère de l'APC (composer.moitie). */
export const moitieDe = (page: number, mesure: number, colonnes: number, longueur: number): number =>
  Math.max(Math.floor((page * 8 - debutDe(mesure, colonnes, longueur)) / 8), 0);
