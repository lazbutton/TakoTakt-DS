// Les petits tracés des sources et des formes d'onde, ceux de la maquette (mini_onde et mini_source
// d'outils/maquettes_mac.py) : des points, x de 0 à 1 et y de −1 à 1.
import { FORME, formeLfo } from './lois';

export type Trace = readonly (readonly [number, number])[];

const points = (n: number, f: (i: number) => [number, number]): Trace => Array.from({ length: n }, (_, i) => f(i));

const SINUS = points(25, (i) => [i / 24, Math.sin((2 * Math.PI * i) / 24)]);
const HASARD: Trace = [
  [0, 0.2],
  [0.17, 0.2],
  [0.17, -0.7],
  [0.34, -0.7],
  [0.34, 0.9],
  [0.5, 0.9],
  [0.5, -0.2],
  [0.67, -0.2],
  [0.67, 0.5],
  [0.84, 0.5],
  [0.84, -0.9],
  [1, -0.9],
];
const DESSIN: Trace = [
  [0, 1],
  [0.2, -0.9],
  [0.2, 0.8],
  [0.42, -0.9],
  [0.42, 0.6],
  [0.6, -0.5],
  [0.6, 1],
  [1, -1],
];

/** La forme d'un bouton du LFO, par son rang dans lfo.forme ; une forme à venir se trace par sa loi. */
export function traceDeForme(forme: number): Trace {
  switch (forme) {
    case FORME.sinus:
      return SINUS;
    case FORME.tri:
      return [
        [0, 0],
        [0.25, 1],
        [0.75, -1],
        [1, 0],
      ];
    case FORME.scie:
      return [
        [0, -1],
        [1, 1],
        [1, -1],
      ];
    case FORME.descente:
      return [
        [0, -1],
        [0, 1],
        [1, -1],
      ];
    case FORME.carre:
      return [
        [0, -1],
        [0, 1],
        [0.5, 1],
        [0.5, -1],
        [1, -1],
        [1, 1],
      ];
    case FORME.escalier:
      return [
        [0, -1],
        [0.2, -1],
        [0.2, -0.4],
        [0.4, -0.4],
        [0.4, 0.2],
        [0.6, 0.2],
        [0.6, 0.7],
        [0.8, 0.7],
        [0.8, 1],
        [1, 1],
      ];
    case FORME.hasard:
      return HASARD;
    case FORME.dessin:
      return DESSIN;
    default:
      return points(33, (i) => [i / 32, formeLfo(forme, (i % 32) / 32, [])]);
  }
}

const ENVELOPPE: Trace = [
  [0, -1],
  [0.06, 1],
  [0.5, -0.4],
  [0.72, -0.4],
  [1, -1],
];

const SOURCES: Readonly<Record<string, Trace>> = {
  env_ampli: ENVELOPPE,
  env_filtre: ENVELOPPE,
  env_mod: [
    [0, -1],
    [0.5, 1],
    [0.75, 0.1],
    [1, -1],
  ],
  lfo1: SINUS,
  lfo2: DESSIN,
  lfo3: HASARD,
  lfo4: SINUS,
  suiveur: [
    [0, -1],
    [0.04, 1],
    [0.24, -1],
    [0.5, -1],
    [0.54, 1],
    [0.74, -1],
    [1, -1],
  ],
  velocite: [
    [0, -1],
    [1, 1],
  ],
  note: [
    [0, -1],
    [0.2, -1],
    [0.2, -0.5],
    [0.4, -0.5],
    [0.4, 0],
    [0.6, 0],
    [0.6, 0.5],
    [0.8, 0.5],
    [0.8, 1],
    [1, 1],
  ],
  molette: [
    [0, -1],
    [0.5, -0.2],
    [1, 1],
  ],
  toucher: [
    [0, -1],
    [0.35, -0.8],
    [0.6, 0.8],
    [1, 0.9],
  ],
  hasard: points(17, (i) => [i / 16, (((i * 7919) % 13) - 6) / 6]),
};

/** Le tracé d'une source de la grille ; null : elle n'en a pas (une macro). */
export const traceDeSource = (id: string): Trace | null => SOURCES[id] ?? null;
