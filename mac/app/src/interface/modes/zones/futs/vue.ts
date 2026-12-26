// Le centre d'un kit contre les planches de la batterie. Elles ne jugent pas (mac/PLAN-BATTERIE.md, « Les noms
// convenus ») : l'écart se relève, et l'écran se regarde.
import type { VueCompo } from '../../vues';

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'FutsDrums',
    planche: 'batterie/Drums',
    etat: { lecture: 5 },
    zones: { 'le centre': { x: 16, y: 66, largeur: 1080, hauteur: 636 } },
  },
  {
    nom: 'FutsGrand',
    planche: 'batterie/DrumsGrand',
    etat: { lecture: 5 },
    zones: { 'le centre': { x: 20, y: 70, largeur: 2114, hauteur: 761 } },
  },
];
