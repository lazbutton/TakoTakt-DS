// Ce que montre l'écran de l'iPad, et où : choisi dans l'Atelier (Réglages › iPad), un écran pour Compo, un pour Live. Rien
// d'autre ici que des mots et des proportions : la tablette et l'Atelier lisent ce fichier tous les deux.
//
// Tout dessin est deux fois plus large que haut. Un grand prend toute la largeur, un petit la moitié : un grand et deux petits,
// ou six petits, remplissent un écran de quatre sur trois.

/** Un grand et deux petits dessous ; dessus ; un grand seul ; six petits. */
export const FORMES = ['haut', 'bas', 'un', 'six'] as const;
export type Forme = (typeof FORMES)[number];

/** Ce qu'une case peut montrer : ce qu'on fait (elle suit nos gestes), la phrase, le son, l'harmonie, qui joue, où l'on en est,
 * les effets du live, un paysage. */
export const CONTENUS = ['suit', 'notes', 'son', 'accords', 'joue', 'chemin', 'effets', 'paysage'] as const;
export type Contenu = (typeof CONTENUS)[number];

export const ECRANS_DE = ['compo', 'live'] as const;
export type EcranDe = (typeof ECRANS_DE)[number];

/** Le nombre de cases gardées : celles qu'une forme ne montre pas attendent qu'on revienne à une autre. */
export const CASES = 6;
export interface Disposition {
  readonly forme: Forme;
  /** La première est la grande, quand il y en a une. */
  readonly cases: readonly Contenu[];
}

export const D_OFFICE: Readonly<Record<EcranDe, Disposition>> = {
  // On écrit : sa phrase en grand, ce qu'on touche et le son dessous.
  compo: { forme: 'haut', cases: ['notes', 'suit', 'son', 'accords', 'joue', 'chemin'] },
  // On joue : ce qu'on touche en grand, qui joue et où l'on en est dessous.
  live: { forme: 'haut', cases: ['suit', 'joue', 'chemin', 'son', 'effets', 'accords'] },
};

/** Entre deux cases, en parts de la largeur. */
export const ENTRE = 0.02;
/** Une case : son coin, et sa largeur ; sa hauteur en est la moitié. La largeur de l'ensemble vaut 1. */
export type Case = readonly [x: number, y: number, large: number];
const DEMI = 0.5;
const PLACES: Readonly<Record<Forme, readonly Case[]>> = {
  haut: [
    [0, 0, 1],
    [0, DEMI + ENTRE, DEMI],
    [DEMI, DEMI + ENTRE, DEMI],
  ],
  bas: [
    [0, DEMI / 2 + ENTRE, 1],
    [0, 0, DEMI],
    [DEMI, 0, DEMI],
  ],
  un: [[0, 0, 1]],
  six: Array.from({ length: CASES }, (_, i): Case => [(i % 2) * DEMI, Math.floor(i / 2) * (DEMI / 2 + ENTRE), DEMI]),
};
export const placesDe = (forme: Forme): readonly Case[] => PLACES[forme];
/** La hauteur de l'ensemble, pour une largeur de 1. */
export const hauteurDe = (forme: Forme): number => Math.max(...PLACES[forme].map(([, y, l]) => y + l / 2));

/** Autour des cases : une part de la largeur. */
const BORD = 0.015;
/** Où vont les cases sur une toile de cette taille, en points : le coin de l'ensemble, et sa largeur. */
export function cadrer(forme: Forme, l: number, h: number): { gauche: number; haut: number; large: number } {
  const tout = hauteurDe(forme);
  const large = Math.floor(Math.min(l * (1 - 2 * BORD), h / tout) / 4) * 4;
  return { gauche: Math.round((l - large) / 2), haut: Math.round((h - large * tout) / 2), large };
}

/** Relit ce qui a été gardé ; ce qui n'en est pas une donne celle d'office. */
export function lireDisposition(v: unknown, sinon: Disposition): Disposition {
  if (typeof v !== 'object' || v === null) return sinon;
  const { forme, cases } = v as { readonly forme?: unknown; readonly cases?: unknown };
  const f = FORMES.find((x) => x === forme);
  if (f === undefined || !Array.isArray(cases)) return sinon;
  return { forme: f, cases: sinon.cases.map((x, i) => CONTENUS.find((c) => c === cases[i]) ?? x) };
}
/** Met ce contenu dans cette case ; s'il est déjà à l'écran, les deux s'échangent : rien ne se montre deux fois. */
export function poser(d: Disposition, k: number, contenu: Contenu): Disposition {
  const avant = d.cases[k];
  if (avant === undefined || avant === contenu) return d;
  return { ...d, cases: d.cases.map((c, i) => (i === k ? contenu : c === contenu ? avant : c)) };
}
