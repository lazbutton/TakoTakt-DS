// Ce que calculent les vues, sans écran : les temps d'une enveloppe et sa courbe, l'onde d'un LFO qui avance, le chemin de la
// souris sur un filtre. Les lois sont celles de l'app (../../../ecrans/son/loiEnveloppe.ts, ../../../ecrans/modulation/lois.ts).
import type { PointDessin } from '../../../../modele';
import { FORME, formeLfo } from '../../../ecrans/modulation/lois';
import { valeur, type Enveloppe } from '../../../ecrans/son/loiEnveloppe';

// --- Une enveloppe --------------------------------------------------------------------------------------------

export type Temps = 'delai' | 'attaque' | 'palier' | 'declin' | 'maintien' | 'relache';
/** Un temps de l'enveloppe, et la part de la largeur où il se dessine. */
export interface Segment {
  readonly nom: Temps;
  /** Ce qu'il dure, en ms ; du maintien, son niveau, en %. */
  readonly vaut: number;
  readonly de: number;
  readonly a: number;
}
/** Deux millisecondes se voient à côté de dix secondes : un temps vingt fois plus long prend deux à trois fois plus de place. */
const place = (ms: number): number => 1.8 + Math.log2(1 + ms / 20);
const TENU = 3;
/** La part de la largeur qu'a au moins chaque temps : de quoi l'écrire dessous. */
const AU_MOINS = 0.11;

/** Ses temps, de gauche à droite ; ceux qui ne feraient rien n'y sont pas. */
export function segmentsDe(e: Enveloppe): readonly Segment[] {
  const boucle = e.boucle >= 0.5;
  const l: readonly (readonly [Temps, number, number])[] = [
    ['delai', e.delai, e.delai > 0 ? place(e.delai) : 0],
    ['attaque', e.attaque, place(e.attaque)],
    ['palier', e.palier, e.palier > 0 ? place(e.palier) : 0],
    ['declin', e.declin, e.maintien < 100 || boucle ? place(e.declin) : 0],
    // Une boucle ne tient pas : elle repart de l'attaque.
    ['maintien', e.maintien, e.maintien > 0 && !boucle ? TENU : 0],
    ['relache', e.relache, place(e.relache)],
  ];
  const total = l.reduce((s, x) => s + x[2], 0);
  const reste = 1 - AU_MOINS * l.filter((x) => x[2] > 0).length;
  let de = 0;
  return l.flatMap(([nom, vaut, large]) => {
    if (large === 0) return [];
    const s = { nom, vaut, de, a: de + AU_MOINS + (reste * large) / total };
    de = s.a;
    return [s];
  });
}
/** Ce que vaut l'enveloppe à la part « u » de ce temps, de 0 à 1, d'une note tenue jusqu'à son maintien. */
export function valeurAu(e: Enveloppe, nom: Temps, u: number): number {
  // Aucune pente du moteur ne dure moins d'un quart de milliseconde.
  const d = { ...e, boucle: 0, attaque: Math.max(e.attaque, 0.25), declin: Math.max(e.declin, 0.25), relache: Math.max(e.relache, 0.25) }; // prettier-ignore
  const debuts = { delai: 0, attaque: d.delai, palier: d.delai + d.attaque, declin: d.delai + d.attaque + d.palier };
  const tenue = debuts.declin + d.declin + 1;
  if (nom === 'maintien') return e.maintien / 100;
  if (nom === 'relache') return valeur(d, tenue, tenue + u * d.relache);
  return nom === 'delai' ? 0 : nom === 'palier' ? 1 : valeur(d, 2 * tenue, debuts[nom] + u * d[nom]);
}
const PAS = 18;
/** Sa courbe, de 0 à 1 dans chaque sens. */
export function courbeDeLEnveloppe(e: Enveloppe, segments = segmentsDe(e)): readonly (readonly [number, number])[] {
  return segments.flatMap(({ nom, de, a }) => {
    const droit = nom === 'maintien' || nom === 'palier' || nom === 'delai';
    const n = droit ? 1 : PAS;
    return Array.from({ length: n + 1 }, (_, i) => [de + ((a - de) * i) / n, valeurAu(e, nom, i / n)] as const);
  });
}
/** Où est la dernière note sur la courbe : le temps où elle en est, et la part déjà faite. null : ce temps ne se voit pas. */
export function surLEnveloppe(segments: readonly Segment[], nom: Temps, part: number): number | null {
  const s = segments.find((x) => x.nom === nom);
  return s === undefined ? null : s.de + (s.a - s.de) * Math.min(Math.max(part, 0), 1);
}

