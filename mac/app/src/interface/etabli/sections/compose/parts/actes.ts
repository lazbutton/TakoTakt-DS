// Les mots de PARTS (LOOP, COPY, REMOVE), au-dessus du gué : ceux de COMPOSE, et ceux de l'étagère d'un grand moniteur.
// À appeler dans un $derived : ils lisent l'état (la boucle, le nombre de parties).
import { auMorceau } from '../../../../../modele';
import { atelier } from '../../../../etat/atelier.svelte';
import { live } from '../../../../etat/live.svelte';
import { ETABLI_PARTS as P } from '../../../../textes/etabli-parts';
import { annoncer } from '../../../annonces/annoncer';
import { partieQuiTourne } from '../../../boucle.svelte';
import type { Acte } from '../../../places';
import { copier, plein, retirer } from './gestes';

function boucler(): void {
  partieQuiTourne.basculer();
  if (partieQuiTourne.oui) void annoncer('annonce-cerceau', { mesures: live.moment.mesures }, 1.4);
}
function copierLaPartie(): void {
  if (plein()) void annoncer('annonce-plateau', { quoi: P.parties }, 1.6);
  else copier();
}

export function actesDesParties(): readonly Acte[] {
  const seule = atelier.valeur(auMorceau('morceau.nb_scenes')) < 2;
  return [
    { mot: P.boucler, dire: P.boucleDit, faire: boucler, allume: partieQuiTourne.tourne },
    { mot: P.copier, dire: P.copierDit, faire: copierLaPartie },
    ...(seule ? [] : [{ mot: P.retirer, dire: P.retirerDit, faire: retirer }]),
  ];
}
