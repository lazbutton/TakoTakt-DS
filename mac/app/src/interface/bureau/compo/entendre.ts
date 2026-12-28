// Faire entendre un pas, à l'arrêt : ce qu'on pose, ce qu'on touche. En lecture, la boucle s'en charge. Cela ne compte pas
// pour ce qu'on joue à la main (atelier.prises).
import { reglage } from '../../../gen/registre';
import { valeurParmi } from '../../../modele';
import { Partition } from '../../ecrans/pas/partition';
import { enPhrase } from '../../ecrans/pas/phrase';
import { atelier } from '../../etat/atelier.svelte';
import { auPas, idsDe, type Vue } from './loi';

/** En millisecondes. */
const DUREE = 260;
let taire: (() => void) | null = null;
let minuterie: ReturnType<typeof setTimeout> | undefined;

function finir(): void {
  clearTimeout(minuterie);
  taire?.();
  taire = null;
}
function jouer(tranche: number, notes: readonly number[], force: number): void {
  finir();
  if (atelier.joue || !atelier.magasin.pret) return;
  const kit = atelier.estUnKit(tranche);
  for (const n of notes) {
    atelier.prises.ecarter(tranche, n);
    if (kit) atelier.jeu.frapper(tranche, n, force, false);
    else atelier.jeu.jouer(tranche, n, force);
  }
  taire = () => notes.forEach((n) => (kit ? atelier.jeu.lever(n) : atelier.jeu.relacher(n)));
  minuterie = setTimeout(finir, DUREE);
}
/** Le pas k de cette phrase, tel qu'il est écrit maintenant. */
export function entendre(v: Vue, k: number): void {
  const p = atelier.projet;
  const piste = p.pistes[v.tranche];
  if (piste === undefined) return;
  const e = auPas(v, k);
  const force = valeurParmi(e.p.reglages, reglage(idsDe(v.sorte).velocite));
  if (v.sorte === 'tranche') return jouer(v.tranche, [e.fut], force);
  jouer(v.tranche, new Partition(p.morceau, enPhrase(piste, v.depart), v.tranche).notes(k).notes, force);
}
export const entendreUneNote = (tranche: number, note: number): void => jouer(tranche, [note], 100);
