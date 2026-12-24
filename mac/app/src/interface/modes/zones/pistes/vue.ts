// Ce que la bande des pistes compare à ses planches : sa zone entière, en Compo ; une piste coupée et une autre écoutée
// seule ; « Nouvelle piste » et sa place ; le menu d'une place ; et, dans les grandes fenêtres, ses tranches.
import type { MessageDuMoteur } from '../../../../pont/api';
import type { OutilsDeVueCompo, VueCompo, ZoneDeVue } from '../../vues';

const BANDE: ZoneDeVue = { x: 16, y: 714, largeur: 1408, hauteur: 170 };
const MOYENNE: ZoneDeVue = { x: 16, y: 649, largeur: 1888, hauteur: 415 };
const GRANDE: ZoneDeVue = { x: 20, y: 845, largeur: 2520, hauteur: 575 };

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

/** Le spectre des planches (spectre_tranche()), en 64 bandes du moteur : des 56 qu'on montre, 30 barres. */
function spectre(rang: number): number[] {
  const centre = [0.42, 0.16, 0.55, 0.6, 0.3, 0.5][rang] ?? 0.5;
  const large = [0.3, 0.16, 0.26, 0.22, 0.42, 0.3][rang] ?? 0.3;
  const barres = Array.from({ length: 30 }, (_, k) => {
    const u = (k + 0.5) / 30;
    const a = Math.exp(-(((u - centre) / large) ** 2)) * (0.55 + 0.45 * Math.abs(Math.sin(k * 2.39 + rang)));
    return -54 * (1 - Math.max(0.05, a));
  });
  const bandes = Array.from({ length: 56 }, (_, i) => barres[Math.floor(((i + 0.5) * 30) / 56)] ?? -200);
  return [...Array.from({ length: 6 }, () => -200), ...bandes, -200, -200];
}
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

/** Les tranches des planches : leurs chaînes, leurs niveaux, et leurs spectres si la fenêtre en montre. */
async function deplier(o: OutilsDeVueCompo): Promise<void> {
  await poserLesChaines(o);
  await jouer(o);
  o.dire([
    { type: 'spectres', tranches: Array.from({ length: 8 }, (_, t) => ({ points: spectre(t) })) },
    { type: 'spectres_suite', premiere: 8, tranches: [{ points: spectre(5) }, { points: [] }, { points: [] }] },
  ]);
  await o.souffler();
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
  { nom: 'PistesMoyen', planche: 'compo/CompoMoyen', poser: deplier, zones: { 'la bande en tranches': MOYENNE } },
  { nom: 'PistesGrand', planche: 'compo/CompoGrand', poser: deplier, zones: { 'la bande en tranches': GRANDE } },
  {
    nom: 'PistesGrandMelodie',
    planche: 'compo/CompoGrandMelodie',
    etat: { piste: 3, manettes: { apc: true, minilab: true, reperes: true } },
    poser: deplier,
    zones: { 'les tranches et les repères de l’APC': GRANDE },
  },
];
