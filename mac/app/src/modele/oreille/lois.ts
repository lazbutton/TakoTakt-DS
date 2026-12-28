// Les lois d'une ligne de notes, portées de la maquette (outils/maquettes_etabli/theorie.js) sans les changer : la même
// ligne et la même graine rendent la même chose. Du calcul pur, qui ne sait rien d'un projet : une note y est un degré
// de la gamme. Le passage au projet est dans passage.ts.
//
// Ce qui s'y ajoute : un « Monde » dit ce que la maquette savait d'avance (une gamme mineure, des doubles croches). Sans
// en donner un, c'est le sien.
import { borne, GAMMES, MINEUR, mod } from './gamme';
import type { Sorte } from '../projet';

/** Une note : sa place, son degré, sa durée (en pas), sa force (1 : fort). */
export interface Note {
  readonly p: number;
  readonly d: number;
  readonly l: number;
  readonly f: number;
  /** Une loi vient de la poser. */
  readonly neuf?: boolean;
  /** Le pas du projet d'où elle vient : elle emporte ce qu'il porte (ses verrous, sa chance). */
  readonly de?: number;
  /** Hors de la gamme : « d » n'en est que le degré voisin. */
  readonly dehors?: boolean;
}

/** Ce qu'une loi pose : des notes de plus, celles qu'elles remplacent, la longueur du motif après. */
export interface Suite {
  readonly mot: string;
  readonly n?: number;
  readonly ote: readonly Note[];
  readonly notes: readonly Note[];
}

export interface Monde {
  /** Le degré qui sonne juste sur tous les accords, au plus près de celui-ci. */
  readonly calme: (d: number) => number;
  /** Ce que compte une place dans la mesure, de 0 (entre deux) à 4 (le premier temps). */
  readonly poids: (p: number) => number;
  /** D'où part une ligne vide. */
  readonly depart: number;
}

/** Un hasard qui se répète : la même graine, la même idée. Celui de la maquette, au bit près. */
export function hasard(graine: number): () => number {
  let g = (graine * 2654435761) >>> 0;
  return () => {
    g = (Math.imul(g ^ (g >>> 15), 2246822519) + 3266489917) >>> 0;
    return ((g ^ (g >>> 13)) >>> 0) / 4294967296;
  };
}

/** Le hasard d'un dé : de 1 à 6. */
export const jeter = (h: () => number): number => 1 + Math.floor(h() * 6);

/** Les degrés d'une gamme qui sonnent juste sur tous ses accords : les cinq de sa pentatonique, sauf une sensible, qui
 * frotte contre la tonique. */
export const lesCalmes = (demiTons: readonly number[]): readonly number[] =>
  (demiTons[2] === 3 ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).filter((i) => demiTons[i] !== 11);

export const calmeParmi =
  (calmes: readonly number[]) =>
  (d: number): number => {
    for (let e = 0; e < 4; e++) for (const s of [1, -1]) if (calmes.includes(mod(d + s * e, 7))) return d + s * e;
    return d;
  };

/** Le poids d'une place, d'après ce que dure un pas (en impulsions, 24 par noire). */
export const poidsPour =
  (parPas: number) =>
  (p: number): number => {
    const t = p * parPas;
    return t % 96 === 0 ? 4 : t % 48 === 0 ? 3 : t % 24 === 0 ? 2 : t % 12 === 0 ? 1 : 0;
  };

/** Celui de la maquette. */
export const MONDE: Monde = {
  calme: calmeParmi(lesCalmes(GAMMES[MINEUR] ?? [])),
  poids: poidsPour(6),
  depart: 0,
};

const trier = (l: readonly Note[]): Note[] => [...l].sort((a, b) => a.p - b.p);
/** La tonique la plus proche. */
const maison = (d: number): number => 7 * Math.round(d / 7);

// --- Ce qu'est une ligne, ce qu'elle pourrait être -------------------------------------------------------------

export const FORMES = ['ARCH', 'RISE', 'FALL', 'WAVE'] as const;
const COURBES: readonly ((u: number) => number)[] = [
  (u) => Math.sin(Math.PI * u),
  (u) => u,
  (u) => 1 - u,
  (u) => 0.5 + 0.5 * Math.sin(2 * Math.PI * u),
];
const courbeDe = (forme: number): ((u: number) => number) => COURBES[forme] ?? ((u) => u);

export interface Lecture {
  /** Le rang de sa forme dans FORMES. */
  readonly forme: number;
  /** La taille de ses sauts, de 0 à 100. */
  readonly sauts: number;
  readonly combien: number;
  /** La part de silence, de 0 à 100. */
  readonly espace: number;
}

