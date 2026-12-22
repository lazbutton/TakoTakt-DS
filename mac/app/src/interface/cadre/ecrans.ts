// Les écrans que le cadre sait montrer. Un écran se pose seul : le fichier ecrans/<nom>/Ecran.svelte
// suffit, rien n'est à inscrire ici. Les noms : ceux des onglets, « batterie » (l'onglet Son de la
// batterie), « mixage », « importer ».
import type { Component } from 'svelte';

import { BATTERIE } from '../../modele';
import type { Onglet, Page } from '../etat/atelier.svelte';

export type NomEcran = Onglet | 'batterie' | 'mixage' | 'importer';

const TROUVES = import.meta.glob<{ default: Component }>('../ecrans/*/Ecran.svelte', { eager: true });

/** L'écran de ce nom ; undefined : sa fiche n'est pas faite. */
export const ecran = (nom: NomEcran): Component | undefined => TROUVES[`../ecrans/${nom}/Ecran.svelte`]?.default;

/** L'écran que demande la page, la piste et l'onglet choisis. */
export function ecranDe(page: Page, piste: number, onglet: Onglet): NomEcran {
  if (page !== 'piste') return page;
  return onglet === 'son' && piste === BATTERIE ? 'batterie' : onglet;
}
