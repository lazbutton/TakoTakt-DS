// Ce que la bande des pistes compare à ses planches : sa zone entière, en Compo ; une piste coupée et une autre écoutée
// seule ; « Nouvelle piste » et sa place ; le menu d'une place.
import type { MessageDuMoteur } from '../../../../pont/api';
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

const BANDE: ZoneDeVue = { x: 16, y: 714, largeur: 1408, hauteur: 170 };
const ACIDE = 8;

/** L'inverse de placeDuNiveau (etat/niveaux.svelte.ts) : une place sur les diodes, en dB. */
const enDb = (place: number): number => (place - 1) * 48;
const niveau = (gauche: number, droite = gauche) => ({
  crete_g: enDb(gauche),
  crete_d: enDb(droite),
  rms_g: enDb(gauche),
  rms_d: enDb(droite),
});
/** Les niveaux des planches (« niveau » de donnees.json), par tranche, puis ceux de la sixième piste. */
const lesNiveaux = (general: ReturnType<typeof niveau>): MessageDuMoteur[] => [
  {
    type: 'niveaux',
    tranches: [...[0.46, 0.62, 0.5, 0.34, 0.7].map((n) => niveau(n)), niveau(0), niveau(0), general],
    futs: [],
    intensite: -14,
    intensite_morceau: -14,
    vraie_crete: -0.8,
  },
  { type: 'niveaux_suite', premiere: 8, tranches: [niveau(0.55), niveau(0), niveau(0)] },
];
/** La lecture passe dans la troisième scène (« Refrain »). */
const auRefrain: MessageDuMoteur = {
  type: 'position',
  lecture: 1,
  mesure: 0,
  temps: 2,
  pas: 0,
  pas_morceau: 8,
  accord: 0,
  scene: 2,
  scene_suivante: 255,
  mesure_scene: 0,
  tempo: 124,
};

/** Le moteur dit la scène et les niveaux ; le général a touché −0,8 avant de redescendre. */
async function jouer({ dire, souffler }: OutilsDeVueCompo): Promise<void> {
  dire([auRefrain, ...lesNiveaux({ crete_g: -0.8, crete_d: -0.8, rms_g: -0.8, rms_d: -0.8 })]);
  await souffler();
  dire(lesNiveaux(niveau(0.78, 0.72)));
  // La descente : 13 dB à 40 dB par seconde.
  for (let i = 0; i < 10; i++) await souffler();
}

export const VUES_COMPO: readonly VueCompo[] = [
  { nom: 'Pistes', planche: 'compo/Compo', poser: jouer, zones: { 'la bande des pistes': BANDE } },
  {
    nom: 'PistesCouper',
    planche: 'compo/CompoCouper',
    poser: async (o) => {
      o.atelier.regler({ tranche: 0, rang: 0, id: 'tranche.muet' }, 1);
      o.atelier.regler({ tranche: 1, rang: 0, id: 'tranche.solo' }, 1);
      await jouer(o);
    },
    zones: { 'la bande, une coupée, une seule': BANDE },
  },
  {
    nom: 'PistesMenu',
    planche: 'compo/CompoMenu',
    etat: { piste: ACIDE, voir: 4 },
    poser: async (o) => {
      await jouer(o);
      document
        .querySelector('[data-place="6"] .choisir')
        ?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await o.souffler();
    },
    zones: {
      'le menu de la place 6': {
        x: 769,
        y: 470,
        largeur: 252,
        hauteur: 290,
        permis: 0.015,
        raison:
          'la dernière piste ne va pas plus à droite : l’entrée est grisée ; et le cadre blanc du nom et son curseur ' +
          'ne se dessinent que dans une fenêtre qui a le focus, ce que la galerie cachée n’a pas',
      },
      'la bande, derrière lui': { x: 16, y: 760, largeur: 1408, hauteur: 124 },
    },
  },
  {
    nom: 'PistesReperes',
    planche: 'compo/CompoReperes',
    etat: { piste: 3, manettes: { apc: true, minilab: true, reperes: true } },
    poser: jouer,
    zones: { 'la bande, ce que tient l’APC': { ...BANDE, y: 710, hauteur: 174 } },
  },
];
