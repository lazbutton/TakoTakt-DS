// Ce que les vues demandent au moteur : tenu tant qu'au moins une le dessine, rendu peu après la dernière. Une zone qui se refait
// la lâche et la reprend dans la même image : on attend donc un peu avant de la rendre, sans rien redire au moteur.
import { atelier } from '../../../etat/atelier.svelte';
import type { Regard } from '../../../etat/regards.svelte';

/** En millisecondes : plus qu'une image, moins qu'un regard. */
export const GARDE = 300;

interface Tenue {
  combien: number;
  rendre: (() => void) | null;
  fin: ReturnType<typeof setTimeout> | null;
}
const tenues = new Map<string, Tenue>();

/** Rend de quoi lâcher. */
export function tenir(r: Regard): () => void {
  const cle = `${r.sondes ?? ''} ${r.effets ?? ''}`;
  let t = tenues.get(cle);
  if (t === undefined) {
    const neuve: Tenue = { combien: 0, rendre: null, fin: null };
    t = neuve;
    tenues.set(cle, neuve);
    // Pas pendant le dessin : demander efface ce qu'on avait, et une zone qui dessine n'écrit rien.
    queueMicrotask(() => (neuve.rendre = atelier.regards.ajouter(r)));
  }
  const la = t;
  la.combien++;
  if (la.fin !== null) clearTimeout(la.fin);
  la.fin = null;
  return () => {
    if (--la.combien > 0) return;
    la.fin = setTimeout(() => {
      tenues.delete(cle);
      la.rendre?.();
    }, GARDE);
  };
}