/** Lu dans la ligne, pas retenu à côté. */
export function lireLigne(notes: readonly Note[], n: number): Lecture {
  const l = trier(notes);
  if (l.length === 0) return { forme: 0, sauts: 0, combien: 0, espace: 100 };
  const m = l.reduce((a, q) => a + q.d, 0) / l.length;
  let forme = 0;
  let r = -9;
  COURBES.forEach((c, i) => {
    const y = l.map((q) => c(q.p / n));
    const my = y.reduce((a, b) => a + b, 0) / y.length;
    let [s, u, v] = [0, 0, 0];
    l.forEach((q, k) => {
      const ecart = (y[k] ?? 0) - my;
      s += (q.d - m) * ecart;
      u += (q.d - m) ** 2;
      v += ecart ** 2;
    });
    const parente = s / Math.sqrt(u * v || 1);
    if (parente > r + 0.02) [r, forme] = [parente, i];
  });
  const sauts = l.slice(1).reduce((s, q, i) => s + Math.abs(q.d - (l[i]?.d ?? 0)), 0) / Math.max(1, l.length - 1);
  return {
    forme,
    sauts: Math.round(borne(sauts / 6, 0, 1) * 100),
    combien: l.length,
    espace: Math.round(borne(1 - l.reduce((s, q) => s + q.l, 0) / n, 0, 1) * 100),
  };
}

/** Donner une forme : le rythme reste, les hauteurs suivent la courbe. */
export function former(notes: readonly Note[], n: number, forme: number, { calme }: Monde = MONDE): Note[] {
  const l = trier(notes);
  const D = l.map((q) => q.d);
  const a = Math.min(...D);
  const b = Math.max(...D, a + 4);
  return l.map((q) => ({ ...q, d: calme(Math.round(a + courbeDe(forme)(q.p / n) * (b - a))) }));
}

/** Des sauts plus petits, plus grands : autour de son milieu. « x » : de 0 à 100. */
export function etirer(notes: readonly Note[], x: number, { calme }: Monde = MONDE): Note[] {
  const l = trier(notes);
  if (l.length < 2) return l;
  const m = l.reduce((s, q) => s + q.d, 0) / l.length;
  const la = lireLigne(l, 16).sauts;
  const k = la ? x / la : 1;
  return l.map((q) => ({ ...q, d: calme(Math.round(borne(m + (q.d - m) * k, m - 9, m + 9))) }));
}

/** Plus ou moins de notes : la meilleure place libre, ou celle qui compte le moins. */
export function peupler(notes: readonly Note[], n: number, combien: number, monde: Monde = MONDE): Note[] {
  const { calme, poids, depart } = monde;
  let l = trier(notes);
  while (l.length > Math.max(1, combien)) {
    let k = 0;
    let r = 99;
    l.forEach((q, i) => {
      const v = poids(q.p) + q.l * 0.2 + (i ? 0 : 3);
      if (v < r) [r, k] = [v, i];
    });
    l.splice(k, 1);
  }
  while (l.length < Math.min(n, combien)) {
    let k = -1;
    let r = -9;
    for (let p = 0; p < n; p++) {
      if (l.some((q) => q.p === p)) continue;
      const v = poids(p) + Math.min(4, ...l.map((q) => Math.abs(q.p - p)));
      if (v > r) [r, k] = [v, p];
    }
    if (k < 0) break;
    const a = l.filter((q) => q.p < k).at(-1);
    const b = l.find((q) => q.p > k);
    const d = a && b ? (a.d + b.d) / 2 : (a ?? b ?? { d: depart }).d;
    if (a) l = l.map((q) => (q === a ? { ...q, l: Math.min(q.l, k - q.p) } : q));
    l = trier([...l, { p: k, d: calme(Math.round(d)), l: Math.min(2, (b?.p ?? n) - k), f: 0.75 }]);
  }
  return l;
}

/** Plus ou moins d'air : chaque note tient une part de la place qu'elle a. « espace » : de 0 à 100. */
export function aerer(notes: readonly Note[], n: number, espace: number): Note[] {
  const l = trier(notes);
  return l.map((q, i) => ({
    ...q,
    l: Math.max(0.5, Math.round(((l[i + 1]?.p ?? n) - q.p) * (1 - espace / 100) * 2) / 2),
  }));
}

// --- Ce qu'elle propose ----------------------------------------------------------------------------------------

