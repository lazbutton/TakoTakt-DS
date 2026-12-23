// Ce que Composer compare à ses planches : l'éditeur de chacune des cinq pistes, et la grille quand l'APC est branché.
import type { OutilsDeVue, VueGrille, ZoneDeVue } from '../../fenetre/vues';

const EDITEUR: ZoneDeVue = { x: 16, y: 340, largeur: 1408, hauteur: 428 };
/** De quoi mener la page dans un essai (essais/app/grille-composer.test.ts) : l'atelier, les lieux, le faux moteur. */
const donner = (o: OutilsDeVue): void => void Object.assign(globalThis, { outils: o });

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Composer',
    planche: 'grille/Main',
    etat: { piste: 4, pasTenu: { pas: 4, rangee: 0 } },
    poser: donner,
    zones: { 'la batterie': EDITEUR },
  },
  {
    nom: 'ComposerMelodie',
    planche: 'grille/ComposerMelodie',
    etat: { piste: 3, pasTenu: { pas: 8, rangee: 1 } },
    zones: { 'la mélodie': EDITEUR },
  },
  {
    nom: 'ComposerBasse',
    planche: 'grille/ComposerBasse',
    etat: { piste: 1, pasTenu: { pas: 8, rangee: 5 } },
    zones: { 'la basse': EDITEUR },
  },
  {
    nom: 'ComposerArpege',
    planche: 'grille/ComposerArpege',
    etat: { piste: 2, pasTenu: { pas: 4, rangee: 3 } },
    zones: {
      'l’arpège, jusqu’au pas 8': { x: 16, y: 340, largeur: 590, hauteur: 428 },
      'l’accord et les outils': { x: 606, y: 340, largeur: 818, hauteur: 78 },
      'le panneau de l’arpège': { x: 1112, y: 340, largeur: 312, hauteur: 428 },
      'l’arpège, du pas 9 au 16': {
        x: 606,
        y: 418,
        largeur: 506,
        hauteur: 350,
        permis: 0.15,
        raison:
          'la planche compte une marche par pas ; le moteur, comme la DS, n’avance que sur les pas qui jouent : après ' +
          'le silence du pas 8, chaque note est une marche plus bas que sur la planche',
      },
    },
  },
  {
    nom: 'ComposerAccords',
    planche: 'grille/ComposerAccords',
    etat: { piste: 0, pasTenu: { pas: 10, rangee: 0 } },
    // La planche égrène de 20 ms ; le morceau, lui, plaque ses accords d'un coup.
    poser: ({ atelier }) => atelier.regler({ tranche: 0, rang: 0, id: 'motif.egrenage' }, 20),
    zones: { 'les accords': EDITEUR },
  },
  {
    nom: 'ComposerReperes',
    planche: 'grille/ComposerDuo',
    etat: { piste: 3, pasTenu: { pas: 6, rangee: 3 }, manettes: { apc: true, minilab: true, reperes: true } },
    zones: { 'la mélodie, le duo branché': EDITEUR },
  },
];
