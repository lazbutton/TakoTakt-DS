// Ce que demande une petite onde : le même pour celle qu'on dessine (PetiteOnde.svelte) et celle qu'on prépare d'avance
// (kits/preparer.ts). Une seule différence, et le moteur la calcule deux fois.
import { reglageNomme } from '../../../../gen/registre';
import type { Reglages } from '../../../../modele';

/** Une petite onde se dessine à sa crête : son volume et sa place dans le mixage n'y changent rien. */
const SANS_EFFET = new Set(['fut_couleur.volume', 'fut_couleur.pano', 'fut_couleur.echo', 'fut_couleur.reverbe']);

/** Ce qui fait la forme d'un son, sans le jeu du morceau (couper, la boucle). */
export const formeDuSon = (r: Reglages): Reglages =>
  Object.fromEntries(
    Object.entries(r).filter(
      ([id]) => reglageNomme(id) !== undefined && !id.startsWith('fut_jeu.') && !SANS_EFFET.has(id),
    ),
  );

/** Une colonne par point. */
export const colonnesDe = (largeur: number): number => Math.max(Math.round(largeur), 8);
