// Ce que le panneau du son compare à ses planches : sa colonne, à droite, aux trois tailles de capture. Le morceau
// des planches ne dit pas l'humain de 12 % que montrent leurs panneaux : chaque vue le pose sur la piste choisie.
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

const PORTABLE: ZoneDeVue = { x: 1108, y: 66, largeur: 316, hauteur: 636 };
const MOYEN: ZoneDeVue = { x: 1556, y: 66, largeur: 348, hauteur: 571 };
const GRAND: ZoneDeVue = { x: 2148, y: 70, largeur: 392, hauteur: 761 };

const humain =
  (tranche: number) =>
  ({ atelier }: OutilsDeVueCompo): void => {
    atelier.regler({ tranche, rang: 0, id: 'motif.humain' }, 12);
  };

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
    etat: { piste: 3, pasTenu: { pas: 6, rangee: 3 }, manettes: { apc: true, minilab: true, reperes: true } },
    poser: (o) => {
      humain(3)(o);
      o.atelier.faire({ op: 'verrouiller', tranche: 3, pas: 6, cible: 'macro.valeur', valeur: 74 });
    },
    zones: {
      'le son, un verrou et les repères': {
        ...PORTABLE,
        permis: 0.045,
        raison:
          'la planche a les étiquettes « MiniLab », les deux cadres et la molette 1 tenue : des repères des ' +
          'contrôleurs, que S111 branche ; la place est laissée',
      },
    },
  },
  { nom: 'SonMoyen', planche: 'compo/CompoMoyen', poser: humain(4), zones: { 'le son, à 1920': MOYEN } },
  {
    nom: 'SonGrand',
    planche: 'compo/CompoGrand',
    etat: { pasTenu: { pas: 4, rangee: 0 } },
    poser: humain(4),
    zones: { 'le son, le pas au-dessus du motif': GRAND },
  },
];
