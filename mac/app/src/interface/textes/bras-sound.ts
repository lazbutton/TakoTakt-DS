// TakoTakt sur iPhone, debout : les textes de SOUND (S502). En anglais ; ce sont les dessins qui les mettent en
// capitales. Une case fait un quart de l'écran : huit lettres au plus.
import type { IdReglage } from '../../gen/registre';
import { ENTREE } from './bras-entree';

/** Les groupes, dans l'ordre de leurs mots : ceux d'un instrument, puis ceux qu'un kit a de plus. */
export const GROUPES_DU_SON = {
  main: 'Main',
  osc: 'Osc',
  entree: ENTREE.groupe,
  filtre: 'Filter',
  env: 'Env',
  lfo: 'LFO',
  fx: 'FX',
  kit: 'Kit',
  tout: 'All',
  fut: 'Drum',
  machine: 'Machine',
} as const;

/** Le mot d'une case, quand celui du registre est trop long ou dit autre chose ici. Un réglage d'un module qui a
 * plusieurs exemplaires (trois oscillateurs) se nomme par son module. */
export const NOMS_COURTS: Readonly<Record<string, string>> = {
  'filtre.suivi': 'Key',
  'filtre.velocite': 'Velo',
  'melange.mode': 'Blend',
  'melange.osc1': 'Level',
  'melange.osc2': 'Level',
  'melange.osc3': 'Level',
  'lfo.synchro': 'Sync',
  'lfo.montee': 'Fade',
  'fut_claque.durete': 'Hard',
  'motif.energie': 'Energy',
  'motif.relance': 'Fill',
} satisfies Readonly<Record<string, string>>;
/** Les choix qui s'écrivent trop long. */
export const CHOIX_COURTS: Readonly<Partial<Record<IdReglage | string, string>>> = {
  Formant: 'Vowel',
  Harmonics: 'Harmo',
  Resonance: 'Reson',
};

export const SOUND = {
  /** Un filtre éteint, un LFO que rien n'emmène. */
  eteint: 'Off',
  rien: '-',
  vers: 'To',
  quantite: 'Amount',
  vitesse: 'Rate',
  profondeur: 'Depth',
  /** SYNC, sa troisième place : un LFO libre, seize fois plus vite. */
  rapide: 'Fast',
  /** D'où part, et où va, ce que montre la marionnette quand ce n'est pas un fil. */
  sources: { env: 'Filt env', suivi: 'Note', velocite: 'Velocity', fm: 'Osc 2' },
  /** L'enveloppe du filtre, sous celle du volume. */
  duFiltre: ['F att', 'F dec', 'F sus', 'F rel'],
  coupure: 'Cutoff',
  hauteur: 'Osc 1',
  fini: 'Done',
  aucun: 'None',
  effet: 'Effect',
  plugin: 'Plugin',
  pluginBref: 'Plug',
  surLeMac: 'On Mac only',
  /** Les couches d'un fût : le mot de leur page. */
  couches: { corps: 'Body', claque: 'Snap', bruit: 'Noise', couleur: 'Color' },
  /** Le corps du fût va à la tonique du morceau. */
  accorder: 'Tune to key',
  /** La liste des sons d'un fût : ses modèles, puis le sien dans chaque kit. */
  duFut: { modeles: 'Sounds', kits: 'From kits' },
} as const;

/** Les vingt-six effets, dans l'ordre où l'on cherche : l'espace, le mouvement, le grain, la force. Leur nom à la liste,
 * et en quatre lettres sur la chaîne, où une place fait la largeur d'un bras. */
export const EFFETS_COURTS: Readonly<Record<string, readonly [nom: string, bref: string]>> = {
  echo: ['Echo', 'Echo'],
  reverbe: ['Reverb', 'Verb'],
  gel: ['Freeze', 'Frze'],
  grains: ['Grains', 'Grns'],
  chorus: ['Chorus', 'Chor'],
  flanger: ['Flanger', 'Flng'],
  phaser: ['Phaser', 'Phas'],
  rotatif: ['Rotary', 'Rotr'],
  tremolo: ['Tremolo', 'Trem'],
  vibrato: ['Vibrato', 'Vibr'],
  hachoir: ['Chop', 'Chop'],
  porte: ['Gate', 'Gate'],
  pompe: ['Pump', 'Pump'],
  fx_filtre: ['Filter', 'Filt'],
  egaliseur: ['EQ', 'EQ'],
  exciteur: ['Exciter', 'Exci'],
  resonateur: ['Bell', 'Bell'],
  anneau: ['Ring', 'Ring'],
  saturation: ['Satur', 'Sat'],
  distorsion: ['Distort', 'Dist'],
  pli: ['Fold', 'Fold'],
  bits: ['Bits', 'Bits'],
  compresseur: ['Comp', 'Comp'],
  multibande: ['Multi', 'Mult'],
  limiteur: ['Limit', 'Limt'],
  largeur: ['Width', 'Wide'],
};
