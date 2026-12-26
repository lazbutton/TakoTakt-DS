// Les kits en huit par huit contre leur planche. Elle ne juge pas : l'écart se relève, l'écran se regarde.
import type { VueCompo } from '../../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'FutsKits',
    planche: 'batterie/DrumsKits',
    etat: { futs: { vue: 'kits', onglet: 'kit' } },
    zones: { 'le centre': { x: 16, y: 66, largeur: 1080, hauteur: 636 } },
  },
];
