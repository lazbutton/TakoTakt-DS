// Poser l'établi dans une page : seul (la page d'une coque), ou par-dessus la fenêtre du Mac (View › Pocket layout),
// qui reste dessous telle quelle, avec son morceau. Rien ne se recharge : c'est le même atelier, le même projet.
import './etabli.css';

import { mount, unmount } from 'svelte';

import { atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { lieux } from '../etat/lieux.svelte';
import { magasin } from '../etat/magasin.svelte';
import { battement } from './battement.svelte';
import { briques } from './briques.svelte';
import { annulation } from './defaire';
import Etabli from './Etabli.svelte';
import { mesure } from './mesure.svelte';

let pose: { composant: ReturnType<typeof mount>; cible: HTMLElement; rendre: () => void } | null = null;

export const estPose = (): boolean => pose !== null;

/**
 * Sur le Mac, ⌘Z et ⇧⌘Z viennent du menu, pas du clavier de la page : tant que l'établi est posé, ils passent par sa
 * règle (defaire.ts : pendant une proposition, défaire la retire et rien d'autre). Le reste des commandes va à la
 * fenêtre, dessous, comme avant. Rend de quoi lui rendre la main.
 */
function prendreLeMenu(): () => void {
  const dessous = lieux.commande;
  const notre = (commande: string): boolean => {
    // Dans un champ de texte de la fenêtre, ⌘Z défait la frappe : c'est à elle.
    const dansUnChamp = document.activeElement?.matches('input, textarea') ?? false;
    if (!dansUnChamp && commande === 'annuler') annulation.defaire();
    else if (!dansUnChamp && commande === 'refaire') annulation.refaire();
    else return dessous?.(commande) ?? false;
    return true;
  };
  lieux.commande = notre;
  return () => {
    if (lieux.commande === notre) lieux.commande = dessous;
  };
}

/** Pose l'établi sur toute la page ; « nue » : sans aucune section, chaque place dit son nom (les essais du socle). */
export function poserLEtabli(options: { nue?: boolean } = {}): void {
  if (pose !== null) return;
  const cible = document.createElement('div');
  cible.id = 'etabli';
  document.body.append(cible);
  const composant = mount(Etabli, { target: cible, props: { nue: options.nue ?? false } });
  pose = { composant, cible, rendre: prendreLeMenu() };
  // Pour les essais, et pour qui regarde la page de près : ce qu'elle sait, tant qu'elle est posée.
  Object.assign(window, { etabliOuvert: { atelier, etabli, magasin, battement, briques, mesure, annulation } });
}
export function oterLEtabli(): void {
  if (pose === null) return;
  const { composant, cible, rendre } = pose;
  pose = null;
  rendre();
  Object.assign(window, { etabliOuvert: undefined });
  void unmount(composant);
  cible.remove();
}
/** L'ouvre, ou le referme : la commande du menu du Mac. */
export function basculerLEtabli(): void {
  if (pose === null) poserLEtabli();
  else oterLEtabli();
}
