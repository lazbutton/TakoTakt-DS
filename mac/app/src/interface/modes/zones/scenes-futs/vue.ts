// Le Live des fûts contre sa planche : elle ne juge pas (mac/PLAN-BATTERIE.md, « Les noms convenus »), l'écart se relève.
import type { VueCompo } from '../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'FutsLive',
    planche: 'batterie/DrumsLive',
    etat: { mode: 'live', lecture: 5, futs: { scenes: true, panneau: true } },
    zones: {
      'le centre': { x: 16, y: 66, largeur: 1080, hauteur: 636 },
      'le panneau': { x: 1108, y: 66, largeur: 316, hauteur: 636 },
    },
  },
];
