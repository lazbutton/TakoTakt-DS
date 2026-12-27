// TakoTakt Atelier, « au plus simple » (mac/PLAN-SIMPLE.md, S216) : ce que dit la ligne d'aide de la barre. Une sorte
// d'élément, et ses gestes : à la souris, puis au clavier quand il a le focus. Quelle sorte est un élément :
// modes/aide/sortes.ts. En anglais, d'après le glossaire du plan.
//
// Chaque geste est vrai : essais/app/simple-aide.test.ts les joue tous, et refuse celui qu'il ne sait pas jouer. Un
// geste ajouté ici s'ajoute là-bas. Le plus utile d'abord : une place étroite coupe la fin.
//
// Une autre fiche n'écrit pas ici : elle pose data-aide="<clé>" sur son élément et sa ligne dans son propre fichier,
// sous l'export AIDE (modes/LISEZMOI.md, « Se faire décrire par l'aide »).

/** Un geste, et ce qu'il fait. */
export type Geste = readonly [geste: string, effet: string];

export interface GestesDUneSorte {
  /** Son nom, quand celui que porte l'élément (aria-label) n'est pas ce qu'on veut lire. */
  readonly nom?: string;
  readonly souris: readonly Geste[];
  readonly clavier?: readonly Geste[];
  /** Ceux de la souris qui ne font rien hors d'Expert. */
  readonly enExpert?: readonly string[];
}

/** Ce qui se règle (composants/manette.svelte.ts) : une molette, un fader, une réglette, une cellule. */
const REGLER = [
  ['drag', 'set'],
  ['⇧ drag', 'fine'],
  ['⌥ click', 'reset'],
] as const satisfies readonly Geste[];
const REGLER_AUX_TOUCHES = [
  ['arrows', 'set'],
  ['⇧ arrows', 'fine'],
  ['Delete', 'reset'],
] as const satisfies readonly Geste[];
const TAPER = ['double-click', 'type a value'] as const satisfies Geste;
const TAPER_AU_CLAVIER = ['Enter', 'type a value'] as const satisfies Geste;
/** Une fois pris, d'un clic ou d'un glissé, il suit la molette de la souris. */
const ROULER = ['click, then scroll', 'set'] as const satisfies Geste;

