// Les touches d'un clavier dessiné : où elles sont, et laquelle est sous le doigt. Essayé dans
// essais/unitaires/touches.test.ts.
import { ecrireEnLigne, reglage } from '../../gen/registre';

const BLANCHES = [0, 2, 4, 5, 7, 9, 11] as const;
/** Le nom d'une note : C3 pour 60, comme la DS. */
const NOTE = reglage('pas.note');
export const nomDeNote = (note: number): string => ecrireEnLigne(NOTE, note);

export interface Touche {
  note: number;
  x: number;
  largeur: number;
  hauteur: number;
}

export interface Touches {
  blanches: readonly Touche[];
  noires: readonly Touche[];
}

/** Les touches de « octaves » octaves et un do, depuis la note « premiere » (un do), sur l × h. */
export function toutesLesTouches(l: number, h: number, premiere: number, octaves: number): Touches {
  const n = octaves * 7 + 1;
  const pas = l / n;
  const blanches: Touche[] = [];
  const noires: Touche[] = [];
  for (let i = 0; i < n; i++) {
    const note = premiere + Math.floor(i / 7) * 12 + (BLANCHES[i % 7] ?? 0);
    blanches.push({ note, x: i * pas, largeur: pas, hauteur: h });
    if ([0, 1, 3, 4, 5].includes(i % 7) && i < n - 1) {
      noires.push({ note: note + 1, x: (i + 1) * pas - pas * 0.3, largeur: pas * 0.6, hauteur: h * 0.62 });
    }
  }
  return { blanches, noires };
}

/** La note sous ce point (les noires d'abord), et sa vélocité : plus bas sur la touche, plus fort. */
export function sousLeDoigt(t: Touches, x: number, y: number): { note: number; velocite: number } | null {
  const touche = (k: Touche): boolean => x >= k.x && x < k.x + k.largeur && y >= 0 && y < k.hauteur;
  const k = t.noires.find(touche) ?? t.blanches.find(touche);
  if (k === undefined) return null;
  return { note: k.note, velocite: Math.round(Math.min(Math.max(30 + 97 * (y / (k.hauteur * 0.9)), 1), 127)) };
}
