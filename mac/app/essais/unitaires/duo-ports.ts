// Les ports MIDI que le Mac montre quand l'APC mini mk2 et le MiniLab 3 sont branchés, tels que le moteur les dit. À
// part de duo.ts : le faux moteur (essais/app/faux-moteur.ts) est lancé par Node tout nu, et ne charge que des types.
import type { EntreeMidi, MsgMidiPorts, SortieMidi } from '../../src/gen/protocole.ts';

const entree = (id: string, nom: string): EntreeMidi => ({ id, nom, reseau: 0, active: 1, vers: 255, horloge: 1 });

export const ENTREES = {
  apc: [entree('apc-c', 'APC mini mk2 Control'), entree('apc-n', 'APC mini mk2 Notes')],
  minilab: [
    entree('mini', 'Minilab3 MIDI'),
    entree('mini-din', 'Minilab3 DIN THRU'),
    entree('mini-mcu', 'Minilab3 MCU/HUI'),
  ],
} as const;
export const SORTIES = {
  apc: [
    { id: 'apc-n-s', nom: 'APC mini mk2 Notes' },
    { id: 'apc-s', nom: 'APC mini mk2 Control' },
  ],
  minilab: [
    { id: 'mini-s', nom: 'Minilab3 MIDI' },
    { id: 'mini-din-s', nom: 'Minilab3 DIN THRU' },
  ],
} as const satisfies Record<string, readonly SortieMidi[]>;
/** Les ports de leurs lumières. */
export const LUMIERES = { apc: 'apc-s', minilab: 'mini-s' } as const;

export type Qui = 'apc' | 'minilab';
export const ports = (...branches: readonly Qui[]): MsgMidiPorts => ({
  type: 'midi_ports',
  entrees: branches.flatMap((a) => [...ENTREES[a]]),
  sorties: branches.flatMap((a) => [...SORTIES[a]]),
  sortie: '',
});
