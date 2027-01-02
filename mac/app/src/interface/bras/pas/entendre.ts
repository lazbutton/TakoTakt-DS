// Faire entendre un pas qu'on vient de poser, à l'arrêt. Il ne compte pas pour ce qu'on joue (atelier.prises).
import { rangDeFrappe } from '../../../modele';
import { Partition } from '../../ecrans/pas/partition';
import { atelier } from '../../etat/atelier.svelte';
import { ouSuite } from '../../etat/suite.svelte';
import { laMesure } from './vue';

/** Ce que dure une note entendue ainsi, en millisecondes. */
const DUREE = 260;

/** Le pas j de cette variation ; pour un kit, ce fût seul. */
export function entendre(tranche: number, variation: number, j: number, fut = 0): void {
  if (atelier.joue || !atelier.magasin.pret) return;
  const p = laMesure(atelier.projet, tranche, variation);
  const piste = p.pistes[tranche];
  if (piste === undefined) return;
  if (atelier.estUnKit(tranche)) {
    atelier.prises.ecarter(tranche, fut);
    atelier.jeu.frapper(tranche, fut, atelier.valeur({ tranche, rang: rangDeFrappe(fut, variation * 16 + j), id: 'frappe.velocite' }), false); // prettier-ignore
    setTimeout(() => atelier.jeu.lever(fut), DUREE);
    return;
  }
  const { notes } = new Partition(p.morceau, piste, tranche, { suite: ouSuite().suite }).notes(j);
  const force = atelier.valeur({ tranche, rang: variation * 16 + j, id: 'pas.velocite' });
  for (const n of notes) {
    atelier.prises.ecarter(tranche, n);
    atelier.jeu.jouer(tranche, n, force);
  }
  setTimeout(() => notes.forEach((n) => atelier.jeu.relacher(n)), DUREE);
}