/** Où en est une enveloppe de la dernière note : la part déjà faite de ce temps, et son niveau, de 0 à 1. */
export interface OuEnEstElle {
  readonly temps: Temps;
  readonly part: number;
  readonly niveau: number;
}
/** Le rang de chaque temps dans le message « enveloppes » (57304) ; 0 : au repos. */
const TEMPS: readonly (Temps | null)[] = [null, 'delai', 'attaque', 'palier', 'declin', 'maintien', 'relache'];
/** Ce que dit le moteur de l'enveloppe de ce rang (volume, filtre, mod) ; null : rien, ou au repos. */
export function dIci(
  m: { readonly segments: readonly number[]; readonly places: readonly number[]; readonly niveaux: readonly number[] },
  rang: number,
): OuEnEstElle | null {
  const temps = TEMPS[m.segments[rang] ?? 0] ?? null;
  return temps === null ? null : { temps, part: m.places[rang] ?? 0, niveau: m.niveaux[rang] ?? 0 };
}

// --- Un LFO -----------------------------------------------------------------------------------------------------

export interface OndeDuLfo {
  readonly forme: number;
  readonly dessin: readonly PointDessin[];
  /** Où il en est dans son cycle ; null : on ne le sait pas, il ne tourne pas. */
  readonly place: number | null;
  /** Ce qu'il vaut, d'après le moteur, de −1 à 1. */
  readonly valeur: number | null;
  /** Il ne fait sa forme qu'une fois par note. */
  readonly seul: boolean;
  /** L'onde ne défile pas : c'est le point qui court. */
  readonly fige: boolean;
}
/** Combien de tours on en voit quand elle défile. */
const TOURS = 1.5;
/** L'onde, x de 0 à 1 et y de −1 à 1 ; et le point, là où il en est. */
export function ondeDuLfo(
  o: OndeDuLfo,
  n = 72,
): { readonly onde: readonly (readonly [number, number])[]; readonly point: readonly [number, number] | null } {
  const { place: ici, forme, seul } = o;
  const defile = ici !== null && !o.fige;
  const phase = (x: number): number => (defile ? ici + (x - 0.5) * TOURS : x);
  const vaut = (p: number): number => {
    const q = seul ? Math.min(Math.max(p, 0), 1 - 1e-9) : p;
    const tour = Math.floor(q);
    return formeLfo(forme, q - tour, o.dessin, tour + 3);
  };
  // Le moteur tire ses hasards : on ne montre de vrai que celui du tour en cours.
  const tire = forme === FORME.hasard && ici !== null && o.valeur !== null ? o.valeur : null;
  const onde = Array.from({ length: n + 1 }, (_, i) => i / n).flatMap((x): (readonly [number, number])[] => {
    const p = phase(x);
    if (tire === null) return [[x, vaut(p)]];
    return p < 0 || p > 1 ? [] : [[x, tire]];
  });
  return { onde, point: ici === null ? null : [defile ? 0.5 : ici, o.valeur ?? vaut(ici)] };
}

// --- Tirer un filtre ----------------------------------------------------------------------------------------------

/** Ce qu'il faut de travers, en unités, pour que l'autre réglage bouge aussi : une main qui va de côté tremble un peu. */
const TRAVERS = 8;
const passe = (d: number, seuil: number): number => Math.sign(d) * Math.max(Math.abs(d) - seuil, 0);
/** Le chemin qui compte, sur chaque axe : celui par où le geste est parti, tout entier ; l'autre, passé le tremblement. */
export const chemins = (dx: number, dy: number, sens: 'x' | 'y' | null): readonly [number, number] => [
  sens === 'y' ? passe(dx, TRAVERS) : dx,
  sens === 'x' ? passe(dy, TRAVERS) : dy,
];
