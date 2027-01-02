// Les cinq bras qui vont à la DS, sans écran : qui peut aller à chaque place, et ce que devient le choix quand on en change
// un. Qui peut aller où est à « placesPour » (../../../modele/versDs.ts) ; ici, on ne fait que le lui demander.
import {
  aUnKit,
  choixDOffice,
  estUneBoucle,
  futsDOffice,
  lesPistes,
  placesPour,
  variationJouee,
  type BrasVersDs,
  type ChoixDs,
  type Projet,
  PAS_PAR_MOITIE,
  PAS_PAR_VARIATION,
} from '../../../modele';
import { NOMBRES } from '../../../gen/registre';
import { aDesNotes } from '../../bras/pas/ecrite';
import { motifsJoues } from '../live/loi';

/** La DS n'a que les soixante-quatre premiers pas, A à D. */
const VARIATIONS = Array.from({ length: PAS_PAR_MOITIE / PAS_PAR_VARIATION }, (_, v) => v);

/** Un bras, avec ses voix à lui ou imprimé. */
export interface Candidat {
  readonly tranche: number;
  readonly imprime: boolean;
}
const va = (p: Projet, place: number, { tranche, imprime }: Candidat, variation: number): boolean =>
  placesPour(p, tranche, { variation, imprime }).includes(place);
/** Les variations de ce bras qui peuvent jouer là : les motifs qu'une section fait entendre, et pas leurs secondes moitiés.
 * Aucune n'en joue : celles qui ont des notes ; aucune n'en a : celle qu'il joue. */
export function variationsPour(p: Projet, place: number, c: Candidat): readonly number[] {
  const piste = p.pistes[c.tranche];
  if (piste === undefined) return [];
  const la = VARIATIONS.filter((v) => va(p, place, c, v));
  const ecrites = la.filter((v) => aDesNotes(piste, v));
  const joues = motifsJoues(p, c.tranche);
  const entendues = ecrites.filter((v) => joues.includes(v));
  if (entendues.length > 0) return entendues;
  return ecrites.length > 0 ? ecrites : la.filter((v) => v === variationJouee(p, c.tranche, null));
}
/** Qui peut aller à cette place, dans l'ordre des bras ; un bras imprimé y est deux fois, avec et sans son impression. */
export function candidats(p: Projet, place: number): readonly Candidat[] {
  return lesPistes(p).flatMap(({ tranche }) =>
    [false, true]
      // Une boucle attrapée est déjà un son : elle n'a rien d'autre à montrer.
      .filter((imprime) => !imprime || !estUneBoucle(p, tranche))
      .map((imprime): Candidat => ({ tranche, imprime }))
      .filter((c) => variationsPour(p, place, c).length > 0),
  );
}

/** Ce bras prend cette place ; null : personne. S'il était à une autre, il la quitte ; celui qu'il remplace reste là. */
export function asseoir(p: Projet, choix: ChoixDs, place: number, c: Candidat | null): ChoixDs {
  const sans = choix.map((b, k) => (k === place || b?.tranche === c?.tranche ? null : b));
  if (c === null) return sans;
  const possibles = variationsPour(p, place, c);
  // Celle qu'il avait, sinon celle qu'on propose.
  const voulue = [choix, choixDOffice(p)].flatMap((l) => l.find((b) => b?.tranche === c.tranche)?.variation ?? []);
  const variation = voulue.find((v) => possibles.includes(v)) ?? possibles[0];
  const piste = p.pistes[c.tranche];
  if (variation === undefined || piste === undefined) return sans;
  const deja = choix.find((b) => b?.tranche === c.tranche)?.futs;
  const kit = aUnKit(p, c.tranche) && !estUneBoucle(p, c.tranche);
  const bras: BrasVersDs = { ...c, variation, ...(kit ? { futs: deja ?? futsDOffice(piste, variation) } : {}) };
  return sans.map((b, k) => (k === place ? bras : b));
}
export const changerLaVariation = (choix: ChoixDs, place: number, variation: number): ChoixDs =>
  choix.map((b, k) => (k === place && b !== null ? { ...b, variation } : b));
/** Le fût d'après, à cette place de la batterie (0 à 2) : celui que ses deux voisines n'ont pas. */
export function changerLeFut(choix: ChoixDs, rang: number): ChoixDs {
  return choix.map((b) => {
    const ici = b?.futs?.[rang];
    if (b?.futs === undefined || ici === undefined) return b;
    let f = ici;
    do f = (f + 1) % NOMBRES.futs;
    while (f !== ici && b.futs.includes(f));
    const futs = b.futs.map((x, i) => (i === rang ? f : x)) as [number, number, number];
    return { ...b, futs };
  });
}
/** Ce choix ne vaut que pour le morceau où on l'a fait : un bras parti, ou devenu autre chose, laisse sa place. */
export const encore = (p: Projet, choix: ChoixDs): ChoixDs =>
  choix.map((b, place) => (b !== null && va(p, place, b, b.variation) ? b : null));
