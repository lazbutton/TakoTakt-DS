// Où tombe chaque pas de la grille, et ce qu'il y a sous la main (xp(), grille2(), rouleau2() et noms2() de
// outils/maquettes_compo.py). La taille d'un pad et de la grille vient de modes.taille, jamais d'un calcul refait ici.
// Ce qui s'ajoute : un temps occupe toujours la même place, qu'il ait deux pas ou huit ; les rangées se partagent la
// hauteur, quel que soit leur nombre. Des fonctions pures.
import { debutDuPas, type Ecarts, type Taille } from '../../taille';

/** Sous cette hauteur, les rangées se rapprochent. */
const RANGEE_BASSE = 20;
const RANGEE_TRES_BASSE = 16;
/** Une rangée de cette hauteur au moins, et la grille d'une mélodie montre deux octaves. */
export const RANGEE_DE_DEUX_OCTAVES = 28;

/** Combien d'octaves tient la grille d'une mélodie : deux dès que quinze rangées y restent assez hautes. */
export function octavesDe(t: Pick<Taille, 'grille' | 'ecartPad'>): 1 | 2 {
  return (t.grille[1] - 14 * t.ecartPad) / 15 >= RANGEE_DE_DEUX_OCTAVES ? 2 : 1;
}

export interface Disposition {
  readonly rouleau: boolean;
  /** La grille entière. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Où commence chaque colonne, et la largeur d'un pad. */
  readonly xs: readonly number[];
  readonly pw: number;
  /** La hauteur d'une rangée, et ce qui la sépare de la suivante. */
  readonly ph: number;
  readonly ecart: number;
  readonly rayon: number;
  readonly parTemps: number;
}

/** « colonnes » : celles d'une mesure ; « parTemps » : celles d'un temps. « ecarts » : ceux d'un kit, qui se serrent. */
export function disposer(
  t: Pick<Taille, 'grille' | 'pad' | 'ecartPad'> & { readonly ecarts?: Ecarts },
  rouleau: boolean,
  { mesures, colonnes, parTemps, rangees }: { mesures: number; colonnes: number; parTemps: number; rangees: number },
): Disposition {
  const [largeur, hauteur] = t.grille;
  const total = mesures * colonnes;
  if (rouleau) {
    const pw = largeur / total;
    const xs = Array.from({ length: total }, (_, c) => c * pw);
    return { rouleau, largeur, hauteur, xs, pw, ph: hauteur / rangees, ecart: 0, rayon: 5, parTemps };
  }
  // Un temps : quatre pads et leurs écarts, partagés entre ses pas.
  const unTemps = 4 * t.pad[0] + 3 * t.ecartPad;
  const entre = parTemps > 4 ? Math.min(3, t.ecartPad - 1) : t.ecartPad;
  const pw = Math.floor((unTemps - (parTemps - 1) * entre) / parTemps);
  const xs = Array.from(
    { length: total },
    (_, c) => debutDuPas(4 * Math.floor(c / parTemps), t.pad[0], t.ecarts) + (c % parTemps) * (pw + entre),
  );
  const avec = (e: number): number => (hauteur - (rangees - 1) * e) / rangees;
  let ecart = t.ecartPad;
  if (avec(ecart) < RANGEE_BASSE) ecart = avec(3) < RANGEE_TRES_BASSE ? 2 : 3;
  const ph = avec(ecart);
  return { rouleau, largeur, hauteur, xs, pw, ph, ecart, rayon: Math.min(pw, ph) >= 40 ? 8 : 5, parTemps };
}

export const xDe = (d: Disposition, c: number): number => d.xs[c] ?? d.largeur;
export const yDe = (d: Disposition, r: number): number => r * (d.ph + d.ecart);
/** Ce qui sépare une colonne de la précédente. */
export const ecartAvant = (d: Disposition, c: number): number => (c === 0 ? 0 : xDe(d, c) - xDe(d, c - 1) - d.pw);

/** Ce qu'il y a sous ce point ; hors de la grille, le plus proche. */
export interface SousLaMain {
  readonly r: number;
  readonly c: number;
  /** Près du bord droit de sa colonne : on tire la durée de la note qui y finit. */
  readonly bord: boolean;
}
/** Près du bord droit d'une note, en pixels. */
const BORD = 12;

export function sousLaMain(d: Disposition, rangees: number, x: number, y: number): SousLaMain {
  let c = 0;
  for (let i = 1; i < d.xs.length; i++) if (x >= xDe(d, i) - ecartAvant(d, i) / 2) c = i;
  const r = Math.min(Math.max(Math.floor((y + d.ecart / 2) / (d.ph + d.ecart)), 0), rangees - 1);
  return { r, c, bord: x > xDe(d, c) + d.pw - Math.min(BORD, d.pw / 3) };
}

/** La hauteur d'une note dans sa rangée du rouleau : trente au plus, comme sur compo/CompoQuatre. */
export const hauteurDuTrait = (ph: number): number => (ph >= 40 ? Math.min(ph - 16, 30) : ph * 0.6);

// --- La voie de la force ---------------------------------------------------------------------------------------

export const VOIE = 52;
/** Une note forte (100) remplit la voie. Plus fort encore (jusqu'à 127), il faut monter au-dessus d'elle. */
const [FORTE, MAX] = [100, 127];
const AU_DESSUS = 16;
export const hautDeForce = (velocite: number): number => (VOIE * Math.min(velocite, FORTE)) / FORTE;
/** La vélocité à cette hauteur, comptée depuis le haut de la voie. */
export function forceA(y: number): number {
  const v = y >= 0 ? (FORTE * (VOIE - y)) / VOIE : FORTE + ((MAX - FORTE) * -y) / AU_DESSUS;
  return Math.min(Math.max(Math.round(v), 1), MAX);
}
