// Un nom tapé au clavier du téléphone. Le champ se pose et prend la main dans le geste même, sinon WebKit ne sort pas son
// clavier : un doigt se lève, « faire » a lieu, le champ est là avant que l'événement finisse. Certains iOS n'accordent le
// clavier qu'au « click » qui suit : on le lui redonne alors, dans ce geste-là.
import { flushSync, mount, unmount } from 'svelte';

import type { Nommable } from '../../../modele';
import { plume } from '../../etabli/sections/song/plume.svelte';
import Saisie from './Saisie.svelte';

let ouverte = false;
/** « finir » : le nom tapé ; rien n'est appelé s'il n'a pas changé. */
export function taperUnNom(titre: string, nom: string, finir: (nom: string) => void): void {
  if (ouverte) return;
  ouverte = true;
  const cible = document.createElement('div');
  document.body.append(cible);
  const encore = (): void => cible.querySelector('input')?.focus();
  window.addEventListener('click', encore, { capture: true, once: true });
  const composant = mount(Saisie, {
    target: cible,
    props: {
      titre,
      nom,
      finir: (tape: string | null) => {
        ouverte = false;
        window.removeEventListener('click', encore, { capture: true });
        void unmount(composant);
        cible.remove();
        if (tape !== null) finir(tape);
      },
    },
  });
  flushSync();
}
/** Nomme cela : le morceau (son fichier change de nom), une scène, une piste. Une annulation, sauf pour le fichier. */
export const nommer = (titre: string, nom: string, cible: Nommable): void =>
  taperUnNom(titre, nom, (tape) => plume.taper(cible, tape));
