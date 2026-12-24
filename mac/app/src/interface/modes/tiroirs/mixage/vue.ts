// Ce que le mixage déplié compare à sa planche (compo/CompoMixage) : ses tranches, ses chaînes, ses faders.
import type { MessageDuMoteur } from '../../../../pont/api';
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

/** Les chaînes d'effets des planches (« effets » de donnees.json), dans l'ordre des places. */
const CHAINES: readonly (readonly string[])[] = [
  ['chorus', 'echo'],
  ['saturation', 'compresseur'],
  ['chorus', 'grains'],
  ['saturation', 'egaliseur'],
  ['compresseur', 'pompe'],
  ['distorsion', 'fx_filtre'],
];
/** L'écho et la réverbe (au lieu « Salle ») sur leurs retours ; le limiteur du général est son réglage. */
const RETOURS = [
  [5, 'echo'],
  [6, 'reverbe'],
] as const;

/** Les sons apportent leurs effets : on les retire, et l'on pose ceux de la planche. */
async function poserLesChaines({ atelier, souffler }: OutilsDeVueCompo): Promise<void> {
  const posees: (readonly [number, readonly string[]])[] = [
    ...atelier.places.map((t, i) => [t, CHAINES[i] ?? []] as const),
    ...RETOURS.map(([t, sorte]) => [t, [sorte]] as const),
  ];
  for (const [tranche, chaine] of posees) {
    for (let emplacement = 0; emplacement < 8; emplacement++)
      atelier.faire({ op: 'poser_effet', tranche, emplacement, effet: null });
    for (const [emplacement, sorte] of chaine.entries())
      atelier.faire({ op: 'poser_effet', tranche, emplacement, effet: { sorte, reglages: {} } });
  }
  atelier.regler({ tranche: 5, rang: 0, id: 'tranche.volume' }, -6.2);
  atelier.regler({ tranche: 6, rang: 0, id: 'tranche.volume' }, -9);
  atelier.regler({ tranche: 6, rang: 0, id: 'reverbe.lieu' }, 2);
  atelier.regler({ tranche: 7, rang: 0, id: 'general.limiteur' }, 1);
  await souffler();
}

/** L'inverse de placeDuNiveau (etat/niveaux.svelte.ts) : une place sur les diodes, en dB. */
const enDb = (place: number): number => (place - 1) * 48;
const niveau = (gauche: number, droite = gauche) => ({
  crete_g: enDb(gauche),
  crete_d: enDb(droite),
  rms_g: enDb(gauche),
  rms_d: enDb(droite),
});
/** Les niveaux des planches, des pistes, des retours, puis de la sixième piste. */
const lesNiveaux = (general: ReturnType<typeof niveau>): MessageDuMoteur[] => [
  {
    type: 'niveaux',
    tranches: [...[0.46, 0.62, 0.5, 0.34, 0.7, 0.3, 0.34].map((n) => niveau(n)), general],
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

/** Les niveaux de la planche : la crête du général à 0,9 de sa rangée d'abord, puis le niveau, qui redescend. */
async function jouer({ dire, souffler }: OutilsDeVueCompo): Promise<void> {
  dire([auRefrain, ...lesNiveaux(niveau(0.9))]);
  await souffler();
  dire(lesNiveaux(niveau(0.78, 0.73)));
  for (let i = 0; i < 10; i++) await souffler();
}

const TIROIR: ZoneDeVue = { x: 16, y: 310, largeur: 1408, hauteur: 574 };

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'Mixage',
    planche: 'compo/CompoMixage',
    etat: { tiroir: 'mixage' },
    poser: async (o) => {
      await poserLesChaines(o);
      await jouer(o);
    },
    zones: { 'le mixage déplié': TIROIR },
  },
];
