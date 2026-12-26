// Le panneau d'un kit contre les planches de la batterie. Elles ne jugent pas : l'écart se relève, l'écran se regarde.
import type { VueCompo } from '../../vues';

const PANNEAU = { x: 1108, y: 66, largeur: 316, hauteur: 636 };

export const VUES_COMPO: readonly VueCompo[] = [
  { nom: 'FutPanneau', planche: 'batterie/Drums', etat: { lecture: 5 }, zones: { 'le panneau': PANNEAU } },
  {
    nom: 'FutFrappe',
    planche: 'batterie/DrumsHit',
    etat: { futs: { choisi: 5 }, pasTenu: { pas: 10, rangee: 5 } },
    zones: { 'le panneau': PANNEAU },
  },
  {
    nom: 'FutDuo',
    planche: 'batterie/Drums',
    etat: { lecture: 5, manettes: { minilab: true, reperes: true, molettesAuFut: true, molettes: [5] } },
    zones: { 'le panneau': PANNEAU },
  },
  {
    nom: 'FutKit',
    planche: 'batterie/DrumsKits',
    etat: { futs: { onglet: 'kit' } },
    zones: { 'le panneau': PANNEAU },
  },
];
