// De quoi dessiner la fenêtre du Mac : les traits, les mots, les signes et les teintes de l'iPhone (../bras/traits.ts,
// ../bras/signes.ts), sous leurs noms ; et ce que la souris demande en plus. Un lieu n'importe que d'ici.
import type { Contexte } from './page';
import type { Actes } from './souris';
import type { Teinte, Toile } from '../bras/toile';
import { lumiere } from '../pupitre/ecrans/toile-hd.js';
import { arc, BLANC, choix, CLAIR, forme, grain, largeurMot, mot, MOT, rond, trait, type Cote } from '../bras/traits';

export * from '../bras/traits';
export { fleche, lecture, signe } from '../bras/signes';
export type { Teinte } from '../bras/toile';
export { court } from '../pupitre/ecrans/lettres.js';

/** L'enregistrement : la seule teinte de plus que sur l'iPhone. */
const ROUGE: Teinte = [1, 12 / 31, 14 / 31];

/** Un chevron vers le bas, après un mot : il s'ouvre. (x, y) : sa gauche, son milieu. */
export const chevronBas = (E: Toile, x: number, y: number, n: number = CLAIR): void =>
  trait(E, [[x, y - 2], [x + 4, y + 2.5], [x + 8, y - 2]], n); // prettier-ignore

/** Une poussière de petits points du même gris : le fond d'une grille. D'un seul coup de pinceau, parce qu'elle en a mille. */
export function semis(E: Toile, points: Iterable<readonly [number, number]>, n: number, r = 0.7): void {
  const c = E.prendre(E.vue({ z: 1 }));
  const l = lumiere(n) * 255;
  c.fillStyle = `rgb(${Math.round(l * 0.975)},${Math.round(l * 0.985)},${Math.round(l)})`;
  c.beginPath();
  for (const [x, y] of points) {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, 2 * Math.PI);
  }
  c.fill();
}
/** Un pavé aux coins ronds : une note, une case. */
export const pave = (x: number, y: number, l: number, h: number, r: number): [number, number][] => [
  ...arc(x + l - r, y + r, r, r, 0, 0.25),
  ...arc(x + l - r, y + h - r, r, r, 0.25, 0.5),
  ...arc(x + r, y + h - r, r, r, 0.5, 0.75),
  ...arc(x + r, y + r, r, r, 0.75, 1),
  [x + l - r, y],
];
export function corbeille(E: Toile, x: number, y: number, n: number): void {
  trait(E, [[x - 5, y - 4], [x + 5, y - 4]], n); // prettier-ignore
  trait(E, [[x - 2, y - 4], [x - 2, y - 6], [x + 2, y - 6], [x + 2, y - 4]], n); // prettier-ignore
  trait(E, [[x - 4, y - 3], [x - 3.2, y + 6], [x + 3.2, y + 6], [x + 4, y - 3]], n); // prettier-ignore
}
/** Le rond d'un bras : plein, on l'entend ; vide, il est coupé. */
export function voyant(E: Toile, x: number, y: number, plein: boolean, teinte: Teinte | null): void {
  rond(E, x, y, 4.6, plein ? BLANC : MOT);
  if (plein) grain(E, x, y, BLANC, 2, teinte);
}
/** Le rond de REC : rouge quand il est allumé, plein quand il écrit. « n » : son gris au repos. */
export function rondDeRec(E: Toile, x: number, y: number, tourne: boolean, n: number, attend = false): void {
  rond(E, x, y, 5, tourne || attend ? BLANC : n, { teinte: tourne || attend ? ROUGE : null });
  if (tourne) grain(E, x, y, BLANC, 2.6, ROUGE);
}

export interface OptionsDeBouton extends Omit<Actes, 'nom' | 'faire'> {
  readonly nom?: string;
  /** Choisi, ou en marche : blanc, et un trait dessous. */
  readonly la?: boolean;
  readonly teinte?: Teinte | null;
  readonly z?: number;
  readonly n?: number;
  /** Où se tient le mot dans sa case. */
  readonly a?: Cote;
  /** La cible entoure le mot d'autant, au lieu de prendre sa case : d'office pour un mot collé à un bord, dont le cadre du
   * survol passerait sinon sur la première ou la dernière lettre. Sa zone lui laisse cet air. */
  readonly marge?: number;
  /** Il attend la mesure. */
  readonly attend?: boolean;
}
const ENTOUR = 7;
/** Un mot qui agit, dans sa case ; « faire » null : il est éteint et ne se touche pas. */
export function bouton(
  X: Contexte,
  x: number,
  y: number,
  l: number,
  h: number,
  s: string,
  faire: (() => void) | null,
  o: OptionsDeBouton = {},
): void {
  const {
    nom = s,
    la = false,
    teinte = null,
    z = 1.5,
    n = CLAIR,
    a = 'c',
    attend = false,
    marge = a === 'c' ? 0 : ENTOUR,
    ...actes
  } = o;
  const w = largeurMot(s, z);
  const cx = a === 'c' ? x + l / 2 : a === 'd' ? x + l - w / 2 : x + w / 2;
  choix(X.E, cx, y + h / 2 - 2.5 * z, s, la, { z, n: faire === null ? 3 : n, teinte, attend });
  if (faire === null) return;
  const [cx0, cl] = marge > 0 ? [cx - w / 2 - marge, w + 2 * marge] : [x, l];
  X.cible(cx0, y, cl, h, { ...actes, nom, faire });
}
/** Des mots sur une ligne, l'un après l'autre, chacun dans une case d'au moins « ecart » de plus que lui. Rend où finit
 * le dernier. */
export function mots(
  X: Contexte,
  x: number,
  y: number,
  h: number,
  liste: readonly (readonly [mot: string, faire: (() => void) | null, options?: OptionsDeBouton])[],
  { ecart = 16, ...o }: OptionsDeBouton & { readonly ecart?: number } = {},
): number {
  let u = x;
  for (const [s, faire, sienne = {}] of liste) {
    const w = largeurMot(s, sienne.z ?? o.z ?? 1.5);
    bouton(X, u - ecart / 2, y, w + ecart, h, s, faire, { ...o, ...sienne });
    u += w + ecart;
  }
  return u - ecart;
}

/** Ce que « faire » dessine, plus pâle d'autant (de 0 à 1). */
export function voile(E: Toile, a: number, faire: () => void): void {
  E.rendre();
  E.c.save();
  E.c.globalAlpha = a;
  try {
    faire();
  } finally {
    E.rendre();
    E.c.restore();
  }
}

/** Un nom qu'on écrit : ce qui y est pris est entouré, sinon un trait dit où l'on écrit. */
export function champ(
  E: Toile,
  x: number,
  y: number,
  s: { readonly texte: string; readonly de: number; readonly a: number },
  z = 2,
): void {
  const jusque = (n: number): number =>
    n === 0 ? 0 : largeurMot(s.texte.slice(0, n), z) + (n < s.texte.length ? z : 0);
  const [de, a] = [x + jusque(Math.min(s.de, s.a)), x + jusque(Math.max(s.de, s.a))];
  if (a > de) forme(E, de - 3, y - 3, a - de + 6, 5 * z + 6, MOT, { r: 3 });
  if (s.texte !== '') mot(E, x, y, s.texte, { n: BLANC, z });
  if (a === de) trait(E, [[a + 1, y - 2], [a + 1, y + 5 * z + 2]], BLANC, { gras: 1.1 }); // prettier-ignore
}
