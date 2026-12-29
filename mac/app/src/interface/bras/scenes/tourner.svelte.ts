// LOOP, en LIVE : rester sur la scène qui joue, jusqu'à ce qu'on en lance une autre ou qu'on l'éteigne. C'est la loi de
// l'établi (etabli/boucle.svelte.ts) : la scène se relance à sa dernière mesure. L'app passée derrière, le moteur la tient
// lui-même (etabli/vie.svelte.ts).
import { partieQuiTourne } from '../../etabli/boucle.svelte';

let suivi = false;
/** Suit la lecture tant que l'app vit, téléphone tourné ou non ; l'établi ouvert le fait déjà, et une scène demandée deux
 * fois s'annulerait. */
function suivre(): void {
  if (suivi) return;
  suivi = true;
  $effect.root(() => {
    $effect(() => {
      if (partieQuiTourne.oui && document.querySelector('.etabli-page') === null) partieQuiTourne.tenir();
    });
  });
}
export function tourner(): void {
  suivre();
  partieQuiTourne.basculer();
}
