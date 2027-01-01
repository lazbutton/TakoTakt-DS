// Le dessin de chaque effet, et le réglage que montre chacune de ses quatre molettes.
import { reglageNomme, type IdReglage } from '../../gen/registre';
import { auMorceau, valeurDe, type Projet } from '../../modele';

/** Où l'on lit un réglage. */
export interface Ou {
  readonly p: Projet;
  readonly tranche: number;
  readonly rang: number;
}
/** Une molette : le nom du réglage dans son module, et comment le dire dans l'unité du dessin. */
type Molette = string | readonly [nom: string, dire: (v: number, o: Ou) => number] | null;

const enSecondes = (ms: number): number => ms / 1000;
/** Autour du milieu : de 0 à 100, dit de −100 à 100. */
const desDeuxCotes = (v: number): number => (v - 50) * 2;

/** Une dose, de 0 à 100, à la hauteur d'un arbre de l'Égaliseur : de 0 à 12. */
const enArbre = (v: number): number => (v * 12) / 100;

/** Ce que dure chaque division, en temps, au rang du choix (« 8 bars », « 4 bars »… « 7/16 »). */
const TEMPS_DES_DIVISIONS = [
  32,
  16,
  8,
  4,
  2,
  1,
  1 / 2,
  1 / 4,
  1 / 8,
  4 / 3,
  2 / 3,
  1 / 3,
  1 / 6,
  3 / 2,
  3 / 4,
  3 / 8,
  64,
  5 / 4,
  7 / 4,
];
const tempoDe = (p: Projet): number => valeurDe(p, auMorceau('morceau.tempo'));

/** Un réglage de ce module, au même endroit ; null : il n'existe pas. */
const voisin = (o: Ou, module: string, nom: string): number | null => {
  const id = reglageNomme(`${module}.${nom}`)?.id;
  return id === undefined ? null : valeurDe(o.p, { tranche: o.tranche, rang: o.rang, id });
};

/** La vitesse d'une modulation, en Hz : la sienne, ou celle de sa division si elle suit le tempo. */
const vitesse =
  (module: string) =>
  (hz: number, o: Ou): number =>
    voisin(o, module, 'synchro') === 1
      ? tempoDe(o.p) / 60 / (TEMPS_DES_DIVISIONS[voisin(o, module, 'division') ?? 5] ?? 1)
      : hz;
/** Le temps de l'écho, en ms : le sien, ou ses doubles croches. */
const tempsDeLEcho = (ms: number, o: Ou): number =>
  voisin(o, 'echo', 'synchro') === 1 ? ((voisin(o, 'echo', 'temps_pas') ?? 6) * 15_000) / tempoDe(o.p) : ms;

export interface EffetDessine {
  readonly ecran: string;
  readonly molettes: readonly Molette[];
  /** D'autres réglages du module, qui se voient sur l'une des quatre. */
  readonly aussi?: Readonly<Record<string, number>>;
  /** Les mots des quatre, quand l'écran est celui d'un autre effet. */
  readonly noms?: readonly string[];
}

