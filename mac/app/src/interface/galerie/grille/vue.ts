// La planche du système (grille/Systeme) : les éléments neufs de composants/grille/, à leur place (Systeme.svelte).
import type { VueGrille } from '../../fenetre/vues';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Systeme',
    planche: 'grille/Systeme',
    hauteur: 1300,
    zones: {
      'le pad, dans ses dix états': { x: 50, y: 722, largeur: 900, hauteur: 72 },
      'la molette, le petit fader, le fader du live': { x: 50, y: 862, largeur: 270, hauteur: 126 },
      'les boutons, les segments, les pastilles': { x: 336, y: 880, largeur: 350, hauteur: 88 },
      'les étiquettes, le repère': { x: 700, y: 872, largeur: 400, hauteur: 84 },
    },
  },
];
