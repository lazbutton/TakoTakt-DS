// Ce que Jouer compare à ses planches : la matrice et les scènes, les faders, « En ce moment », le live, le morceau.
import type { OutilsDeVue, VueGrille, ZoneDeVue } from '../../fenetre/vues';

const NIVEAUX = [0.46, 0.62, 0.5, 0.34, 0.7, 0.66, 0.5, 0.38];
/** La place des trois fûts des maquettes (−3, −6,5 et −9 dB) sur leur course, qui est ici en %. */
const VOLUMES_DES_FUTS = [74.5, 64.7, 58];
/** L'inverse de placeDuNiveau : une place sur les diodes, en dB. */
const enDb = (place: number): number => -48 + 48 * place;

/** Le Refrain à sa troisième mesure, le Pont ensuite, le Hachoir tenu, l'Écho et la Réverbe du live dosés. */
async function poser({ atelier, dire, souffler }: OutilsDeVue): Promise<void> {
  VOLUMES_DES_FUTS.forEach((v, rang) => atelier.regler({ tranche: 4, rang, id: 'fut_couleur.volume' }, v));
  dire([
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
        futs: [...NIVEAUX.slice(5), 0, 0, 0, 0, 0].map(enDb),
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
  'la matrice': { x: 16, y: 66, largeur: 880, hauteur: 460 },
  'les scènes': { x: 896, y: 66, largeur: 252, hauteur: 460 },
  'les faders': { x: 16, y: 590, largeur: 880, hauteur: 294 },
  'le général': { x: 896, y: 590, largeur: 252, hauteur: 294 },
  'en ce moment': { x: 1160, y: 66, largeur: 264, hauteur: 245 },
  'le live': { x: 1160, y: 312, largeur: 264, hauteur: 338 },
  'le morceau': { x: 1160, y: 661, largeur: 264, hauteur: 223 },
};

export const VUES: readonly VueGrille[] = [
  { nom: 'Jouer', planche: 'grille/Jouer', etat: { lieu: 'jouer', lecture: 33 }, poser: doser, zones: ZONES },
  {
    nom: 'JouerReperes',
    planche: 'grille/JouerDuo',
    etat: { lieu: 'jouer', lecture: 33, manettes: { apc: true, minilab: true, reperes: true } },
    poser: doser,
    zones: ZONES,
  },
];
