// Ce que la fenêtre elle-même compare à ses maquettes : la barre, la boucle et le dock, dans sept états. Les lieux
// et les feuilles ont leur propre vue.ts ; celui-ci est aussi leur exemple.
import type { VueGrille, ZoneDeVue } from './vues';

// Sans les trois feux de la fenêtre, que macOS dessine et qu'une capture n'a pas.
const BARRE: ZoneDeVue = { x: 76, y: 0, largeur: 1364, hauteur: 53 };
const BOUCLE: ZoneDeVue = { x: 16, y: 66, largeur: 1408, hauteur: 262 };
const BOUCLE_COMPLETE: ZoneDeVue = { x: 16, y: 66, largeur: 1408, hauteur: 214 };
const DOCK: ZoneDeVue = { x: 16, y: 780, largeur: 1408, hauteur: 104 };

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Socle',
    planche: 'grille/Main',
    etat: { piste: 4 },
    zones: { 'la barre': BARRE, 'la boucle': BOUCLE, 'le dock': DOCK },
  },
  {
    nom: 'SocleMelodie',
    planche: 'grille/ComposerMelodie',
    etat: { piste: 3 },
    zones: { 'la boucle, la mélodie choisie': BOUCLE, 'le dock de la mélodie': DOCK },
  },
  {
    nom: 'SocleAccord',
    planche: 'grille/Accord',
    etat: { piste: 0, accord: 1, mesure: 2, lecture: 36 },
    zones: { 'la barre, à la mesure 3': BARRE, 'la boucle, un accord choisi': BOUCLE, 'le dock des accords': DOCK },
  },
  {
    nom: 'SocleComplet',
    planche: 'grille/ComposerComplet',
    etat: { mode: 'complet', piste: 3, manettes: { apc: true, minilab: true } },
    zones: { 'la barre, en complet': BARRE, 'la boucle, en complet': BOUCLE_COMPLETE, 'le dock, en complet': DOCK },
  },
  {
    nom: 'SocleJouer',
    planche: 'grille/Jouer',
    // « 3.1.2 » : hors de Composer, la mesure est celle du morceau, pas celle de la boucle.
    etat: { lieu: 'jouer', lecture: 33 },
    zones: { 'la barre, à Jouer': BARRE },
  },
  {
    nom: 'SocleSculpter',
    planche: 'grille/Sculpter',
    etat: { lieu: 'sculpter', mode: 'complet', piste: 3, manettes: { apc: true, minilab: true } },
    zones: { 'la barre, à Sculpter': BARRE },
  },
  {
    nom: 'SocleDuo',
    planche: 'grille/ComposerDuo',
    etat: { piste: 3, manettes: { apc: true, minilab: true, reperes: true } },
    zones: {
      'la barre, le duo branché': { x: 900, y: 0, largeur: 540, hauteur: 53 },
      'le dock, ce que tient le MiniLab': { x: 16, y: 772, largeur: 1408, hauteur: 112 },
    },
  },
];
