// TakoTakt Atelier : les textes de la page « fût » de Sculpter (S79). Le nom d'un fût, d'un modèle, d'un réglage et de
// ses choix sont dans le registre (mac/contrats/) : on ne redit ici que ce qui s'écrit autrement. Pourquoi une cellule
// de la couleur est grise est dit par textes/batterie.ts, que l'ancien écran garde jusqu'à la bascule.
import { FINE } from '../../gen/registre';

/** « 300 ms », « 1,5 s ». */
const temps = (ms: number): string =>
  ms < 1000 ? `${ms}${FINE}ms` : `${(ms / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })}${FINE}s`;

export const SCULPTER_FUT = {
  nom: 'Drum',
  /** Dans l'ordre des fûts : le titre de la frappe. */
  titres: ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride'],
  frappe: {
    nom: (fut: string) => `A ${fut} hit`,
    duree: (ms: number) => `one hit, 0 to ${temps(ms)}`,
    telQuel: 'as is: the gray part isn’t heard',
    graduation: (ms: number) => (ms === 0 ? '0' : temps(ms)),
    legendes: 'What the drawing shows',
    corps: 'Body',
    claque: 'Click',
    bruit: 'Noise',
    hauteur: 'Its falling pitch',
    chute: 'Pitch drop',
    vitesse: 'Drop rate',
  },
  modeles: (fut: string) => `${fut} model`,
  sortes: { nom: 'How this sound is replayed', noms: ['As is', 'Layers'] },
  faces: {
    plus: 'More',
    dit: 'Extra drum settings',
  },
  rangees: {
    corps: { nom: 'Body', note: 'its note, and its drop', enPlus: 'its second sound', ds: 'DS sound, as is' },
    claque: { nom: 'Click', note: 'the stick hit', enPlus: 'its material' },
    bruit: { nom: 'Noise', note: 'the hiss, the skin', enPlus: 'its grain' },
    couleur: { nom: 'Color', note: 'drive, its channel', enPlus: 'its drive, its mode' },
  },
  /** Les noms des choix en entier. */
  ondes: ['Sine', 'Triangle', 'Square'],
  noms: { muet: 'Mute', solo: 'Solo', coupeBas: 'Low cut' },
  couches: 'As is, the DS skips the layers: turning this switches to Layers',
  couche: 'Layers',
  scenes: {
    titre: 'Scenes',
    scene: (n: number) => `Scene ${n}`,
    joueDans: (fut: string, scene: string) => `${fut} plays in ${scene}`,
  },
} as const;
