// Ce que montre Croiser en grand : la place du point dans son écran, et les noms courts sous lui. Des fonctions
// pures ; le mélange, les coins et les parts sont ceux de la Sonothèque et du modèle (modele/croiser.ts).

/** La marge du point dans l'écran : au bord, il se voit encore. */
export const MARGE = 10;

/** La place du point : x de gauche à droite, y de haut en bas, de 0 à 1. */
export function auPoint(x: number, y: number, largeur: number, hauteur: number): { x: number; y: number } {
  return { x: MARGE + x * (largeur - 2 * MARGE), y: MARGE + y * (hauteur - 2 * MARGE) };
}

/** Le point de l'écran sous le doigt, de 0 à 1 (le modèle le borne). */
export function sousLeDoigt(px: number, py: number, largeur: number, hauteur: number): [number, number] {
  return [(px - MARGE) / Math.max(1, largeur - 2 * MARGE), (py - MARGE) / Math.max(1, hauteur - 2 * MARGE)];
}

/** « Siffleur » donne « Siff. » : les quatre parts tiennent sur une ligne. Un nom de cinq lettres reste entier. */
export function abrege(nom: string): string {
  return nom.length > 5 ? `${nom.slice(0, 4).trimEnd()}.` : nom;
}

/** Un nom de coin dans l'écran : court, sans mordre sur celui d'en face. */
export function ecourte(nom: string, caracteres: number): string {
  return nom.length > caracteres ? `${nom.slice(0, caracteres - 1).trimEnd()}…` : nom;
}

/**
 * Une place après une flèche, au millième. Sans lui, dix pas de 5 % laissent le point à 3·10⁻¹⁷ du bord : le coin ne
 * rend pas exactement son son, et la piste garde des fils de poids presque nul.
 */
export const auMillieme = (v: number): number => Math.round(v * 1000) / 1000;
