// L'onde d'un oscillateur telle que l'écran la dessine : les mêmes formes et les mêmes torsions que le moteur
// (voix/oscillateurs/unite.h), sans anti-repliement ; ses harmoniques, pour les spectres et le fil. Le son ne
// passe jamais par ici : ce ne sont que des courbes à montrer. Essayé dans essais/unitaires/son-ondes.test.ts.
import { cadre, type Harmoniques } from './tables';

/** Les choix de « osc.onde » et de « osc.torsion », dans l'ordre du registre. */
export const ONDE = { scie: 0, carre: 1, tri: 2, sinus: 3, bruit: 4, table: 5 } as const;
export const TORSION = { non: 0, courbure: 1, pli: 2, synchro: 3, miroir: 4, largeur: 5 } as const;

export interface Osc {
  onde: number;
  torsion: number;
  /** De 0 à 100 %. */
  quantite: number;
  table: number;
  position: number;
}

/** Le reste d'une division, toujours positif. */
const tour = (x: number): number => x - Math.floor(x);

/** Un hasard semé par la place : le bruit se dessine toujours pareil. */
const hasard = (x: number): number => 2 * tour(Math.sin((Math.floor(tour(x) * 64) + 1) * 12.9898) * 43758.5453) - 1;

/** La valeur d'une table en un point : la somme de ses harmoniques. */
function somme(h: Harmoniques, x: number): number {
  let v = 0;
  for (let k = 1; k < h.amplitude.length; k++) {
    const a = h.amplitude[k] ?? 0;
    if (a !== 0) v += a * Math.sin(2 * Math.PI * k * x + (h.phase[k] ?? 0));
  }
  return v;
}

/** La forme d'une onde classique à la place x de son cycle (0 à 1) : la scie part de −1, le carré et le triangle
 * de +1, le sinus de 0 (les mêmes qu'à la DS). */
function classique(onde: number, x: number): number {
  switch (onde) {
    case ONDE.scie:
      return 2 * x - 1;
    case ONDE.carre:
      return x < 0.5 ? 1 : -1;
    case ONDE.tri:
      return Math.abs(4 * x - 2) - 1;
    case ONDE.bruit:
      return hasard(x);
    default:
      return Math.sin(2 * Math.PI * x);
  }
}

/** La place de l'onde que la torsion fait lire à la place phi de son cycle. */
function deformer(torsion: number, q: number, phi: number): number {
  switch (torsion) {
    case TORSION.courbure: {
      const k = 2 ** (-3 * q);
      return phi / (phi + k * (1 - phi));
    }
    case TORSION.synchro:
      return tour(2 ** (3 * q) * phi);
    case TORSION.miroir: {
      const s = 1 - 0.5 * q;
      return phi <= s ? phi : 2 * s - phi;
    }
    case TORSION.largeur: {
      const w = 0.5 - 0.45 * q;
      return phi <= w ? (phi * 0.5) / w : 0.5 + ((phi - w) * 0.5) / (1 - w);
    }
    default:
      return phi;
  }
}

/** Le pli : la valeur passe par un sinus, ramenée à la crête 1 tant que l'angle n'atteint pas le quart de tour. */
function plier(v: number, q: number): number {
  const angle = Math.max(4 * Math.PI * q, 1e-3);
  const norme = angle < Math.PI / 2 ? 1 / Math.sin(angle) : 1;
  return Math.sin(angle * v) * norme;
}

/** Le cadre de la table d'un oscillateur, une fois pour tous ses points. */
const cadreDe = (o: Osc): Harmoniques | null => (o.onde === ONDE.table ? cadre(o.table, o.position / 100) : null);

/** La valeur à la place x (0 à 1, plus les tours) du cycle : l'onde tordue, sans normalisation. */
function valeur(o: Osc, h: Harmoniques | null, x: number): number {
  const q = Math.min(Math.max(o.quantite / 100, 0), 1);
  const phi = tour(x);
  const torsion = o.onde === ONDE.bruit ? TORSION.non : o.torsion;
  const psi = torsion === TORSION.non || q === 0 ? phi : deformer(torsion, q, phi);
  const v = h === null ? classique(o.onde, psi) : somme(h, psi);
  return torsion === TORSION.pli && q > 0 ? plier(v, q) : v;
}

/** La crête du cadre d'une table, pour la ramener à 1. */
function crete(h: Harmoniques): number {
  let max = 0;
  for (let i = 0; i < 128; i++) max = Math.max(max, Math.abs(somme(h, i / 128)));
  return max || 1;
}