/** La fin qui manque : la ligne redescend à la maison, pas à pas. Rien si elle y est déjà. */
export function finir(notes: readonly Note[], n: number): Suite | null {
  const q = trier(notes).at(-1);
  if (q === undefined || mod(q.d, 7) === 0) return null;
  const fin = Math.ceil(q.p + Math.min(q.l, 4));
  const but = maison(q.d - 1) > q.d ? maison(q.d - 1) - 7 : maison(q.d - 1);
  const reste = n - fin;
  if (reste < 2) return { mot: 'ENDS HOME', ote: [q], notes: [{ ...q, d: maison(q.d) }] };
  const m = Math.min(3, Math.abs(q.d - but), reste);
  const pas = Math.max(1, Math.min(2, Math.floor(reste / (m + 0.5))));
  return {
    mot: 'ENDS HOME',
    ote: [],
    notes: Array.from({ length: m }, (_, i) => {
      const p = fin + i * pas;
      return i === m - 1
        ? { p, d: but, l: Math.min(4, n - p), f: 0.9 }
        : { p, d: Math.round(q.d + ((but - q.d) * (i + 1)) / m), l: pas, f: 0.7 };
    }),
  };
}

/** Répondre : la même ligne une seconde fois, dont la fin change de direction et rentre. */
export function repondre(notes: readonly Note[], n: number, { calme }: Monde = MONDE): Suite {
  const l = trier(notes);
  const t = Math.max(1, Math.round(l.length * 0.6));
  return {
    mot: 'ANSWER',
    n: 2 * n,
    ote: [],
    notes: [
      ...l.slice(0, t).map((q) => ({ ...q, p: q.p + n })),
      ...l.slice(t).map((q, i, r) => ({
        ...q,
        p: q.p + n,
        d: i === r.length - 1 ? maison(q.d) : calme(q.d + (i % 2 ? -2 : 2)),
      })),
    ],
  };
}

/**
 * La basse qui tombe sur le kick le brouille : la décaler dans le creux d'après.
 * @param surLeKick cette place est-elle un temps où le kick frappe ?
 * @param creux de combien de pas : une croche
 */
export function degager(notes: readonly Note[], surLeKick: (p: number) => boolean, creux = 2): Suite | null {
  const sur = notes.filter((q) => surLeKick(q.p));
  if (sur.length < 2) return null;
  const pris = new Set(notes.map((q) => q.p));
  const bouge = sur.filter((q) => !pris.has(q.p + creux));
  if (bouge.length === 0) return null;
  return {
    mot: 'CLEARS KICK',
    ote: bouge,
    notes: bouge.map((q) => {
      const p = q.p + creux;
      const place = notes.filter((x) => x.p > p).map((x) => x.p - p);
      return { ...q, p, l: Math.max(0.5, Math.min(q.l, creux, ...place)) };
    }),
  };
}

// --- Une idée ------------------------------------------------------------------------------------------------------

