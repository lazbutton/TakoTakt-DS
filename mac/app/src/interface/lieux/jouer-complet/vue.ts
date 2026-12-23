// Ce que Jouer complet compare à sa planche : le déroulé, la matrice et ses scènes, les faders, et à droite « En ce
// moment », la scène choisie, le live.
import type { OutilsDeVue, VueGrille, ZoneDeVue } from '../../fenetre/vues';

/** Les diodes de la planche : les cinq pistes, puis les huit fûts. Une colonne coupée n'en a pas. */
const NIVEAUX = [0.46, 0.62, 0.5, 0.34, 0.7, 0.66, 0.5, 0.38, 0.2, 0.42, 0, 0.3, 0];
/** La place des volumes des fûts (−3, −6,5, −9, −12, −8, −14, −16, −20 dB) sur leur course, qui est ici en %. */
const VOLUMES_DES_FUTS = [74.5, 64.7, 58, 50, 60.7, 46.3, 42.7, 35.3];
/** Tom et Ride sont coupés sur la planche. */
const COUPES = [5, 7];
/** Ce que jouent les fûts 4 à 8 dans les six scènes de la planche (SCENES13), que le morceau des maquettes ne dit pas. */
const FUTS_DES_SCENES = [
  [0, 0, 0, 1, 0],
  [0, 1, 0, 1, 0],
  [1, 1, 1, 1, 1],
  [1, 0, 0, 1, 0],
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
] as const;
const SCENES_DES_FUTS = ['scene.fut4', 'scene.fut5', 'scene.fut6', 'scene.fut7', 'scene.fut8'] as const;
/** L'inverse de placeDuNiveau : une place sur les diodes, en dB. */
const enDb = (place: number): number => -48 + 48 * place;

/** Le Refrain à sa troisième mesure, le Pont ensuite (et choisi, de ce fait). */
async function poser({ atelier, dire, souffler }: OutilsDeVue): Promise<void> {
  VOLUMES_DES_FUTS.forEach((v, rang) => atelier.regler({ tranche: 4, rang, id: 'fut_couleur.volume' }, v));
  COUPES.forEach((rang) => atelier.regler({ tranche: 4, rang, id: 'fut_jeu.muet' }, 1));
  FUTS_DES_SCENES.forEach((cases, rang) =>
    cases.forEach((v, i) => {
      const id = SCENES_DES_FUTS[i];
      if (id !== undefined) atelier.regler({ tranche: 255, rang, id }, v);
    }),
  );
  dire([
    { type: 'jouent', pistes: [1, 1, 1, 1, 1], futs: [1, 1, 1, 1, 1, 0, 1, 0] },
    {
      type: 'deroule',
      lecture: 1,
      fini: 0,
      scene: 2,
      mesure: 2,
      mesures: 16,
      // La planche remplit la barre jusqu'à la fin de la troisième mesure.
      pas_scene: 48,
      suivante: 3,
      demandee: 0,
      reste: 14,
    },
  ]);
  const niveaux = (general: readonly [number, number]): void => {
    const voie = (g: number, d = g) => ({ crete_g: enDb(g), crete_d: enDb(d), rms_g: -200, rms_d: -200 });
    dire([
      {
        type: 'niveaux',
        tranches: [...NIVEAUX.slice(0, 5).map((v) => voie(v)), voie(0), voie(0), voie(...general)],
        futs: NIVEAUX.slice(5).map(enDb),
        intensite: -14,
        intensite_morceau: -14,
        vraie_crete: -0.8,
      },
    ]);
  };
  // La crête d'abord, puis le niveau, qui redescend.
  niveaux([0.9, 0.86]);
  await souffler();
  niveaux([0.74, 0.7]);
  for (let k = 0; k < 10; k++) await souffler();
}

/** Les doses de la planche. Un vue.ts n'importe que des types : elles se posent par les éléments eux-mêmes. */
async function doser(o: OutilsDeVue): Promise<void> {
  await poser(o);
  const fader = (effet: string): HTMLElement | null => document.querySelector(`[data-effet=${effet}] [role=slider]`);
  const touche = (e: Element | null, key: string, shiftKey = false): void =>
    void e?.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
  for (let k = 0; k < 38; k++) touche(fader('echo'), 'ArrowUp', true);
  for (let k = 0; k < 12; k++) touche(fader('reverbe'), 'ArrowUp', true);
  touche(document.querySelector('button[data-effet=hachoir]'), 'Enter');
  await o.souffler();
}

const ZONES: Readonly<Record<string, ZoneDeVue>> = {
  'le déroulé': { x: 16, y: 66, largeur: 1132, hauteur: 92 },
  'la matrice': {
    x: 16,
    y: 160,
    largeur: 908,
    hauteur: 396,
    permis: 0.02,
    raison:
      'Tom et Ride sont coupés (les faders le disent) : leurs têtes et leur pad de la scène qui joue sont éteints, ' +
      'la planche les dessine allumés ; les modèles des fûts sont ceux du kit Néon qui joue',
  },
  'les scènes': { x: 924, y: 160, largeur: 224, hauteur: 396 },
  'les faders': { x: 16, y: 628, largeur: 908, hauteur: 256 },
  'le général': {
    x: 924,
    y: 628,
    largeur: 224,
    hauteur: 256,
    permis: 0.015,
    raison:
      'celui de Jouer, resserré : il écrit « 0,0 dB » puis « crête −0,8 », la planche « 0,0 » puis « crête −0,8 dB »',
  },
  'en ce moment': { x: 1160, y: 66, largeur: 264, hauteur: 141 },
  'la scène choisie': { x: 1160, y: 219, largeur: 264, hauteur: 184 },
  'le live': { x: 1160, y: 406, largeur: 264, hauteur: 330 },
  'sous le live': { x: 1160, y: 742, largeur: 264, hauteur: 142 },
};

export const VUES: readonly VueGrille[] = [
  {
    nom: 'JouerComplet',
    planche: 'grille/JouerComplet',
    etat: {
      lieu: 'jouer',
      mode: 'complet',
      lecture: 33,
      manettes: { apc: true, minilab: true, lies: true, reperes: true },
    },
    poser: doser,
    zones: ZONES,
  },
];
