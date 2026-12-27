// Poser, doser et retirer un fil : les seuls endroits de l'écran qui touchent à la table des fils. Tout passe par
// atelier.faire et atelier.regler, qui enregistrent et annulent ; un même numéro de geste, une seule annulation.
import { reglage } from '../../../gen/registre';
import { dessinDe, placeDeFil, valeurParmi, viseSurLaPiste, type IdLfo, type PointDessin } from '../../../modele';
import type { Atelier } from '../../etat/atelier.svelte';
import type { Magasin } from '../../etat/magasin.svelte';
import { placeDuFil, quantiteDePose } from './lois';

const fils = (a: Atelier, tranche: number) => a.projet.pistes[tranche]?.son.fils ?? [];

/** La quantité du fil de cette place ; 0 : pas de fil. */
export function quantiteDe(a: Atelier, tranche: number, rang: number): number {
  const f = fils(a, tranche)[rang];
  return f === null || f === undefined ? 0 : valeurParmi(f.reglages, reglage('fil.quantite'));
}

/** Le fil de cette source à ce but : le sien s'il existe, sinon un neuf à la première place libre. Sans quantité
 * donnée, de quoi s'entendre. Rend sa place ; null : la table est pleine, ou le but ne se module pas ici. */
export function poserFil(
  a: Atelier,
  tranche: number,
  source: string,
  cible: string,
  geste: number,
  quantite?: number,
): number | null {
  const deja = placeDuFil(fils(a, tranche), source, cible);
  if (deja !== null) return deja;
  const rang = placeDeFil(a.projet, tranche);
  const but = viseSurLaPiste(a.projet, tranche, cible, 'fil');
  if (rang === null || but === null) return null;
  const q = quantite ?? quantiteDePose(but.r);
  a.faire(
    { op: 'poser_fil', tranche, rang, fil: { source, cible, reglages: q === 0 ? {} : { 'fil.quantite': q } } },
    geste,
  );
  return rang;
}

/** Les voix qui sonnent sur cette tranche : celles des pistes de plus (8 à 10) arrivent par un message à part. */
function voixDe(m: Magasin, tranche: number): number {
  const suite = m.voixSuite;
  if (suite !== null && tranche >= suite.premiere) return suite.pistes[tranche - suite.premiere] ?? 0;
  return m.voix?.pistes[tranche] ?? 0;
}

/** Au moins tant de millisecondes entre la quantité ramenée à zéro et le fil retiré, le temps que le moteur glisse. */
const ARRET = 50;

/** Retire un fil. Pendant qu'une note sonne, le retirer d'un coup rendrait le réglage d'un coup : sa quantité
 * revient d'abord à zéro, le moteur y glisse, puis le fil s'en va, dans le même geste. */
export function retirerFil(a: Atelier, m: Magasin, tranche: number, rang: number, geste: number): void {
  const f = fils(a, tranche)[rang];
  if (f === null || f === undefined) return;
  const retirer = (): void => a.faire({ op: 'poser_fil', tranche, rang, fil: null }, geste);
  if (voixDe(m, tranche) === 0 || quantiteDe(a, tranche, rang) === 0) {
    retirer();
    return;
  }
  const attente = Math.max(ARRET, valeurParmi(f.reglages, reglage('fil.lissage')) + 30);
  a.regler({ tranche, rang, id: 'fil.quantite' }, 0, geste);
  const projet = a.projet;
  setTimeout(() => {
    // Autre chose a changé ce fil entre-temps (une annulation, un autre projet) : on n'y touche plus.
    const g = fils(a, tranche)[rang];
    if (g === projet.pistes[tranche]?.son.fils[rang] && g !== null) retirer();
  }, attente);
}

/** Les points d'un LFO, ceux qu'on dessine. */
export function pointsDe(a: Atelier, tranche: number, lfo: IdLfo): readonly PointDessin[] {
  const son = a.projet.pistes[tranche]?.son;
  return son === undefined ? [] : dessinDe(son, lfo);
}

export function dessiner(a: Atelier, tranche: number, lfo: IdLfo, points: readonly PointDessin[], geste: number): void {
  a.faire({ op: 'dessiner', tranche, lfo, points }, geste);
}