/** Une place, et combien elle dure. */
type Tenue = readonly [p: number, l: number];
const CELLULES: readonly (readonly Tenue[])[] = [
  [[0, 3], [3, 1], [4, 6], [12, 2], [14, 2]], // prettier-ignore
  [[0, 4], [4, 2], [6, 4], [10, 6]], // prettier-ignore
  [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], // prettier-ignore
  [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], // prettier-ignore
  [[2, 2], [4, 2], [6, 5], [12, 4]], // prettier-ignore
  [[0, 6], [6, 2], [8, 6], [14, 2]], // prettier-ignore
  [[0, 1], [3, 1], [6, 3], [10, 2], [12, 3]], // prettier-ignore
];
/** Le rang de la forme d'une idée : l'arche deux fois sur cinq. */
const COURBES_IDEE = [0, 0, 1, 2, 3];
const BASSES: readonly (readonly Tenue[])[] = [
  [[2, 1.5], [6, 1.5], [10, 1.5], [14, 1.5]], // prettier-ignore
  [[0, 2], [3, 1], [4, 1], [6, 2], [8, 2], [11, 1], [12, 1], [14, 2]], // prettier-ignore
  [[2, 1], [3, 1], [6, 1], [7, 1], [10, 1], [11, 1], [14, 1], [15, 1]], // prettier-ignore
  [[0, 3], [7, 2], [10, 3]], // prettier-ignore
  [[0, 1], [2, 1], [3, 1], [5, 1], [8, 1], [10, 1], [11, 1], [13, 2]], // prettier-ignore
];
export const ARPEGES: readonly (readonly number[])[] = [
  [0, 2, 4, 7, 4, 2, 0, 4],
  [0, 2, 4, 6, 7, 6, 4, 2],
  [7, 4, 2, 0, 7, 4, 2, 4],
  [0, 4, 2, 7, 4, 9, 7, 4],
  [0, 7, 4, 7, 2, 7, 4, 7],
];
const PLAQUES: readonly (readonly Tenue[])[] = [
  [[0, 6], [6, 4], [10, 6]], // prettier-ignore
  [[2, 1], [6, 1], [10, 1], [14, 1]], // prettier-ignore
  [[0, 15]],
  [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], // prettier-ignore
  [[0, 2], [6, 2], [12, 3]], // prettier-ignore
];
/** Un fût par ligne, un pas par signe : un point, ou sa force de 1 à 9. */
const RYTHMES: readonly (readonly string[])[] = [
  [
    '9...9...9...9...',
    '....9.......9...',
    '..7...7...7...7.',
    '..........7.....',
    '............8...',
    '..............67',
    '...6..5....6....',
    '5...5...5...5...',
  ],
  [
    '9...9...9...9...',
    '....8.......8...',
    '4.7.4.7.4.7.4.7.',
    '..............6.',
    '....7.......7...',
    '................',
    '......5.......5.',
    '................',
  ],
  [
    '9..7..9...9..7..',
    '....9.......9..4',
    '7.5.7.5.7.5.7.5.',
    '..............6.',
    '................',
    '.............56.',
    '...5......5.....',
    '................',
  ],
  [
    '9...9...9...9.7.',
    '....9.......9...',
    '..8...8...8...8.',
    '......6.......6.',
    '................',
    '................',
    '.5..5..5..5..5..',
    '6...6...6...6...',
  ],
  [
    '9.....7.9.......',
    '....9.......9...',
    '6.6.6.6.6.6.6.6.',
    '................',
    '............7...',
    '..........5..5..',
    '................',
    '................',
  ],
];
/** Une idée tient dans une mesure de doubles croches. */
export const MESURE_D_UNE_IDEE = 16;
/** Où vit une basse : deux octaves sous la maison. */
export const GRAVE = -14;

export type Idee =
  { readonly n: number; readonly coups: readonly string[] } | { readonly n: number; readonly notes: readonly Note[] };

/** Une idée neuve pour cette piste, dans son rôle. */
export function idee(role: Sorte, graine: number, { calme }: Monde = MONDE): Idee {
  const h = hasard(graine + 3);
  const n = MESURE_D_UNE_IDEE;
  const un = <T>(l: readonly T[]): T => l[Math.floor(h() * l.length)] as T;
  const f = (p: number): number => (p % 4 === 0 ? 0.95 : p % 2 === 0 ? 0.8 : 0.65);
  switch (role) {
    case 'batterie':
      return { n, coups: [...un(RYTHMES)] };
    case 'basse':
      return {
        n,
        notes: un(BASSES).map(([p, l], i) => ({
          p,
          l,
          f: f(p),
          d: GRAVE + (i === 0 ? 0 : un([0, 0, 0, 7, 7, 4, 6, 2])),
        })),
      };
    case 'arpege': {
      const l = un(ARPEGES);
      const pas = un([2, 2, 1]);
      return {
        n,
        notes: Array.from({ length: n / pas }, (_, i) => ({
          p: i * pas,
          l: pas * 0.8,
          f: f(i * pas),
          d: l[i % 8] ?? 0,
        })),
      };
    }
    case 'accords': {
      const d = un([4, 6, 7]);
      return {
        n,
        notes: un(PLAQUES).map(([p, l], i) => ({ p, l, f: f(p), d: d + (i % 3 === 2 ? un([0, -2]) : 0) })),
      };
    }
    case 'melodie': {
      const c = un(CELLULES);
      const courbe = courbeDe(un(COURBES_IDEE));
      const bas = un([0, 2]);
      const large = un([4, 5, 7]);
      return {
        n,
        notes: c.map(([p, l]) => ({
          p,
          l,
          f: f(p),
          d: calme(Math.round(bas + courbe(p / 15) * large + (h() - 0.5) * 2.4)),
        })),
      };
    }
  }
}

// --- Une variation ---------------------------------------------------------------------------------------------------

/**
 * Le tri de V8 pour moins de soixante-quatre éléments (une suite déjà rangée, puis une insertion par dichotomie), écrit
 * ici parce que la maquette trie avec une comparaison qui tire au hasard : l'ordre dépend alors de l'algorithme, et
 * celui de WebKit, sur l'iPhone, n'est pas celui du Mac. Ainsi la même graine rend la même variation partout.
 */
