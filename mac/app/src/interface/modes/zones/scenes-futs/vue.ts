// Le Live des fûts contre sa planche. Elle ne juge pas : l'écart se relève, l'écran se regarde.
import type { VueCompo } from '../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'FutsLive',
    planche: 'batterie/DrumsLive',
    etat: { mode: 'live', futs: { scenes: true, panneau: true } },
    zones: {
      'les scènes': { x: 16, y: 66, largeur: 1080, hauteur: 636 },
      'le live': { x: 1108, y: 66, largeur: 316, hauteur: 636 },
    },
  },
];