const rythme = { division: 0, synchro: 0 } as const;
export const EFFETS_DESSINES: Readonly<Record<string, EffetDessine>> = {
  echo: {
    ecran: 'ricochets',
    molettes: [['temps', tempsDeLEcho], 'retour', 'derive', 'melange'],
    aussi: { temps_pas: 0, synchro: 0 },
  },
  reverbe: { ecran: 'cathedrale', molettes: ['lieu', 'taille', ['duree', enSecondes], 'melange'] },
  chorus: {
    ecran: 'poissons',
    molettes: ['voix', ['vitesse', vitesse('chorus')], ['profondeur', (ms) => ms * 20], 'melange'],
    aussi: { division: 1, synchro: 1 },
  },
  flanger: {
    ecran: 'eventail',
    molettes: [['vitesse', vitesse('flanger')], ['profondeur', (ms) => ms * 10], 'retour', 'melange'],
    aussi: rythme,
  },
  phaser: {
    ecran: 'lune',
    molettes: ['etages', ['vitesse', vitesse('phaser')], 'profondeur', 'melange'],
    aussi: { division: 1, synchro: 1 },
  },
  tremolo: {
    ecran: 'papillon',
    molettes: [['vitesse', vitesse('tremolo')], 'profondeur', 'forme', 'melange'],
    aussi: rythme,
  },
  vibrato: {
    ecran: 'ressort',
    molettes: [['vitesse', vitesse('vibrato')], 'profondeur', 'forme', 'melange'],
    aussi: rythme,
  },
  rotatif: {
    ecran: 'toupie',
    molettes: ['allure', ['elan', enSecondes], ['equilibre', desDeuxCotes], 'melange'],
    aussi: { lent: 0, rapide: 0 },
  },
  anneau: { ecran: 'anneaux', molettes: ['frequence', 'onde', 'ecart', 'melange'] },
  resonateur: { ecran: 'cloche', molettes: ['sorte', 'note', 'duree', 'melange'] },
  gel: { ecran: 'flocon', molettes: ['taille', 'diffusion', 'hauteur', 'melange'] },
  grains: { ecran: 'pissenlit', molettes: ['taille', 'densite', 'ecart', 'hauteur'] },
  fx_filtre: { ecran: 'cafe', molettes: ['type', 'coupure', 'reso', 'saturation'] },
  egaliseur: {
    ecran: 'arbres',
    molettes: ['bande1_gain', 'bande2_gain', 'bande3_gain', 'bande4_gain'],
    aussi: { bande1_frequence: 0, bande2_frequence: 1, bande3_frequence: 2, bande4_frequence: 3 },
  },
  exciteur: { ecran: 'cierge', molettes: ['frequence', 'quantite', 'harmoniques', 'air'] },
  saturation: { ecran: 'ampoule', molettes: ['genre', 'gain', 'biais', 'melange'] },
  distorsion: { ecran: 'herisson', molettes: ['genre', 'gain', 'ton', 'melange'] },
  pli: { ecran: 'origami', molettes: ['gain', 'etages', 'symetrie', 'melange'] },
  bits: { ecran: 'colline', molettes: ['bits', 'frequence', 'gigue', 'melange'] },
  largeur: { ecran: 'rideau', molettes: ['largeur', 'pivot', 'sous', 'decalage'] },
  hachoir: { ecran: 'persienne', molettes: ['division', 'motif', 'profondeur', 'melange'], aussi: { vitesse: 0 } },
  porte: { ecran: 'porte', molettes: ['seuil', 'plage', 'tient', 'relache'] },
  pompe: { ecran: 'accordeon', molettes: ['source', 'quantite', 'tient', 'relache'] },
  compresseur: { ecran: 'diable', molettes: ['seuil', 'taux', 'attaque', 'gain'] },
  // Trois bandes et une dose : les arbres de l'Égaliseur, sous ses mots à lui.
  multibande: {
    ecran: 'arbres',
    molettes: ['graves', 'medium', 'aigus', ['quantite', enArbre]],
    aussi: { coupe1: 0, coupe2: 2, temps: 3, montee: 3 },
    noms: ['LOW', 'MID', 'HIGH', 'DEPTH'],
  },
  limiteur: { ecran: 'girafe', molettes: ['gain', 'plafond', 'relache', 'caractere'] },
  plugin: { ecran: 'prise', molettes: [null, null, null, 'melange'] },
};

/** L'identifiant entier d'un réglage d'effet. Celui d'un module qui n'existe pas arrête tout : la table est fausse. */
export function idDe(module: string, nom: string): IdReglage {
  const r = reglageNomme(`${module}.${nom}`);
  if (r === undefined) throw new Error(`« ${module}.${nom} » n'est pas au registre`);
  return r.id;
}
