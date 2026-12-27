// La boucle d'image : une seule pour toute l'interface. Un dessin demande à être refait
// (« demander ») ; tous ceux qui l'ont demandé se refont ensemble à l'image suivante, une fois
// chacun. Quand personne ne demande rien, rien ne tourne.
//
// Ce qui change à chaque image (les niveaux qui arrivent du moteur, une lecture qui avance) se suit
// par « suivre » : c'est appelé avant les dessins de la même image, et ce que Svelte en déduit est
// appliqué aussitôt. Il n'y a donc jamais une image de retard.
import { flushSync } from 'svelte';

export type Suiveur = (instant: number) => void;

const aRefaire = new Set<() => void>();
const suiveurs = new Set<Suiveur>();
let demandee = false;

/** Ce que la boucle a fait depuis le début : les essais comptent les images, jamais les secondes. */
export const compte = { images: 0, dessins: 0 };

function reveiller(): void {
  if (demandee) return;
  demandee = true;
  requestAnimationFrame(image);
}

function image(instant: number): void {
  demandee = false;
  compte.images++;
  if (suiveurs.size > 0) {
    for (const f of [...suiveurs]) f(instant);
    flushSync();
  }
  const lot = [...aRefaire];
  aRefaire.clear();
  for (const dessin of lot) {
    dessin();
    compte.dessins++;
  }
  if (suiveurs.size > 0 || aRefaire.size > 0) reveiller();
}

/** Refait ce dessin à la prochaine image (une seule fois, même demandé dix). */
export function demander(dessin: () => void): void {
  aRefaire.add(dessin);
  reveiller();
}

/** Ce dessin n'existe plus. */
export function oublier(dessin: () => void): void {
  aRefaire.delete(dessin);
}

/** Appelle f à chaque image, avant les dessins ; rend de quoi arrêter. */
export function suivre(f: Suiveur): () => void {
  suiveurs.add(f);
  reveiller();
  return () => suiveurs.delete(f);
}
