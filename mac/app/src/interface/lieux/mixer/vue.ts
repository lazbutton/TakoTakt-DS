// Ce que Mixer compare à sa planche : les têtes, les spectres, les chaînes, les molettes, les faders, les pieds, le live et
// la sortie. La scène est celle de la planche : ses chaînes, ses égaliseurs, ses retours, ses spectres et ses niveaux, la
// courbe de l'intensité et les doses du live ; seuls des gestes de l'app et la télémétrie du faux moteur la posent.
import type { OutilsDeVue, VueGrille, ZoneDeVue } from '../../fenetre/vues';

/** Les chaînes de la planche (CHAINES de outils/maquettes_grille.py) ; la mélodie a ses Grains coupés. */
const CHAINES: readonly (readonly string[])[] = [
  ['saturation', 'chorus', 'grains'],
  ['saturation', 'egaliseur', 'compresseur', 'pompe'],
  ['fx_filtre', 'phaser', 'largeur'],
  ['saturation', 'egaliseur', 'chorus', 'grains'],
  ['egaliseur', 'compresseur', 'saturation'],
  ['echo', 'fx_filtre', 'saturation'],
  ['reverbe', 'egaliseur'],
  ['egaliseur', 'compresseur', 'limiteur'],
];
/** La courbe de la planche : trois cloches (+2,6 dB à 110 Hz, −4,8 à 560, +4,2 à 4,3 kHz). */
const EGALISEUR: readonly (readonly [number, number])[] = [
  [110, 2.6],
  [560, -4.8],
  [4300, 4.2],
];

const LARGEURS = [100, 100, 100, 100, 100, 100, 120, 100];
const VOLUMES_DES_RETOURS = [-6.2, -9, 0];
/** Les niveaux de la planche (NIV_MIX), sur les diodes, et leur crête. */
const NIVEAUX = [0.46, 0.62, 0.5, 0.34, 0.7, 0.3, 0.34, 0.74];
const CENTRES = [0.42, 0.16, 0.55, 0.6, 0.3, 0.5, 0.45, 0.4];
const LARGEUR_DE_BOSSE = [0.3, 0.16, 0.26, 0.22, 0.42, 0.3, 0.34, 0.5];
const enDb = (place: number): number => -48 + 48 * place;

/** Le spectre de la planche, en 64 bandes du moteur : des 56 qu'on montre (40 Hz à 16 kHz), 30 barres. */
function spectre(tranche: number): number[] {
  const centre = CENTRES[tranche] ?? 0.5;
  const large = LARGEUR_DE_BOSSE[tranche] ?? 0.3;
  const barres = Array.from({ length: 30 }, (_, k) => {
    const u = (k + 0.5) / 30;
    const a = Math.max(
      0.05,
      Math.exp(-(((u - centre) / large) ** 2)) * (0.55 + 0.45 * Math.abs(Math.sin(k * 2.39 + tranche))),
    );
    return -54 * (1 - a);
  });
  const bandes = Array.from({ length: 56 }, (_, i) => {
    const k = barres.findIndex((_, j) => i >= Math.floor((j * 56) / 30) && i < Math.floor(((j + 1) * 56) / 30));
    return barres[Math.max(k, 0)] ?? -200;
  });
  return [...Array.from({ length: 6 }, () => -200), ...bandes, -200, -200];
}

/** La courbe de la planche : la hauteur de son point t (60 points), ramenée en LUFS. */
function intensite(t: number): number {
  const f = 0.35 + 0.5 * Math.min(1, t / 14) * (0.8 + 0.2 * Math.sin(t * 0.9)) - (t > 34 && t < 42 ? 0.3 : 0);
  return -14 - ((142 - 130 * f - 20) * 24) / 122;
}

declare global {
  interface Window {
    /** Pour les essais de Mixer, dans la galerie seulement : ce que reçoit le faux moteur, et ses fichiers. */
    mixer?: Pick<OutilsDeVue, 'pont'>;
  }
}

