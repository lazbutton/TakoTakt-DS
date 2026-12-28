// De quoi dessiner la fenêtre du Mac : les traits, les mots, les signes et les teintes de l'iPhone (../bras/traits.ts,
// ../bras/signes.ts), sous leurs noms ; et ce que la souris demande en plus. Un lieu n'importe que d'ici.
import type { Contexte } from './page';
import type { Actes } from './souris';
import type { Teinte, Toile } from '../bras/toile';
import { BLANC, choix, CLAIR, forme, grain, largeurMot, mot, MOT, rond, trait, type Cote } from '../bras/traits';

export * from '../bras/traits';
export { fleche, lecture, signe } from '../bras/signes';
export type { Teinte } from '../bras/toile';
export { court } from '../pupitre/ecrans/lettres.js';

/** L'enregistrement : la seule teinte de plus que sur l'iPhone. */
const ROUGE: Teinte = [1, 12 / 31, 14 / 31];

/** Un chevron vers le bas, après un mot : il s'ouvre. (x, y) : sa gauche, son milieu. */
export const chevronBas = (E: Toile, x: number, y: number, n: number = CLAIR): void =>
  trait(E, [[x, y - 2], [x + 4, y + 2.5], [x + 8, y - 2]], n); // prettier-ignore

/** Le rond d'un bras : plein, on l'entend ; vide, il est coupé. */
export function voyant(E: Toile, x: number, y: number, plein: boolean, teinte: Teinte | null): void {
  rond(E, x, y, 4.6, plein ? BLANC : MOT);
  if (plein) grain(E, x, y, BLANC, 2, teinte);
}
/** Le rond de REC : rouge quand il tourne. « n » : son gris au repos. */
export function rondDeRec(E: Toile, x: number, y: number, tourne: boolean, n: number): void {
  rond(E, x, y, 5, tourne ? BLANC : n, { teinte: tourne ? ROUGE : null });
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
  /** Il attend la mesure. */
  readonly attend?: boolean;
}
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
  const { nom = s, la = false, teinte = null, z = 1.5, n = CLAIR, a = 'c', attend = false, ...actes } = o;
  const w = largeurMot(s, z);
  const cx = a === 'c' ? x + l / 2 : a === 'd' ? x + l - w / 2 : x + w / 2;
  choix(X.E, cx, y + h / 2 - 2.5 * z, s, la, { z, n: faire === null ? 3 : n, teinte, attend });
  if (faire !== null) X.cible(x, y, l, h, { ...actes, nom, faire });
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
