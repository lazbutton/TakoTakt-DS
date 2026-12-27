// Shape contre sa planche. Elle ne juge pas : l'écart se relève, et l'écran se regarde.
import type { VueCompo } from '../../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'FutsShape',
    planche: 'batterie/DrumsShape',
    etat: { lecture: 5, futs: { vue: 'forme' } },
    zones: { 'le centre': { x: 16, y: 66, largeur: 1080, hauteur: 636 } },
  },
];
