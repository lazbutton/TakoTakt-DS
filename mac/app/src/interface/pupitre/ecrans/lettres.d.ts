/** Un nom tel que les dessins l'écrivent : des capitales sans accent, douze signes au plus. */
export function court(nom: string, signes?: number): string;
/** Le même, coupé pour tenir dans cette largeur, en points, dans les petites capitales des étiquettes. */
export function bref(nom: string, largeur: number): string;
/** La largeur d'un mot dans les petites capitales, en points. */
export function largeurPetit(mot: string, espace?: number): number;
/** Un mot en petites capitales, son milieu en x, son haut en y. */
export function petitAuCentre(toile: import('./toile-hd.js').Fine, x: number, y: number, mot: string, gris?: number): number;
