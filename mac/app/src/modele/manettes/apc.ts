// L'APC mini mk2 : quel message est quel bouton, comment l'allumer. Les faits et leurs sources, et ce qui reste à
// vérifier à la main : mac/contrats/MANETTES.md. Un numéro faux se corrige ici, nulle part ailleurs.
import { plusProche } from './palette';
import { CYAN, KICK, TEINTES_COLONNES } from './teintes';
import type { Commande, Message, Octets } from './types';

export const PADS = 64;
const BAS = 0x64;
const DROITE = 0x70;
const SHIFT = 0x7a;
const FADERS = 0x30;
const NB_FADERS = 9;
/** En mode Drum, l'appareil envoie ses pads sur ce canal, à partir de cette note. */
const DRUM = { canal: 9, premiere: 0x40 };

/** Demande le mode Session : les pads sont à l'app, pas aux modes Note et Drum de l'appareil. */
export const SESSION: Octets = [0xf0, 0x47, 0x7f, 0x4f, 0x62, 0x00, 0x01, 0x00, 0xf7];
/** « Bonjour, ici une app, version 1.0.0 », avant tout autre message ; puis le mode Session. */
export const ACCUEIL_APC: readonly Octets[] = [
  [0xf0, 0x47, 0x7f, 0x4f, 0x60, 0x00, 0x04, 0x00, 1, 0, 0, 0xf7],
  SESSION,
];

const reponse = (o: readonly number[], sorte: number): boolean =>
  o[1] === 0x47 && o[3] === 0x4f && o[4] === sorte && o.at(-1) === 0xf7;
/** La place des neuf faders (0 à 127), que l'appareil dit quand on le salue ; null : autre chose. */
export function placesDesFaders(o: readonly number[]): readonly number[] | null {
  return reponse(o, 0x61) && o.length === 7 + NB_FADERS + 1 ? o.slice(7, -1) : null;
}
/** L'appareil dit être passé en mode Note ou Drum. */
export const quitteSession = (o: readonly number[]): boolean => reponse(o, 0x62) && o.length === 9 && o[7] !== 0;

/** Ce qui est imprimé sur les boutons, pour Shift. */
export const IMPRIME = {
  droite: ['CLIP STOP', 'SOLO', 'MUTE', 'REC ARM', 'SELECT', 'DRUM', 'NOTE', 'STOP ALL'],
  bas: ['VOLUME', 'PAN', 'SEND', 'DEVICE', '▲', '▼', '◄', '►'],
} as const;

export function commandeApc(m: Message): Commande | null {
  const n = m.numero;
  if (m.sorte === 'controle') return n >= FADERS && n < FADERS + NB_FADERS ? { nom: 'fader', n: n - FADERS } : null;
  if (m.sorte !== 'note') return null;
  if (m.port === 'notes') return { nom: 'note', n };
  if (m.canal === DRUM.canal) return n >= DRUM.premiere ? { nom: 'pad', n: n - DRUM.premiere } : null;
  if (n < PADS) return { nom: 'pad', n };
  if (n >= BAS && n < BAS + 8) return { nom: 'bas', n: n - BAS };
  if (n >= DROITE && n < DROITE + 8) return { nom: 'droite', n: n - DROITE };
  return n === SHIFT ? { nom: 'shift', n: 0 } : null;
}

// --- Les lumières -------------------------------------------------------------------------------------

/** Les teintes que le plus proche choisit mal : Batterie et Caisse finiraient blanches comme Charley, Kick comme elles.
 * Une teinte qui déplaît à l'œil se change ici. */
const TEINTES_FORCEES: Readonly<Record<string, number>> = { [CYAN]: 36, [KICK]: 37 };
export const TEINTES_APC: readonly number[] = TEINTES_COLONNES.map((t) => TEINTES_FORCEES[t] ?? plusProche(t));
export const BLANC_APC = 3;

/** Les lumières fixes d'un pad, en pour cent, dans l'ordre des canaux qui les choisissent. */
const NIVEAUX = [10, 25, 50, 65, 75, 90, 100];

/** Le canal d'un pad de cette force. « Lumière des pads » dit le plus fort, de 50 à 100 % ; tout le reste est au moins
 * un cran en dessous : une note se distingue de sa tenue même au plus bas. */
export function niveau(force: number, lumiere: number): number {
  const plein = 2 + Math.round(4 * Math.min(Math.max(lumiere || 0, 0), 1));
  if (force >= 1) return plein;
  const vise = (NIVEAUX[plein] ?? 100) * force;
  let mieux = 0;
  for (let k = 1; k < plein; k++) {
    if (Math.abs((NIVEAUX[k] ?? 0) - vise) < Math.abs((NIVEAUX[mieux] ?? 0) - vise)) mieux = k;
  }
  return mieux;
}

/** Tout éteindre, avant de laisser l'appareil. */
export const ADIEU_APC: readonly Octets[] = [
  ...Array.from({ length: PADS }, (_, n) => [0x90, n, 0]),
  ...[BAS, DROITE].flatMap((b) => Array.from({ length: 8 }, (_, k) => [0x90, b + k, 0])),
];
