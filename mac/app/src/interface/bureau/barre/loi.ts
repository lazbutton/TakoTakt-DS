// Où va chaque chose dans la barre, en unités : des nombres, rien d'autre (essais/unitaires/compose-barre.test.ts).
//
// Deux rangs. Celui d'avant, sur les feux de macOS : ce qui se clique. Sous lui, ce qu'on lit (la section qui joue, ce qui
// sort, le temps, la charge) : il n'y a pas la place pour tout sur un seul à 1180 × 760. Entre le tempo et la lecture, une
// colonne prend les deux : où l'on en est en haut, la charge dessous.

/** Le haut des cibles du premier rang. */
export const HAUT = 2;
/** « m » : le milieu de la barre (place.ligne). */
export const rangs = (
  m: number,
): {
  /** La hauteur des cibles du premier rang. */
  readonly h: number;
  /** Le bas du premier rang, où commence le second. */
  readonly bas: number;
  /** Le haut des mots du second rang. */
  readonly mot: number;
  /** Le trait sous la section. */
  readonly trait: number;
} => ({ h: m + 5, bas: m + 10, mot: m + 10.5, trait: m + 20 });

/** Où commencent et finissent, depuis le bord droit : la colonne (position, charge), le temps, ce qui sort, les trous. */
export const colonneDroite = (L: number): { readonly x: number; readonly l: number } => ({ x: L - 80, l: 38 });
export const LARGE = { temps: 62, sortie: 78, trous: 50 } as const;
export const leTemps = (L: number): { readonly x: number; readonly l: number } => ({
  x: colonneDroite(L).x - 6 - LARGE.temps,
  l: LARGE.temps,
});
export const laSortie = (L: number): { readonly x: number; readonly l: number } => ({
  x: leTemps(L).x - 10 - LARGE.sortie,
  l: LARGE.sortie,
});
export const lesTrous = (L: number): { readonly x: number; readonly l: number } => ({
  x: laSortie(L).x - 10 - LARGE.trous,
  l: LARGE.trous,
});
/** La largeur de la section qui joue, sous le nom. */
export const deLaSection = (L: number, debut: number): number => Math.min(260, lesTrous(L).x - 8 - debut);
/** Le trait de la section. */
export const LARGE_DU_TRAIT = 96;

/** Un mot qui se clique : son bord gauche et sa largeur. */
export interface Mot {
  readonly x: number;
  readonly l: number;
}
export interface Gauche {
  /** null, comme « morceau » : LOOP et SONG n'agissent pas ici, ils ne se montrent pas. */
  readonly boucle: Mot | null;
  readonly morceau: Mot | null;
  readonly clic: Mot;
  /** null : la tonalité a cédé sa place au nom. */
  readonly ton: Mot | null;
  /** Ce que le nom peut prendre. */
  readonly nom: number;
}
/** Ce qui se clique entre le nom et les lieux, rangé à partir de ceux-ci (« lx », leur bord gauche). La tonalité ne se
 * montre que si le nom tient en entier à côté d'elle. « nom » : sa largeur entière ; « rate » : ce qu'il faut après lui ;
 * « sens » : LOOP et SONG se montrent. Sans eux CLICK prend la place de LOOP, et rien d'autre ne bouge. */
export function aGauche(
  lx: number,
  debut: number,
  large: { readonly boucle: number; readonly morceau: number; readonly clic: number; readonly ton: number },
  nom: number,
  rate = 0,
  sens = true,
): Gauche {
  const clic = { x: lx - 14 - large.clic, l: large.clic };
  const morceau = { x: clic.x - 14 - large.morceau, l: large.morceau };
  const boucle = { x: morceau.x - 12 - large.boucle, l: large.boucle };
  const ton = { x: boucle.x - 16 - large.ton, l: large.ton };
  // La cible du nom finit 24 après lui (le chevron) ; la suivante commence 4 avant son mot.
  const place = (x: number): number => Math.max(x - debut - 28 - rate, 0);
  const tient = nom <= place(ton.x);
  const reste = { ton: tient ? ton : null, nom: place(tient ? ton.x : boucle.x) };
  return sens
    ? { boucle, morceau, clic, ...reste }
    : { boucle: null, morceau: null, clic: { x: boucle.x, l: clic.l }, ...reste };
}

/** « 3:12 » ; les secondes sont entières, vers le bas. */
export function minutes(s: number): string {
  const n = Math.max(Math.floor(s + 1e-6), 0);
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}
/** Au-delà, la charge se dit en ambre. */
export const CHARGE_HAUTE = 0.7;
export const pourCent = (part: number): number => Math.round(Math.min(Math.max(part, 0), 9.99) * 100);