function trierAuHasard<T>(entree: readonly T[], comparer: (a: T, b: T) => number): T[] {
  const l = [...entree];
  const a = (i: number): T => l[i] as T;
  if (l.length < 2) return l;
  let range = 2;
  const descend = comparer(a(1), a(0)) < 0;
  while (range < l.length && comparer(a(range), a(range - 1)) < 0 === descend) range++;
  if (descend) l.splice(0, range, ...l.slice(0, range).reverse());
  for (let i = range; i < l.length; i++) {
    const x = a(i);
    let [g, d] = [0, i];
    while (g < d) {
      const m = g + ((d - g) >> 1);
      if (comparer(x, a(m)) < 0) d = m;
      else g = m + 1;
    }
    l.splice(i, 1);
    l.splice(g, 0, x);
  }
  return l;
}

/** Les notes qu'une variation change : celles qui comptent le moins, à un hasard près ; la moitié au plus. */
function choisir(l: readonly Note[], h: () => number, de: number, poids: Monde['poids']): number[] {
  const p = (i: number): number => poids(l[i]?.p ?? 0);
  const k = Math.max(1, Math.min(Math.ceil(l.length / 2), de));
  const ordre = trierAuHasard([...l.keys()], (a, b) => p(a) - p(b) + (h() - 0.5) * 2);
  // Une note hors de la gamme reste où elle est.
  return ordre.filter((i) => l[i]?.dehors !== true).slice(0, k);
}

/** Une variation : quelques notes changent, le reste ne bouge pas. « de » : combien, au plus. */
export function varier(notes: readonly Note[], graine: number, de: number, monde: Monde = MONDE): Note[] {
  const { calme, poids } = monde;
  const h = hasard(graine + 11);
  const l = trier(notes);
  for (const i of choisir(l, h, de, poids)) {
    const q = l[i];
    if (q === undefined) continue;
    const c = h();
    if (c < 0.62 || q.l < 2) {
      const d = calme(q.d + (h() < 0.5 ? -1 : 1) * (1 + Math.floor(h() * 3)));
      // Retombée sur elle-même : la voisine du dessus ; celle du dessous, au bout d'une échelle qui s'arrête là.
      const autre = calme(d + 2);
      l[i] = { ...q, d: d !== q.d ? d : autre !== d ? autre : calme(d - 2), neuf: true };
    } else {
      const m = Math.max(1, Math.floor(q.l / 2));
      l.push({ p: q.p + m, d: calme(q.d + (h() < 0.5 ? 2 : -2)), l: q.l - m, f: 0.65, neuf: true });
      l[i] = { ...q, l: m };
    }
  }
  return trier(l);
}

/**
 * La même pour une piste dont l'accord décide les notes (les accords, l'arpège) : la maquette leur changeait une
 * hauteur qu'un projet n'a pas. Une note qui dure se coupe en deux ; une courte change de force.
 */
export function varierLeRythme(notes: readonly Note[], graine: number, de: number, { poids }: Monde = MONDE): Note[] {
  const l = trier(notes);
  for (const i of choisir(l, hasard(graine + 11), de, poids)) {
    const q = l[i];
    if (q === undefined) continue;
    if (q.l < 2) {
      l[i] = { ...q, f: q.f > 0.7 ? 0.45 : 0.95, neuf: true };
      continue;
    }
    const m = Math.max(1, Math.floor(q.l / 2));
    l.push({ p: q.p + m, d: q.d, l: q.l - m, f: 0.65, neuf: true });
    l[i] = { ...q, l: m };
  }
  return trier(l);
}

/** Les fûts qu'une variation touche : ni le kick, ni le clap. */
const VARIENT = [1, 2, 3, 5, 6, 7];
/** Une variation d'un rythme : des frappes en plus, d'autres en moins ; la caisse garde ses temps. */
export function varierLesCoups(coups: readonly string[], graine: number, de: number): string[] {
  const h = hasard(graine + 17);
  const R = coups.map((c) => [...c]);
  for (let i = 0; i < de + 1; i++) {
    const f = VARIENT[Math.floor(h() * 6)] ?? 1;
    const ligne = R[f] ?? [];
    const s = Math.floor(h() * ligne.length);
    if (f === 1 && s % 8 === 4) continue;
    ligne[s] = ligne[s] === '.' ? String(4 + Math.floor(h() * 4)) : '.';
  }
  return R.map((r) => r.join(''));
}