async function poser({ atelier, pont, dire, souffler }: OutilsDeVue): Promise<void> {
  window.mixer = { pont };
  // Les chaînes : on retire ce que les sons apportent, et l'on pose celles de la planche.
  for (let t = 0; t < 8; t++) {
    for (let e = 0; e < 8; e++) atelier.faire({ op: 'poser_effet', tranche: t, emplacement: e, effet: null });
    for (const [emplacement, sorte] of (CHAINES[t] ?? []).entries())
      atelier.faire({ op: 'poser_effet', tranche: t, emplacement, effet: { sorte, reglages: {} } });
    const eq = (CHAINES[t] ?? []).indexOf('egaliseur');
    if (eq >= 0)
      EGALISEUR.forEach(([hz, gain], b) => {
        const n = b + 1;
        atelier.regler({ tranche: t, rang: eq, id: `egaliseur.bande${n}_type` as never }, 1);
        atelier.regler({ tranche: t, rang: eq, id: `egaliseur.bande${n}_frequence` as never }, hz);
        atelier.regler({ tranche: t, rang: eq, id: `egaliseur.bande${n}_gain` as never }, gain);
        atelier.regler({ tranche: t, rang: eq, id: `egaliseur.bande${n}_largeur` as never }, 1.7);
      });
    atelier.regler({ tranche: t, rang: 0, id: 'tranche.largeur' }, LARGEURS[t] ?? 100);
  }
  atelier.regler({ tranche: 3, rang: 3, id: 'emplacement.actif' }, 0);
  VOLUMES_DES_RETOURS.forEach((v, i) => atelier.regler({ tranche: 5 + i, rang: 0, id: 'tranche.volume' }, v));
  atelier.regler({ tranche: 5, rang: 0, id: 'echo.temps_pas' }, 6);
  atelier.regler({ tranche: 5, rang: 0, id: 'echo.retour' }, 50);
  atelier.regler({ tranche: 6, rang: 0, id: 'reverbe.lieu' }, 2);
  atelier.regler({ tranche: 6, rang: 0, id: 'reverbe.duree' }, 1800);
  atelier.regler({ tranche: 7, rang: 0, id: 'general.plafond' }, -0.3);
  atelier.regler({ tranche: 7, rang: 0, id: 'general.limiteur' }, 1);
  atelier.regler({ tranche: 7, rang: 0, id: 'general.continu' }, 1);
  await souffler();

  const voie = (g: number, d = g) => ({ crete_g: enDb(g), crete_d: enDb(d), rms_g: -200, rms_d: -200 });
  const silence = { crete_g: -200, crete_d: -200, rms_g: -200, rms_d: -200 };
  const niveaux = (tranches: ReturnType<typeof voie>[], lufs: number, morceau = -14) => ({
    type: 'niveaux' as const,
    tranches,
    futs: Array.from({ length: 8 }, () => -200),
    intensite: lufs,
    intensite_morceau: morceau,
    vraie_crete: -0.8,
  });
  /** Le déroulé à cette place du morceau (72 mesures), de 0 à 1. */
  const deroule = (place: number) => ({
    type: 'deroule' as const,
    lecture: 1,
    fini: 0,
    scene: 0,
    mesure: 0,
    mesures: 72,
    pas_scene: place * 72 * 16,
    suivante: 1,
    demandee: 0,
    reste: 72,
  });
  // La courbe d'abord, un point après l'autre, les tranches muettes (leurs crêtes restent à poser).
  for (let t = 0; t < 60; t++)
    dire([
      deroule(t / 59),
      niveaux(
        Array.from({ length: 8 }, () => silence),
        intensite(t),
      ),
    ]);

  dire([
    deroule(0.37),
    { type: 'spectres', tranches: Array.from({ length: 8 }, (_, t) => ({ points: spectre(t) })) },
    {
      type: 'baisses',
      tranches: Array.from({ length: 8 }, () => ({ points: Array.from({ length: 8 }, () => 0) })),
      limiteur: 2.1,
    },
    // La barre de la planche fait 56 % de son rail.
    { type: 'largeur', commun: 0.44 },
  ]);
  const hauteurs = (plus: number) => [...NIVEAUX.slice(0, 7).map((v) => voie(v + plus)), voie(0.74 + plus, 0.7 + plus)];
  // La crête d'abord, puis le niveau, qui redescend.
  dire([niveaux(hauteurs(0.1), intensite(0.37 * 59))]);
  await souffler();
  dire([niveaux(hauteurs(0), intensite(0.37 * 59))]);
  for (let k = 0; k < 10; k++) await souffler();
}

/** Les doses de la planche : elles se posent par les éléments du panneau (un vue.ts n'importe que des types). */
async function doser(o: OutilsDeVue): Promise<void> {
  await poser(o);
  const fader = (effet: string): Element | null => document.querySelector(`[data-effet=${effet}] [role=slider]`);
  const touche = (e: Element | null, key: string, shiftKey = false): void =>
    void e?.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
  for (let k = 0; k < 38; k++) touche(fader('echo'), 'ArrowUp', true);
  for (let k = 0; k < 12; k++) touche(fader('reverbe'), 'ArrowUp', true);
  touche(document.querySelector('button[data-effet=hachoir]'), 'Enter');
  await o.souffler();
}

const ZONES: Readonly<Record<string, ZoneDeVue>> = {
  'les têtes': { x: 28, y: 90, largeur: 1112, hauteur: 34 },
  'les spectres': { x: 28, y: 130, largeur: 1112, hauteur: 78 },
  'les chaînes': { x: 28, y: 214, largeur: 1112, hauteur: 134 },
  'les molettes': { x: 28, y: 354, largeur: 1112, hauteur: 136 },
  'les faders': { x: 28, y: 510, largeur: 1112, hauteur: 324 },
  'les pieds': { x: 28, y: 836, largeur: 1112, hauteur: 30 },
  'le live': { x: 1164, y: 57, largeur: 260, hauteur: 332 },
  'la sortie': { x: 1164, y: 400, largeur: 260, hauteur: 484 },
};

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Mixer',
    planche: 'grille/Mixer',
    etat: { lieu: 'mixer', mode: 'complet', lecture: 33, manettes: { apc: true, minilab: true, reperes: true } },
    poser: doser,
    zones: ZONES,
  },
];
