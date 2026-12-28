// Poser l'établi dans une page : seul (la page d'une coque), ou par-dessus la fenêtre du Mac (View › Pocket layout),
// qui reste dessous telle quelle, avec son morceau. Rien ne se recharge : c'est le même atelier, le même projet.
import './etabli.css';

import { mount, unmount } from 'svelte';

import Etabli from './Etabli.svelte';

let pose: { composant: ReturnType<typeof mount>; cible: HTMLElement } | null = null;

export const estPose = (): boolean => pose !== null;

/** Pose l'établi sur toute la page ; « essai » : les sections d'essai tiennent la place de celles qui manquent. */
export function poserLEtabli(options: { essai?: boolean } = {}): void {
  if (pose !== null) return;
  const cible = document.createElement('div');
  cible.id = 'etabli';
  document.body.append(cible);
  pose = { composant: mount(Etabli, { target: cible, props: { essai: options.essai ?? true } }), cible };
}
export function oterLEtabli(): void {
  if (pose === null) return;
  const { composant, cible } = pose;
  pose = null;
  void unmount(composant);
  cible.remove();
}
/** L'ouvre, ou le referme : la commande du menu du Mac. */
export function basculerLEtabli(): void {
  if (pose === null) poserLEtabli();
  else oterLEtabli();
}
