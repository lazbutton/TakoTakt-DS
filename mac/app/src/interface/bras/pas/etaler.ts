// SPREAD sous les pas et la grille (S724) : la ligne devient HITS, OVER, KEEP, BACK. C'est une proposition comme celle
// d'IDEA : elle s'entend sans être écrite, KEEP l'écrit d'une annulation, et aller ailleurs la rend (../veille.svelte.ts).
import { coupsDe, etaler, PAS_PAR_VARIATION, type Operation } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { idee } from '../idee';
import { ici } from './ici.svelte';

interface Etale {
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
let dernier: Etale | null = null;

function poser(e: Omit<Etale, 'operation'>): void {
  const operation = etaler(atelier.projet, e.tranche, e.variation, e.coups, e.sur, e.fut);
  dernier = { ...e, operation };
  idee.retoucher(e.tranche, operation);
}

/** Celui qu'on entend ; null : aucun, ou la proposition est une autre. */
export const enCours = (): Etale | null =>
  dernier !== null && enAttente.ici?.operation === dernier.operation ? dernier : null;

export function ouvrir(tranche: number): void {
  const variation = ici.variationDe(tranche);
  const fut = atelier.kit ? ici.fut : undefined;
  const deja = coupsDe(atelier.projet, tranche, variation, fut);
  poser({ tranche, fut, variation, coups: deja === 0 ? COUPS : deja, sur: PAS_PAR_VARIATION });
}
/** Des coups de 1 au nombre de pas, des pas de 2 à 16 : au-delà d'un bout, on repart de l'autre. */
export function changer(quoi: 'coups' | 'sur', vers: number): void {
  const e = enCours();
  if (e === null) return;
  const [bas, haut] = quoi === 'coups' ? [1, e.sur] : [2, PAS_PAR_VARIATION];
  const v = vers > haut ? bas : vers < bas ? haut : vers;
  if (v === e[quoi]) return;
  poser({ ...e, [quoi]: v, ...(quoi === 'sur' ? { coups: Math.min(e.coups, v) } : {}) });
}
