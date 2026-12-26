/** Un nom tel que les dessins l'écrivent : des capitales sans accent, douze signes au plus. */
export function court(nom: string, signes?: number): string;
/** Le même, coupé pour tenir dans cette largeur, en points, dans les petites capitales des étiquettes. */
export function bref(nom: string, largeur: number): string;
