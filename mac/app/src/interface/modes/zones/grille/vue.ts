// Ce que la grille de Compo compare à ses planches : sa zone entière, aux trois tailles.
import type { IdReglage } from '../../../../gen/registre';
import type { Pas } from '../../../../modele';
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

const PORTABLE: ZoneDeVue = { x: 16, y: 66, largeur: 1080, hauteur: 636 };
const MOYEN: ZoneDeVue = { x: 16, y: 66, largeur: 1528, hauteur: 571 };
const GRAND: ZoneDeVue = { x: 20, y: 70, largeur: 2114, hauteur: 761 };

const MELODIE = 3;
/** La tranche de la sixième piste, « Acide ». */
const ACIDE = 8;
/** B3, et les sept notes de B majeur au-dessus. */
const B3 = 71;
const GAMME = [0, 2, 4, 5, 7, 9, 11];
const [FORT, MOYENNE] = [100, 72];
/** Une note des planches : son pas, sa rangée comptée du bas depuis B3, sa durée, sa force. */
type Note = readonly [pas: number, rangee: number, duree: number, force: number];

const enPas = ([, rangee, duree, force]: Note): Pas => ({
  reglages: {
    'pas.actif': 1,
    'pas.note': B3 + 12 * Math.floor(rangee / 7) + (GAMME[rangee % 7] ?? 0),
    'pas.duree': duree,
    'pas.velocite': force,
  } satisfies Partial<Record<IdReglage, number>>,
  verrous: {},
});
const VIDE: Pas = { reglages: {}, verrous: {} };
/** Ces notes à la place des pas « de » à « a » de la mélodie. */
function poserLesNotes({ atelier }: OutilsDeVueCompo, de: number, a: number, notes: readonly Note[]): void {
  const pas = Array.from({ length: a - de }, (_, i) => {
    const n = notes.find(([k]) => k === de + i);
    return n === undefined ? VIDE : enPas(n);
  });
  atelier.faire({ op: 'poser_pas', tranche: MELODIE, rang: de, pas });
}

/** « melodie_deux_octaves » : la deuxième mesure monte. */
const QUI_MONTE: readonly Note[] = [
  [16, 7, 2, FORT],
  [19, 8, 1, MOYENNE],
  [22, 9, 2, FORT],
  [24, 11, 5, FORT],
  [30, 7, 2, MOYENNE],
];

export const VUES_COMPO: readonly VueCompo[] = [
  { nom: 'Grille', planche: 'compo/Compo', zones: { 'la batterie': PORTABLE } },
  {
    nom: 'GrilleMelodie',
    planche: 'compo/CompoMelodie',
    etat: { piste: MELODIE, pasTenu: { pas: 8, rangee: 1 } },
    zones: { 'la mélodie, un pas tenu': PORTABLE },
  },
  {
    nom: 'GrilleQuatre',
    planche: 'compo/CompoQuatre',
    etat: { piste: ACIDE, voir: 4 },
    zones: { 'la sixième piste, les quatre mesures en rouleau': PORTABLE },
  },
  { nom: 'GrilleMoyen', planche: 'compo/CompoMoyen', zones: { 'deux mesures, à 1920': MOYEN } },
  {
    nom: 'GrilleGrand',
    planche: 'compo/CompoGrand',
    etat: { pasTenu: { pas: 4, rangee: 0 } },
    zones: { 'deux mesures et la force, à 2560': GRAND },
  },
  {
    nom: 'GrilleGrandMelodie',
    planche: 'compo/CompoGrandMelodie',
    etat: { piste: MELODIE, pasTenu: { pas: 6, rangee: 10 }, manettes: { apc: true, minilab: true, reperes: true } },
    poser: (o) => {
      poserLesNotes(o, 16, 32, QUI_MONTE);
      o.atelier.faire({ op: 'verrouiller', tranche: MELODIE, pas: 6, cible: 'macro.valeur', valeur: 74 });
    },
    zones: { 'une mélodie sur deux octaves, à 2560': GRAND },
  },
  {
    nom: 'GrilleGrandQuatre',
    planche: 'compo/CompoGrandQuatre',
    etat: { voir: 4 },
    zones: { 'quatre mesures en pads, à 2560': GRAND },
  },
];
