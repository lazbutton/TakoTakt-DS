// TakoTakt Atelier : ce que Réglages dit de plus dans la nouvelle fenêtre (S82). Le reste : reglages.ts et claviers.ts,
// communs aux deux interfaces.
import { FINE } from '../../gen/registre';

const s = (n: number): string => (n > 1 ? 's' : '');
const bpm = (tempo: number): string => `${tempo.toLocaleString('en-US', { maximumFractionDigits: 1 })}${FINE}BPM`;

export const REGLAGES_GRILLE = {
  /** Ce que l'ancienne barre montrait toujours. */
  enCeMoment: 'Now',
  calcul: (pour100: number, voix: number) => `audio load ${pour100}% · ${voix} voice${s(voix)}`,
  decrochages: (n: number) => `${n} dropout${s(n)}`,
  horloge: {
    titre: 'Clock',
    qui: 'What leads the tempo',
    noms: ['INT', 'EXT'],
    interne: 'The song, at its tempo',
    aucune: 'Nothing coming in: the song waits for a MIDI clock',
    recue: (tempo: number) => `${bpm(tempo)} coming in, waiting for its start`,
    suivie: (tempo: number) => `${bpm(tempo)} coming in, the song follows`,
    peutMener: 'A keyboard’s clock only leads the song in EXT.',
  },
  /** Ce qui s'ajoute aux touches de textes/reglages.ts. */
  touches: [
    ['Tab', 'Switch between Compo and Live'],
    ['⌃Tab, ⌃⇧Tab', 'Move between parts of the window'],
    ['⌥Tab, ⇧Tab', 'Move from one setting to the next'],
    ['Esc', 'Close a sheet or a drawer, cancel'],
    ['Arrows, Return, Delete', 'Move in a grid, add, remove'],
    ['⌘A, ⌘C, ⌘X, ⌘V', 'Select all steps; copy, cut, paste them'],
    ['Shift while adjusting', 'Ten times finer'],
    ['Option-click a setting', 'Its default value'],
  ],
} as const;
