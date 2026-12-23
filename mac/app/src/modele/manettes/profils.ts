// À quel appareil est ce port. Les noms, et ce qui n'en est pas vérifié : mac/contrats/MANETTES.md.
import type { Message, NomAppareil } from './types';

export interface PortReconnu {
  readonly appareil: NomAppareil;
  /** À recopier dans les messages qui en viennent. */
  readonly port?: NonNullable<Message['port']>;
}

/** L'appareil de ce port MIDI, d'après son nom ; null : aucun que l'app sache mener. Les lumières partent vers la
 * sortie dont le nom rend le même appareil, sans « port ». La première APC mini (sans « mk2 ») n'en est pas, ni les
 * ports du MiniLab qui servent à autre chose. */
export function reconnaitre(nom: string): PortReconnu | null {
  const n = nom.toLowerCase();
  if (/apc mini mk ?(2|ii)\b/.test(n))
    return /\bnotes\b/.test(n) ? { appareil: 'apc', port: 'notes' } : { appareil: 'apc' };
  if (/mini ?lab ?3(?!\d)/.test(n) && !/\b(din|thru|mcu|hui|alv)\b/.test(n)) return { appareil: 'minilab' };
  return null;
}
