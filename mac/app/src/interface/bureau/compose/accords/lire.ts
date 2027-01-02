// Comment se lisent les accords d'une section : leurs noms dans la règle, leurs degrés sur la ligne HARMONY. Sans écran.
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
