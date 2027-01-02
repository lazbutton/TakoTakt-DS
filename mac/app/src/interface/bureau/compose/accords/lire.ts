// Comment se lisent les accords d'une section : leurs noms dans la règle, leurs degrés sur la ligne HARMONY. Et où
// s'écrit chaque degré. Sans écran.
import { NOMBRES } from '../../../../gen/registre';
import { lesSections, type Projet } from '../../../../modele';
import { degreDe, fondamentaleDe, lAccord, nomDe, qualiteDe } from '../../../bras/chords/loi';
import { BRAS } from '../../../textes/bras-socle';
import { degres, enA, type AccordVu } from './loi';

/** Comment se lit un accord : son nom ; son degré, ou sa fondamentale quand la gamme ne l'a pas. */
export interface Dit {
  readonly nom: string;
  readonly degre: string;
}
/** Ceux d'une suite, seize places ; les dernières peuvent ne pas servir. */
export const dits = (p: Projet, suite: number): readonly Dit[] => {
  const q = enA(p, suite);
  return Array.from({ length: NOMBRES.accords }, (_, k) => {
    const a = lAccord(q, k);
    const fond = fondamentaleDe(a);
    return { nom: nomDe(fond, qualiteDe(a)), degre: BRAS.degres[degreDe(q, a)] ?? nomDe(fond, 0) };
  });
};
export interface LigneVue {
  readonly suite: number;
  readonly temps: number;
  readonly accords: readonly (AccordVu & { readonly dit: string })[];
}

/** La ligne HARMONY, une section après l'autre. */
export function lesLignes(p: Projet): readonly LigneVue[] {
  const vus = new Map<number, readonly Dit[]>();
  return lesSections(p).map(({ rang }) => {
    const d = degres(p, rang);
    const siens = vus.get(d.suite) ?? dits(p, d.suite);
    vus.set(d.suite, siens);
    return { ...d, accords: d.accords.map((x) => ({ ...x, dit: siens[x.k]?.degre ?? '' })) };
  });
}

// --- Où s'écrit chaque degré ------------------------------------------------------------------------------------------

/** La taille d'un degré qui a sa place, et serré. */
export const [GRAND, PETIT] = [1.25, 1] as const;
/** Entre deux mots d'une ligne, plus d'air qu'une lettre n'est haute : sinon ils n'en font qu'un. */
const air = (z: number): number => 5 * z;

/** Un degré : ce qu'il est large à la taille 1, où son accord commence, ce qu'il dure. */
export interface DegreAPoser {
  readonly l: number;
  readonly x: number;
  readonly dure: number;
}
export interface DegresPoses {
  readonly z: number;
  /** Où s'écrit chacun ; null : il cède sa place à un voisin. Son trait, lui, reste. */
  readonly xs: readonly (number | null)[];
}
/** Chacun là où il tombe. Trop serrés, plus petits ; encore trop, à la suite l'un de l'autre, s'ils y tiennent tous ; sinon le plus
 * court des accords cède, et à durée égale le second. « debut », « fin » : ceux de la section, où commence le mot d'après. */
export function poserLesDegres(mots: readonly DegreAPoser[], debut: number, fin: number): DegresPoses {
  const tient = (i: number, z: number, pris: readonly number[]): boolean => {
    const m = mots[i];
    if (m === undefined || m.x + m.l * z + air(z) > fin) return false;
    return pris.every((j) => {
      const [a, b] = j < i ? [mots[j], m] : [m, mots[j]];
      return a === undefined || b === undefined || a.x + a.l * z + air(z) <= b.x;
    });
  };
  const rangs = mots.map((_, i) => i);
  for (const z of [GRAND, PETIT])
    if (rangs.every((i) => tient(i, z, i === 0 ? [] : [i - 1]))) return { z, xs: mots.map((m) => m.x) };
  let u = debut;
  const suite = mots.map((m) => {
    const x = u;
    u += m.l * PETIT + air(PETIT);
    return x;
  });
  if (u <= fin) return { z: PETIT, xs: suite };
  const pris: number[] = [];
  for (const i of rangs.toSorted((a, b) => (mots[b]?.dure ?? 0) - (mots[a]?.dure ?? 0) || a - b))
    if (tient(i, PETIT, pris)) pris.push(i);
  return { z: PETIT, xs: mots.map((m, i) => (pris.includes(i) ? m.x : null)) };
}
