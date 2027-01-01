// SPREAD (S724) : tant de coups étalés sur tant de pas, HITS et OVER. C'est une proposition comme celle d'IDEA : elle
// s'entend sans être écrite, KEEP l'écrit d'une annulation, et aller ailleurs la rend. La loi des deux écrans : l'iPhone
// (./etaler-ici.ts) et le Mac (../../bureau/panneaux/motif/etaler.ts) disent où elle se pose et qui la tient.
import { coupsDe, etaler, PAS_PAR_VARIATION, type Operation } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';

export interface Etale {
  readonly tranche: number;
  /** Le fût d'un kit. */
  readonly fut: number | undefined;
  readonly variation: number;
  readonly coups: number;
  readonly sur: number;
  readonly operation: Operation;
}
/** Ouvert sur une mesure vide : de quoi entendre quelque chose. */
const COUPS = 4;

/** « proposer » : fait entendre l'opération, sans l'écrire. */
export function etaleur(proposer: (tranche: number, variation: number, operation: Operation) => void) {
  let dernier: Etale | null = null;

  const poser = (e: Omit<Etale, 'operation'>): void => {
    const operation = etaler(atelier.projet, e.tranche, e.variation, e.coups, e.sur, e.fut);
    dernier = { ...e, operation };
    proposer(e.tranche, e.variation, operation);
  };
  /** Celui qu'on entend ; null : aucun, ou la proposition est une autre. */
  const enCours = (): Etale | null =>
    dernier !== null && enAttente.ici?.operation === dernier.operation ? dernier : null;
  /** Ce qu'il propose en s'ouvrant. */
  const depart = (tranche: number, variation: number, fut: number | undefined) => {
    const deja = coupsDe(atelier.projet, tranche, variation, fut);
    return { coups: deja === 0 ? COUPS : deja, sur: PAS_PAR_VARIATION };
  };

  return {
    enCours,
    depart,
    ouvrir(tranche: number, variation: number, fut: number | undefined): void {
      poser({ tranche, fut, variation, ...depart(tranche, variation, fut) });
    },
    /** Des coups de 1 au nombre de pas, des pas de 2 à 16 : au-delà d'un bout, on repart de l'autre. */
    changer(quoi: 'coups' | 'sur', vers: number): void {
      const e = enCours();
      if (e === null) return;
      const [bas, haut] = quoi === 'coups' ? [1, e.sur] : [2, PAS_PAR_VARIATION];
      const v = vers > haut ? bas : vers < bas ? haut : vers;
      if (v === e[quoi]) return;
      poser({ ...e, [quoi]: v, ...(quoi === 'sur' ? { coups: Math.min(e.coups, v) } : {}) });
    },
  };
}
