// La gamme du morceau, pour les pads en vue Notes et pour ramener une note. Les intervalles des sept premières sont ceux
// de GAMMES, dans source/coeur/accords.c, dans l'ordre de morceau.mode (un essai compare) ; la huitième, le phrygien
// dominant, n'est pas à la console.
import { reglage } from '../../gen/registre';
import { valeurParmi, type Projet } from '../projet';

export const GAMMES: readonly (readonly number[])[] = [
  [0, 2, 4, 5, 7, 9, 11],
  [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 4, 6, 7, 9, 11],
  [0, 2, 4, 5, 7, 9, 10],
  [0, 2, 3, 5, 7, 8, 11],
  [0, 1, 4, 5, 7, 8, 10],
];

export interface Tonalite {
  readonly tonique: number;
  readonly gamme: readonly number[];
}

export function tonaliteDe(p: Projet): Tonalite {
  const v = p.morceau.reglages;
  return {
    tonique: valeurParmi(v, reglage('morceau.tonique')),
    gamme: GAMMES[valeurParmi(v, reglage('morceau.mode'))] ?? [],
  };
}

/** Les octaves dont la vue Notes peut se décaler. */
export const OCTAVE_MAX = 1;

/** La note d'un pad de l'APC en vue Notes : une octave par rangée, de la tonique à la tonique du dessus ; null : trop
 * haut. Sans décalage, C3 (60) est dans la cinquième rangée depuis le bas. */
export function noteDuPad(pad: number, t: Tonalite, octave: number): number | null {
  const [rangee, colonne] = [Math.floor(pad / 8), pad % 8];
  const note = t.tonique + 12 * (1 + octave + rangee) + (t.gamme[colonne] ?? 12);
  return note >= 0 && note <= 127 ? note : null;
}

/** La note de la gamme la plus proche ; à égale distance, celle du dessous. */
export function ramener(note: number, t: Tonalite): number {
  for (let d = 0; d < 12; d++) {
    for (const n of [note - d, note + d]) {
      if (n >= 0 && n <= 127 && t.gamme.includes((((n - t.tonique) % 12) + 12) % 12)) return n;
    }
  }
  return note;
}