/** « n » points sur « cycles » cycles, à partir de la place « phase » (en cycles), de −1 à 1. */
export function onde(o: Osc, n: number, cycles: number, phase = 0): Float64Array {
  const h = cadreDe(o);
  const c = h === null ? 1 : crete(h);
  const sortie = new Float64Array(n);
  for (let i = 0; i < n; i++) sortie[i] = valeur(o, h, phase + (cycles * i) / (n - 1)) / c;
  // La Largeur retire la composante continue, comme le moteur.
  if (o.torsion === TORSION.largeur && o.quantite > 0) {
    let moyenne = 0;
    for (let i = 0; i < 128; i++) moyenne += valeur(o, h, i / 128) / c / 128;
    for (let i = 0; i < n; i++) sortie[i] = (sortie[i] ?? 0) - moyenne;
  }
  return sortie;
}

// --- Les harmoniques -------------------------------------------------------------------------------

/** Un spectre : l'amplitude et la phase (celle d'un sinus) des harmoniques 1 à n, rangées de 0 à n − 1. */
export interface Spectre {
  amplitude: Float64Array;
  phase: Float64Array;
}

export const BANDES = 32;
const ECHANTILLONS = 128;

export const spectreNul = (n = BANDES): Spectre => ({ amplitude: new Float64Array(n), phase: new Float64Array(n) });

/** Les harmoniques d'un cycle échantillonné (ECHANTILLONS points d'un tour, sans le dernier). */
export function analyser(cycle: ArrayLike<number>, n = BANDES): Spectre {
  const s = spectreNul(n);
  const m = cycle.length;
  for (let k = 1; k <= n; k++) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < m; i++) {
      const a = (2 * Math.PI * k * i) / m;
      re += (cycle[i] ?? 0) * Math.cos(a);
      im += (cycle[i] ?? 0) * Math.sin(a);
    }
    s.amplitude[k - 1] = (2 * Math.hypot(re, im)) / m;
    // x = a·sin(2πkφ + p) : la part en cosinus donne sin(p), celle en sinus cos(p).
    s.phase[k - 1] = Math.atan2(re, im);
  }
  return s;
}

/** Les harmoniques de l'onde d'un oscillateur. */
export function spectre(o: Osc, n = BANDES): Spectre {
  const h = cadreDe(o);
  const c = h === null ? 1 : crete(h);
  const cycle = new Float64Array(ECHANTILLONS);
  for (let i = 0; i < ECHANTILLONS; i++) cycle[i] = valeur(o, h, i / ECHANTILLONS) / c;
  return analyser(cycle, n);
}

/** Ce qu'un oscillateur apporte au mélange : son spectre, son niveau (0 à 1), sa hauteur en octaves. */
export interface Voix {
  spectre: Spectre;
  niveau: number;
  /** En demi-tons par rapport à la note. */
  demiTons: number;
}

/**
 * Les harmoniques du mélange, sur la note jouée : chaque oscillateur les place à sa hauteur (une octave plus haut,
 * il remplit les rangs pairs). « parts » : ce que chacun donne à chaque rang, pour le spectre aux teintes.
 */
export function melanger(voix: readonly Voix[], n = BANDES): { parts: number[][]; somme: Spectre } {
  const parts = Array.from({ length: n }, () => voix.map(() => 0));
  const [re, im] = [new Float64Array(n), new Float64Array(n)];
  voix.forEach((v, o) => {
    if (v.niveau <= 0) return;
    const facteur = 2 ** (v.demiTons / 12);
    for (let k = 1; k <= v.spectre.amplitude.length; k++) {
      const a = (v.spectre.amplitude[k - 1] ?? 0) * v.niveau;
      const rang = Math.round(k * facteur);
      // Un rang qui tombe entre deux harmoniques de la note (une quinte) est rangé au plus près.
      if (a <= 0 || rang < 1 || rang > n) continue;
      const p = v.spectre.phase[k - 1] ?? 0;
      const ligne = parts[rang - 1];
      if (ligne) ligne[o] = (ligne[o] ?? 0) + a;
      re[rang - 1] = (re[rang - 1] ?? 0) + a * Math.cos(p);
      im[rang - 1] = (im[rang - 1] ?? 0) + a * Math.sin(p);
    }
  });
  const somme = spectreNul(n);
  for (let i = 0; i < n; i++) {
    somme.amplitude[i] = Math.hypot(re[i] ?? 0, im[i] ?? 0);
    somme.phase[i] = Math.atan2(im[i] ?? 0, re[i] ?? 0);
  }
  return { parts, somme };
}

/** Le son de ce spectre : « n » points sur « cycles » cycles, ramenés à la crête 1. */
export function recomposer(s: Spectre, n: number, cycles: number): Float64Array {
  const sortie = new Float64Array(n);
  for (let k = 1; k <= s.amplitude.length; k++) {
    const a = s.amplitude[k - 1] ?? 0;
    if (a < 1e-4) continue;
    const p = s.phase[k - 1] ?? 0;
    for (let i = 0; i < n; i++) {
      sortie[i] = (sortie[i] ?? 0) + a * Math.sin((2 * Math.PI * k * cycles * i) / (n - 1) + p);
    }
  }
  let max = 0;
  for (const v of sortie) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < n; i++) sortie[i] = (sortie[i] ?? 0) / max;
  return sortie;
}
