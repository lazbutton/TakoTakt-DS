// L'HARMONIE : un arc. Plus l'accord est loin de la maison, plus la corde est tirée ; à la maison, elle est au repos. On
// tire la corde, l'accord suit. En bas, les quatre accords ; en pointillé, celui que l'app essaierait à cette place, et où
// il tirerait.
// Porté de outils/maquettes_etabli/ecrans/arc.js, sans rien y changer.
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import { bezier, cadre, fin, finAuCentre, largeurPetit, mel, petit, type Point } from './outils.js';

const X = 91;
const Y = 23;
const HAUT = 20;

/** Où la main tient la corde, pour une tension de 0 à 1 ; et l'inverse. */
export const main = (q: number): number => X - 3 - 30 * q;
export const tensionA = (x: number): number => (X - 3 - x) / 30;

const pointe = (q: number, s: number): Point => [X - 3 * q, Y + s * (HAUT - 3.2 * q)];

export interface Etat {
  /** Le nom des quatre accords, et leur tension de 0 à 1. */
  readonly accords: readonly string[];
  readonly tensions: readonly number[];
  /** Celui qu'on règle. */
  readonly choisi: number;
  /** Celui qu'on entend ; −1 : à l'arrêt. */
  readonly joue: number;
  /** Ce que l'app essaierait à la place du choisi : son nom et sa tension. */
  readonly propose?: readonly [string, number] | null;
  /** La tension, pendant qu'on tire la corde. */
  readonly tire?: number | undefined;
  /** Ceux à qui l'app a quelque chose à proposer. */
  readonly aide?: readonly number[];
}
/** La place de ce que l'app propose, qu'on touche pour le prendre. */
export interface Zone {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}

export function dessiner(T: Fine, { accords, tensions, choisi, joue, propose, tire, aide }: Etat): Zone | null {
  const q = tire ?? tensions[choisi] ?? 0;
  const m = main(q);
  const [haut, bas] = [-1, 1].map((s): Point[] => {
    const [a, b] = pointe(q, s);
    return [
      [a + 4.5, b + s * 2.4],
      ...bezier([a + 1.2, b + s * 0.8], [a - 0.6, b - s * 1.4], [X + 14, Y + s * 9], [X + 13.5, Y], 24),
    ];
  }) as [Point[], Point[]];
  T.trait([...haut, ...bas.reverse().slice(1)], 13, { e: 1.35 });
  T.trait([pointe(q, -1), [m, Y], pointe(q, 1)], 15, { e: tire === undefined ? 1 : 1.3 });
  T.trait(
    [
      [m, Y],
      [121, Y],
    ],
    15,
  );
  T.trait(
    [
      [117, Y - 3],
      [121, Y],
      [117, Y + 3],
    ],
    15,
  );
  let zone: Zone | null = null;
  if (propose && tire === undefined) {
    const [nom, tq] = propose;
    const p = main(tq);
    const w = largeurPetit(nom) + 6;
    const x = Math.min(p, m) - w - 3;
    if (Math.abs(p - m) > 1.5)
      for (const s of [-1, 1])
        T.trait(
          [
            [p, Y],
            [mel(p, pointe(q, s)[0], 0.86), mel(Y, pointe(q, s)[1], 0.86)],
          ],
          12,
          { tirets: [1.6, 1.9] },
        );
    T.trait(cadre(x, Y - 4, w, 9, 1), 14, { tirets: [1.6, 1.6] });
    petit(T, Math.round(x + 3), Y - 2, nom, 15);
    zone = { x: x - 2, y: Y - 7, l: w + 6, h: 15 };
  }
  fin(T, 1, 1, accords[choisi] ?? '', 4, 15);
  petit(T, 1, 23, q > 0.62 ? 'TENSE' : q > 0.05 ? 'AWAY' : 'HOME', 7);
  accords.forEach((a, i) => {
    const cx = 16 + i * 32;
    finAuCentre(T, cx, 50, a, 3, i === joue || (joue < 0 && i === choisi) ? 15 : 7);
    if (i === choisi)
      T.trait(
        [
          [cx - 4, 45.5],
          [cx + 4, 45.5],
        ],
        11,
      );
    else if (aide?.includes(i))
      T.trait(
        [
          [cx - 4, 45.5],
          [cx + 4, 45.5],
        ],
        12,
        { tirets: [1.4, 1.6] },
      );
  });
  return zone;
}
