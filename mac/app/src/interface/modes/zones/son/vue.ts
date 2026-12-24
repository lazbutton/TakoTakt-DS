// Ce que le panneau du son compare à ses planches : sa colonne, à droite, aux trois tailles de capture. Le morceau
// des planches ne dit pas l'humain de 12 % que montrent leurs panneaux : chaque vue le pose sur la piste choisie.
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

const PORTABLE: ZoneDeVue = { x: 1108, y: 66, largeur: 316, hauteur: 636 };
const MOYEN: ZoneDeVue = { x: 1556, y: 66, largeur: 348, hauteur: 571 };
/** La grille, à gauche : ses coins blancs vont avec les étiquettes du panneau. */
const GRILLE: ZoneDeVue = { x: 16, y: 66, largeur: 1080, hauteur: 636 };
const GRAND: ZoneDeVue = { x: 2148, y: 70, largeur: 392, hauteur: 761 };

const humain =
  (tranche: number) =>
  ({ atelier }: OutilsDeVueCompo): void => {
    atelier.regler({ tranche, rang: 0, id: 'motif.humain' }, 12);
  };

/** Le pas 7 de la mélodie joue plus brillant. */
const verrouDeBrillance = ({ atelier }: OutilsDeVueCompo): void =>
  atelier.faire({ op: 'verrouiller', tranche: 3, pas: 6, cible: 'macro.valeur', valeur: 74 });
/** Les deux contrôleurs branchés, une main sur la première molette du MiniLab. */
const LE_DUO = { apc: true, minilab: true, reperes: true, molettes: [0] } as const;

export const VUES_COMPO: readonly VueCompo[] = [
  { nom: 'Son', planche: 'compo/Compo', poser: humain(4), zones: { 'le son': PORTABLE } },
  {
    nom: 'SonMelodie',
    planche: 'compo/CompoMelodie',
    etat: { piste: 3, pasTenu: { pas: 8, rangee: 1 } },
    poser: humain(3),
    zones: { 'le son, un pas tenu': PORTABLE },
  },
  {
    nom: 'SonReperes',
    planche: 'compo/CompoReperes',
    etat: { piste: 3, pasTenu: { pas: 6, rangee: 3 }, manettes: LE_DUO },
    poser: (o) => {
      humain(3)(o);
      verrouDeBrillance(o);
    },
    zones: { 'le son, un verrou et les repères': PORTABLE, 'la grille, ce que tiennent les pads': GRILLE },
  },
  { nom: 'SonMoyen', planche: 'compo/CompoMoyen', poser: humain(4), zones: { 'le son, à 1920': MOYEN } },
  {
    nom: 'SonGrand',
    planche: 'compo/CompoGrand',
    etat: { pasTenu: { pas: 4, rangee: 0 } },
    poser: humain(4),
    zones: { 'le son, le pas au-dessus du motif': GRAND },
  },
  {
    nom: 'SonGrandMelodie',
    planche: 'compo/CompoGrandMelodie',
    etat: { piste: 3, pasTenu: { pas: 6, rangee: 10 }, manettes: LE_DUO },
    poser: (o) => {
      humain(3)(o);
      verrouDeBrillance(o);
    },
    zones: { 'le son et les repères, à 2560': GRAND },
  },
];
