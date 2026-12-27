// Ce dont sont faits les dessins des écrans : des traits, des aires, des rectangles, des ronds, des mots, aux
// teintes de l'app. Traces.svelte les pose en SVG.

export type Trace =
  | { t: 'ligne'; x1: number; y1: number; x2: number; y2: number; c: string; e?: number; tirets?: string }
  | { t: 'chemin'; d: string; c?: string; e?: number; fond?: string; opacite?: number }
  | { t: 'rect'; x: number; y: number; l: number; h: number; c: string; r?: number }
  | { t: 'rond'; x: number; y: number; r: number; c: string; bord?: string; e?: number }
  | {
      t: 'mot';
      x: number;
      y: number;
      texte: string;
      c: string;
      taille?: number;
      graisse?: number;
      ancre?: 'start' | 'middle' | 'end';
    };

/** La teinte de la piste sur l'encre de l'écran, de 0 (l'écran) à 1 (la teinte). */
export const mel = (t: number): string =>
  `color-mix(in srgb, var(--piste) ${Math.round(Math.min(Math.max(t, 0), 1) * 100)}%, var(--ecran))`;

export const PISTE = 'var(--piste)';
export const BORD = 'var(--bord)';
export const CREUX = 'var(--creux)';
export const FILET = 'var(--filet)';
export const BLANC = 'var(--blanc)';
export const LEGENDE = 'var(--legende)';
export const ECRAN = 'var(--ecran)';
export const ENCRE = 'var(--encre)';

const n = (x: number): string => (Math.round(x * 100) / 100).toString();

export const chemin = (points: readonly (readonly [number, number])[], ferme = false): string =>
  'M' + points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + (ferme ? 'Z' : '');

/** L'aire entre une courbe et la ligne de hauteur y. */
export function aire(points: readonly (readonly [number, number])[], y: number, opacite = 0.14): Trace {
  const [premier, dernier] = [points[0], points.at(-1)];
  if (premier === undefined || dernier === undefined) return { t: 'chemin', d: '', fond: PISTE, opacite };
  return { t: 'chemin', d: chemin([...points, [dernier[0], y], [premier[0], y]], true), fond: PISTE, opacite };
}

export const trait = (points: readonly (readonly [number, number])[], c = PISTE, e = 2): Trace => ({
  t: 'chemin',
  d: chemin(points),
  c,
  e,
});

export const ligne = (x1: number, y1: number, x2: number, y2: number, c = BORD, e = 1, tirets?: string): Trace => ({
  t: 'ligne',
  x1,
  y1,
  x2,
  y2,
  c,
  e,
  ...(tirets === undefined ? {} : { tirets }),
});

/** Un hasard semé : le même dessin à chaque fois (mulberry32). */
export function hasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un axe en octaves posé de x0 à x1, et son inverse. */
export function axeHz(fmin: number, fmax: number, x0: number, x1: number) {
  const octaves = Math.log(fmax / fmin);
  return {
    fmin,
    fmax,
    x: (f: number): number => x0 + ((x1 - x0) * Math.log(f / fmin)) / octaves,
    hz: (x: number): number => fmin * Math.exp(((x - x0) / (x1 - x0)) * octaves),
    /** La fréquence à la part u (0 à 1) de l'axe. */
    en: (u: number): number => fmin * Math.exp(u * octaves),
  };
}

/** Les n points d'une courbe de x = de à a. */
export function echantillons(
  nombre: number,
  de: number,
  a: number,
  f: (x: number) => readonly [number, number],
): [number, number][] {
  return Array.from({ length: nombre }, (_, i) => {
    const [x, y] = f(de + ((a - de) * i) / (nombre - 1));
    return [x, y];
  });
}