export const GESTES = {
  // La grille
  // Celle-ci tient entière à 1440 × 900 : 237 pixels sur deux rangées (essais/app/simple-aide.test.ts).
  'pas-frappe': {
    nom: 'Step',
    souris: [
      ['click, drag', 'add, remove'],
      ['⌥ drag', 'velocity'],
      ['right-click, ⇧ drag', 'select'],
    ],
    clavier: [
      ['arrows', 'another step'],
      ['Enter', 'add or remove'],
      ['⌥ ← →', 'move the hit'],
      ['⌘C ⌘V', 'copy, paste'],
      ['⌘D', 'duplicate'],
    ],
  },
  'pas-note': {
    nom: 'Step',
    souris: [
      ['click', 'add or remove'],
      ['drag', 'paint, or move a note'],
      ['⌥ drag', 'velocity'],
      ['right-click', 'select'],
      ['drag its right edge', 'length'],
      ['⇧ drag', 'select several'],
    ],
    clavier: [
      ['← →', 'another step'],
      ['↑ ↓', 'move the note up or down'],
      ['Enter', 'add or remove'],
      ['⇧ ← →', 'length'],
      ['⌥ ← →', 'move the note'],
      ['⌘C ⌘V', 'copy, paste'],
      ['⌘D', 'duplicate'],
    ],
  },
  'pas-accord': {
    nom: 'Step',
    souris: [
      ['click', 'add or remove'],
      ['drag', 'paint or erase'],
      ['⌥ drag', 'velocity'],
      ['right-click', 'select'],
      ['drag its right edge', 'length'],
      ['⇧ drag', 'select several'],
    ],
    clavier: [
      ['← →', 'another step'],
      ['Enter', 'add or remove'],
      ['⇧ ← →', 'length'],
      ['⌥ ← →', 'move the step'],
      ['⌘C ⌘V', 'copy, paste'],
      ['⌘D', 'duplicate'],
    ],
  },
  voie: {
    souris: [
      ['drag', 'draw'],
      ['⌥ drag', 'reset'],
    ],
  },

  // Les pistes
  piste: {
    souris: [
      ['right-click', 'menu'],
      ['drag', 'move the track'],
    ],
    clavier: [
      ['← →', 'another track'],
      ['⌥ ← →', 'move the track'],
      ['⇧F10', 'menu'],
    ],
  },
  /** La même dans le tiroir du mixage : ni menu, ni glissé. */
  tranche: {
    souris: [],
    clavier: [
      ['← →', 'another track'],
      ['⌥ ← →', 'move the track'],
    ],
  },

  // Ce qui se règle
  reglage: {
    souris: [REGLER[0], TAPER, REGLER[2], REGLER[1], ROULER],
    clavier: [REGLER_AUX_TOUCHES[0], TAPER_AU_CLAVIER, REGLER_AUX_TOUCHES[2], REGLER_AUX_TOUCHES[1]],
  },
  choix: {
    souris: [REGLER[0], ['double-click', 'list'], REGLER[2]],
    clavier: [REGLER_AUX_TOUCHES[0], ['Enter', 'list'], REGLER_AUX_TOUCHES[2]],
  },
  bascule: {
    souris: [
      ['double-click', 'on or off'],
      ['⌥ click', 'reset'],
    ],
    clavier: [
      ['Enter', 'on or off'],
      ['Delete', 'reset'],
    ],
  },
  macro: {
    souris: [REGLER[0], ['right-click', 'what it drives'], TAPER, REGLER[2], REGLER[1]],
    enExpert: ['right-click'],
    clavier: [REGLER_AUX_TOUCHES[0], TAPER_AU_CLAVIER, REGLER_AUX_TOUCHES[2], REGLER_AUX_TOUCHES[1]],
  },
  verrou: {
    souris: [REGLER[0], ['⌥ click', 'unlock'], TAPER],
    clavier: [REGLER_AUX_TOUCHES[0], ['Delete', 'unlock'], TAPER_AU_CLAVIER],
  },
  /** « Tout régler » : le réglage que ce pas ne verrouille pas encore. */
  'verrou-libre': {
    souris: [['drag', 'lock on this step']],
    clavier: [['arrows', 'lock on this step']],
  },

  // Le live
  scene: { souris: [['right-click', 'rename, duplicate, move, remove']] },
  case: {
    souris: [['click', 'on or off']],
    clavier: [
      ['arrows', 'another pad'],
      ['Enter', 'on or off'],
    ],
  },
  tenir: { souris: [['hold', 'on until you let go']], clavier: [['hold Enter', 'on until you let go']] },
  dose: {
    souris: [['drag', 'set']],
    clavier: [
      ['arrows', 'set'],
      ['⇧ arrows', 'fine'],
      ['Delete', 'off'],
    ],
  },

  // Les accords
  accord: {
    souris: [
      ['click', 'preview'],
      ['drag', 'move'],
      ['drag its right edge', 'length'],
    ],
    clavier: [
      ['← →', 'another chord'],
      ['⌥ ← →', 'move'],
      ['⇧ ← →', 'length'],
      ['Delete', 'remove'],
    ],
  },
  'accord-a-poser': {
    souris: [
      ['click', 'preview and set'],
      ['⌥ click', 'preview only'],
    ],
  },
  'accord-a-ajouter': {
    souris: [
      ['click', 'add at the end'],
      ['⌥ click', 'preview only'],
    ],
  },

  // Le son en grand
  source: {
    souris: [
      ['drag onto a setting', 'link'],
      ['click, then click a setting', 'link'],
    ],
    clavier: [['Enter, then Enter on a setting', 'link']],
  },
  fil: {
    souris: [REGLER[0], ['⌥ click', 'remove'], TAPER, REGLER[1]],
    clavier: [REGLER_AUX_TOUCHES[0], ['Delete', 'remove'], TAPER_AU_CLAVIER],
  },
  'fil-en-liste': { souris: [], clavier: [['Delete', 'remove']] },
  effet: {
    souris: [
      ['click', 'show its settings'],
      ['drag', 'move'],
      ['right-click', 'menu'],
    ],
    clavier: [
      ['← →', 'move'],
      ['Delete', 'remove'],
    ],
  },
  'effet-libre': { souris: [['click', 'add an effect']], clavier: [['Enter', 'add an effect']] },
  'effet-en-liste': {
    souris: [['click', 'menu']],
    clavier: [
      ['⌥ ↑ ↓', 'move'],
      ['Delete', 'remove'],
    ],
  },
  poignee: { souris: [REGLER[0], REGLER[2], REGLER[1]], clavier: REGLER_AUX_TOUCHES },
  bande: {
    souris: [['drag', 'frequency and gain'], ['scroll', 'width'], REGLER[2], REGLER[1]],
    clavier: [
      ['← →', 'frequency'],
      ['↑ ↓', 'gain'],
      ['Delete', 'reset'],
    ],
  },
  'point-de-forme': {
    souris: [
      ['drag', 'move'],
      ['⌥ click', 'remove'],
    ],
    clavier: [
      ['arrows', 'move'],
      ['Enter', 'add a point'],
      ['Page ↑ ↓', 'curve'],
      ['Delete', 'remove'],
    ],
  },
  forme: {
    nom: 'Shape',
    souris: [
      ['click', 'add a point'],
      ['drag the line', 'curve'],
      ['⌥ click the line', 'straight'],
    ],
  },
  'forme-au-crayon': { nom: 'Shape', souris: [['drag', 'draw']] },
  clavier: {
    souris: [
      ['click', 'play, lower is louder'],
      ['drag', 'glide'],
    ],
    clavier: [
      ['arrows', 'another note'],
      ['Enter', 'play'],
    ],
  },

  // Les feuilles
  son: {
    souris: [
      ['click', 'listen'],
      ['double-click', 'use it'],
    ],
  },
  carte: {
    souris: [
      ['click a dot', 'listen'],
      ['double-click', 'use it'],
    ],
    clavier: [
      ['arrows', 'listen around'],
      ['Enter', 'use it'],
    ],
  },
  croiser: {
    nom: 'Cross',
    souris: [['drag', 'blend the four sounds']],
    clavier: [
      ['arrows', 'blend'],
      ['Enter', 'use it'],
    ],
  },
  curseur: { souris: [['drag', 'set']], clavier: [['arrows', 'set']] },
  projet: { souris: [['double-click', 'import']] },
  sorte: {
    souris: [['click', 'create the track']],
    clavier: [
      ['arrows', 'another type'],
      ['Enter', 'create the track'],
    ],
  },

  /** Un choix parmi quelques-uns : son groupe et lui sont dits devant (« Show · 2 »). */
  parmi: { souris: [], clavier: [['arrows', 'choose']] },
  /** Tout le reste : son nom, et sa bulle si elle dit autre chose. */
  simple: { souris: [] },
} as const satisfies Readonly<Record<string, GestesDUneSorte>>;

export type Sorte = keyof typeof GESTES;
