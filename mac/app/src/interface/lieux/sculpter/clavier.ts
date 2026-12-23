// Les touches du petit clavier d'essai (clavier() des maquettes) : vingt-deux blanches depuis un si, et leurs noires.
// Essayé dans essais/unitaires/grille-sculpter.test.ts.
export interface Touche {
  readonly note: number;
  readonly noire: boolean;
  readonly x: number;
  readonly l: number;
  readonly h: number;
}
export const BLANCHES = 22;
const BLANCHE = [true, false, true, false, true, true, false, true, false, true, false, true];
const estBlanche = (note: number): boolean => BLANCHE[((note % 12) + 12) % 12] === true;

/** Les touches depuis « premiere » (une blanche), sur l × h : les blanches, puis les noires, qui passent devant. */
export function touchesDe(premiere: number, l: number, h: number, blanches = BLANCHES): Touche[] {
  const large = l / blanches;
  const notes: number[] = [];
  for (let n = premiere; notes.length < blanches && n <= 127; n++) if (estBlanche(n)) notes.push(n);
  return [
    ...notes.map((note, k): Touche => ({ note, noire: false, x: k * large, l: large, h })),
    ...notes
      .slice(0, -1)
      .flatMap((note, k): Touche[] =>
        (notes[k + 1] ?? 0) - note === 2
          ? [{ note: note + 1, noire: true, x: (k + 1) * large - large * 0.3, l: large * 0.6, h: h * 0.6 }]
          : [],
      ),
  ];
}

/** La note sous ce point (les noires d'abord), et sa force : plus bas sur la touche, plus fort. */
export function sousLeDoigt(
  touches: readonly Touche[],
  x: number,
  y: number,
): { note: number; velocite: number } | null {
  const t = touches.findLast((k) => x >= k.x && x < k.x + k.l && y >= 0 && y < k.h);
  if (t === undefined) return null;
  return { note: t.note, velocite: Math.round(Math.min(Math.max(40 + 80 * (y / (t.h * 0.9)), 1), 120)) };
}

/** Le si du début qui montre toutes ces notes, sinon la plus grave : celui d'avant s'il va encore. */
export function premiereQuiMontre(premiere: number, notes: readonly number[]): number {
  if (notes.length === 0) return premiere;
  const bas = Math.min(...notes);
  const haut = Math.max(...notes);
  let p = premiere;
  while (haut > p + 36 && p + 12 <= 95) p += 12;
  while (bas < p && p - 12 >= -1) p -= 12;
  return Math.max(p, 0);
}
