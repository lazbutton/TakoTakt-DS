// Le dernier message d'un appareil, en clair : « pad, rangée 3, colonne 5, enfoncé ».
import type { Commande, NomAppareil } from '../../../modele/manettes';
import { MANETTES_PAGES } from '../../textes/manettes-pages';

const T = MANETTES_PAGES.dernier;

export interface Recu {
  readonly octets: readonly number[];
  readonly commande: Commande | null;
}

/** La commande, dite comme on la montre sur l'appareil (rangées depuis le haut, numéros depuis 1). */
function nomDe(appareil: NomAppareil, c: Commande, note: number): string {
  switch (c.nom) {
    case 'pad':
      if (appareil === 'minilab') return T.padMinilab(c.n < 8 ? 'A' : 'B', (c.n % 8) + 1);
      return T.pads(8 - Math.floor(c.n / 8), (c.n % 8) + 1);
    case 'bas':
      return T.bas(c.n + 1);
    case 'droite':
      return T.droite(c.n + 1);
    case 'shift':
      return T.shift;
    case 'fader':
      return appareil === 'apc' && c.n === 8 ? T.general : T.fader(c.n + 1);
    case 'molette':
      return T.molette(c.n + 1);
    case 'centrale':
      return T.centrale(c.n === 1);
    case 'pousser':
      return T.pousser(c.n === 1);
    case 'bande':
      return T.bande;
    case 'shift_pad':
      return T.shiftPad(c.n + 1);
    case 'note':
      return T.note(note);
  }
}

/** Les octets en hexadécimal, comme dans le contrat : « 90 0B 7F ». */
export const enHexa = (octets: readonly number[]): string =>
  octets.map((o) => o.toString(16).toUpperCase().padStart(2, '0')).join(' ');

/** La phrase, sans « Dernier message ». « octets » en hexadécimal vient à part (enHexa). */
export function direMessage(appareil: NomAppareil, recu: Recu): string {
  const [etat = 0, numero = 0, deux = 0] = recu.octets;
  if (etat === 0xf0) return T.systeme;
  const sorte = etat & 0xf0;
  const quoi = recu.commande === null ? T.inconnu : nomDe(appareil, recu.commande, numero);
  if (sorte === 0x80 || (sorte === 0x90 && deux === 0)) return `${quoi}, ${T.relache}`;
  if (sorte === 0x90) return `${quoi}, ${T.enfonce}`;
  if (sorte === 0xa0) return `${quoi}, ${T.pression(deux)}`;
  if (sorte === 0xd0) return `${quoi}, ${T.pression(numero)}`;
  return `${quoi}, ${T.valeur(deux)}`;
}
