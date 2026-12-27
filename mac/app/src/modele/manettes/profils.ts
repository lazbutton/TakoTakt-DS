// À quel appareil est ce port. Les noms, et ce qui n'en est pas vérifié : mac/contrats/MANETTES.md.
import { CONTROLES_DE_L_APP } from './minilab';
import type { Evenement, Message, NomAppareil } from './types';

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

/** Ce qui, d'un appareil, va à l'app au lieu de jouer une note : ses canaux (un bit par canal, le premier vaut 1) et,
 * sur les autres canaux, ces contrôles. L'APC n'a pas de clavier : tout est à l'app. */
export const SURFACE: Readonly<
  Record<NomAppareil, { readonly canaux: number; readonly controles: readonly number[] }>
> = {
  apc: { canaux: 0xffff, controles: [] },
  minilab: { canaux: 1 << 9, controles: CONTROLES_DE_L_APP },
};

const SORTES = new Map<number, Message['sorte']>([
  [0x80, 'note'],
  [0x90, 'note'],
  [0xa0, 'pression'],
  [0xb0, 'controle'],
  [0xd0, 'pression_canal'],
]);

/** Un message MIDI entier, en octets, tel qu'un appareil l'envoie ; null : rien pour une manette (l'horloge, la
 * hauteur, un message coupé). « heure » est en ms. */
export function depuisOctets(d: PortReconnu, octets: ArrayLike<number>, heure?: number): Evenement | null {
  const o = Array.from(octets);
  const [etat = 0, un, deux] = o;
  if (etat === 0xf0) {
    return o.length > 1 && o.at(-1) === 0xf7 ? { appareil: d.appareil, sorte: 'exclusif', octets: o } : null;
  }
  const sorte = SORTES.get(etat & 0xf0);
  if (sorte === undefined || un === undefined) return null;
  const quand = heure === undefined ? {} : { heure };
  const commun = { ...d, ...quand, sorte, canal: etat & 0x0f };
  if (sorte === 'pression_canal') return { ...commun, numero: 0, valeur: un };
  if (deux === undefined) return null;
  return { ...commun, numero: un, valeur: (etat & 0xf0) === 0x80 ? 0 : deux };
}
