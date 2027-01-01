// Ce qu'une main tient dans LIVE (S631), et ce qui le lâche. Rien n'en va au morceau. Le pavé est celui de l'iPhone
// (« surface », ../../bras/live/tenus.svelte.ts) ; ici, les huit effets, et de quoi tout rendre.
//
//   prendre('gel')      le tient ; rend de quoi le lâcher
//   toutRendre()        tout, quoi qu'en dise la souris encore appuyée
//   vivre()             tant que LIVE est à l'écran ; rend de quoi le quitter, tout rendu
//
// Ce qui lâche : le bouton levé, où qu'il se lève ; la fenêtre qui perd la main, l'app passée derrière (la souris, qui rend
// alors tout : ../souris.ts) ; un autre lieu, une feuille, un autre morceau, un moteur neuf (ici).
//
// Ce qui est tenu se lit dans « live » : un contrôleur tient les mêmes effets, et l'écran le montre. On ne rend que les siens.
import { untrack } from 'svelte';

import { aUnePiste, BATTERIE } from '../../../modele';
import { EFFETS_TENUS, type EffetTenu } from '../../../modele/manettes/types';
import { knobs } from '../../bras/live/knobs.svelte';
import { surface, suivreKnobs } from '../../bras/live/tenus.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { DOSE_TENUE, live } from '../../etat/live.svelte';
import { magasin } from '../../etat/magasin.svelte';

export { EFFETS_TENUS, type EffetTenu } from '../../../modele/manettes/types';
export const estTenu = (e: EffetTenu): boolean => live.doses[e] > 0;
/** Le roulement fait rouler la caisse de la batterie : sans elle, il n'y a rien à tenir. */
export const sePrend = (e: EffetTenu): boolean => e !== 'roulement' || aUnePiste(atelier.projet, BATTERIE);

/** Les nôtres ; à chaque prise son numéro : celle d'avant ne lâche pas celle d'après. */
const miens = new Map<EffetTenu, number>(); // eslint-disable-line svelte/prefer-svelte-reactivity
let numero = 0;
/** Un geste joué à la main n'attend pas son lot. */
function doser(e: EffetTenu, dose: number): void {
  live.doser(e, dose);
  magasin.presser();
}
export function prendre(e: EffetTenu): () => void {
  const sien = ++numero;
  // Il prend toujours tout ce qui sort. Le pavé a pu viser des bras, ou incliner les bits (CRUSH).
  live.viser(e, null);
  if (e === 'bits') for (const axe of ['x', 'y'] as const) live.incliner(e, axe, 0);
  miens.set(e, sien);
  doser(e, DOSE_TENUE);
  return () => {
    if (miens.get(e) !== sien) return;
    miens.delete(e);
    doser(e, 0);
  };
}
export function toutRendre(): void {
  for (const e of [...miens.keys()]) doser(e, 0);
  miens.clear();
  surface.lacher();
  knobs.finir();
}

/** Celui que montre le dessin : le dernier pris, d'où qu'il vienne ; null : aucun. */
export const lePris = (): EffetTenu | null => live.tenus.findLast((e) => EFFETS_TENUS.includes(e)) ?? null;

export function vivre(): () => void {
  // Un autre morceau, ou le même redonné en entier à un moteur neuf : ce qu'on tenait n'est plus de celui-là.
  const finir = magasin.suivreEnvois((m) => {
    if (m.type === 'projet_debut') queueMicrotask(toutRendre);
  });
  // KNOBS resté choisi : revenir à LIVE, c'est l'ouvrir de nouveau.
  const finKnobs = suivreKnobs();
  const fin = $effect.root(() => {
    $effect(() => {
      void magasin.moteur;
      untrack(() => surface.chauffer());
    });
  });
  return () => {
    finir();
    finKnobs();
    fin();
    toutRendre();
    surface.ranger();
  };
}
