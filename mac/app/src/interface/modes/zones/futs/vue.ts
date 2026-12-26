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
  {
    nom: 'FutsMixage',
    planche: 'batterie/DrumsMixer',
    etat: { lecture: 5, tiroir: 'mixage', futs: { mixage: true } },
    zones: { 'le tiroir': { x: 16, y: 310, largeur: 1408, hauteur: 574 } },
  },
  {
    nom: 'FutsMixageGrand',
    planche: 'batterie/DrumsGrand',
    etat: { lecture: 5, futs: { mixage: true } },
    zones: { 'la bande': { x: 20, y: 845, largeur: 2520, hauteur: 575 } },
  },
  // La loupe quand le kit ne joue pas ce qui est écrit : des frappes ajoutées, tues, et le fill de la quatrième mesure.
  {
    nom: 'FutsEnergie',
    planche: 'batterie/DrumsEnergy',
    etat: { lecture: null, mesure: 3, futs: { choisi: 1 } },
    zones: { 'le centre': { x: 16, y: 66, largeur: 1080, hauteur: 636 } },
    poser: ({ atelier, dire }) => {
      const regler = (id: 'motif.energie' | 'motif.relance', valeur: number): void =>
        atelier.regler({ tranche: atelier.piste, rang: 0, id }, valeur);
      regler('motif.energie', 30);
      regler('motif.relance', 1);
      // « Drop », sa quatrième mesure : 4.4.2.
      const ou = { mesure: 3, temps: 3, pas: 1, pas_morceau: 61, accord: 0, mesure_scene: 3 };
      dire([{ type: 'position', lecture: 1, ...ou, scene: 2, scene_suivante: 255, tempo: 170 }]);
    },
  },
];
