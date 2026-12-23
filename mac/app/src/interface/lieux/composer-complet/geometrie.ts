// Où tombent les notes du rouleau (composer_complet de outils/maquettes_grille.py), et ce qu'il y a sous le doigt.
// Des fonctions pures. D'après ecrans/pas/geometrie.ts, avec une différence : ici une rangée est une ligne d'une
// liste (toutes les notes, celles de la gamme, ou les huit fûts), pas un demi-ton de plus que celle du dessous.
import type { Gamme } from '../../fenetre/gamme';
import { echelon } from '../../fenetre/gamme';
import type { Cadrage } from '../../ecrans/pas/geometrie';
import { MESURE } from '../../ecrans/pas/partition';
import type { NoteVue } from './editeur';

/** Celles de la planche : deux octaves. */
export const RANGEES = 24;
/** Une rangée plus basse ne s'attrape plus. */
const RANGEE_MIN = 6.5;
const OCTAVE = 12;
const NOTE_MAX = 127;

/** La fenêtre de temps, sur une largeur : en impulsions, 24 par noire. */
export interface Temps {
  readonly l: number;
  readonly debut: number;
  readonly duree: number;
}
export const tempsDe = (l: number, debut: number, mesures: number): Temps => ({ l, debut, duree: mesures * MESURE });
export const xDe = (t: Temps, instant: number): number => (t.l * (instant - t.debut)) / t.duree;
const entre = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);
/** L'instant sous ce point, ramené dans la fenêtre. */
export const instantA = (t: Temps, x: number): number => t.debut + entre(x / t.l, 0, 1 - 1e-9) * t.duree;
/** Les pas qui commencent dans la fenêtre. */
export function pasVus(t: Temps, d: number): number[] {
  const premier = Math.ceil(t.debut / d);
  return Array.from({ length: Math.ceil((t.debut + t.duree) / d) - premier }, (_, i) => premier + i);
}

/** Les rangées, de haut en bas : la note de chacune (à la batterie, son fût), et leur hauteur. */
export interface Rangees {
  readonly notes: readonly number[];
  readonly h: number;
  /** De la plus grave à la plus aiguë qu'on voit ; à la batterie, de 0 à 7. */
  readonly bas: number;
  readonly haut: number;
}

export const rangeesAuPlus = (hauteur: number): number => Math.max(OCTAVE, Math.floor(hauteur / RANGEE_MIN));

/** Les demi-tons qu'on voit : ceux qu'il faut pour toutes les notes de la piste, vingt-quatre au moins, un peu plus
 * de place au-dessus. Le cadrage d'avant reste tant qu'il les montre : l'écran ne bouge pas sous la main. */
export function cadrer(avant: Cadrage | null, siennes: readonly number[], auPlus: number): Cadrage {
  let [lo, hi] = [NOTE_MAX, 0];
  for (const n of siennes) [lo, hi] = [Math.min(lo, n), Math.max(hi, n)];
  if (siennes.length === 0) [lo, hi] = [60, 71];
  const minimum = Math.min(RANGEES, auPlus);
  if (avant !== null && avant.nombre <= auPlus && avant.nombre >= minimum)
    if (lo >= avant.bas && hi < avant.bas + avant.nombre) return avant;
  const etendue = hi - lo + 1;
  const nombre = entre(etendue, minimum, auPlus);
  // Elles ne tiennent pas toutes : le milieu.
  const reste = nombre - etendue;
  const bas = reste >= 0 ? lo - Math.floor((reste * 5) / 12) : lo - Math.floor(reste / 2);
  return { bas: entre(bas, 0, NOTE_MAX + 1 - nombre), nombre };
}

/** Les rangées de ce cadrage. « gamme » : elle seule ; mais une note de la piste qui n'y est pas garde sa rangée,
 * sinon on ne la verrait plus. */
export function rangeesDe(c: Cadrage, hauteur: number, gamme: Gamme | null, siennes: ReadonlySet<number>): Rangees {
  const notes = Array.from({ length: c.nombre }, (_, i) => c.bas + c.nombre - 1 - i).filter(
    (n) => gamme === null || siennes.has(n) || Number.isInteger(echelon(gamme, n)),
  );
  return { notes, h: hauteur / Math.max(notes.length, 1), bas: c.bas, haut: c.bas + c.nombre - 1 };
}
export const rangeesDesFuts = (nombre: number, hauteur: number): Rangees => ({
  notes: Array.from({ length: nombre }, (_, f) => f),
  h: hauteur / nombre,
  bas: 0,
  haut: nombre - 1,
});

/** Le haut de la rangée d'une note. Une note sans rangée (celle d'une piste de derrière, hors de la gamme) tombe
 * entre deux. */
export function yDe(r: Rangees, note: number): number {
  const i = r.notes.indexOf(note);
  if (i >= 0) return i * r.h;
  const dessous = r.notes.findIndex((n) => n < note);
  return ((dessous < 0 ? r.notes.length : dessous) - 0.5) * r.h;
}
export const noteA = (r: Rangees, y: number): number =>
  r.notes[entre(Math.floor(y / r.h), 0, r.notes.length - 1)] ?? r.bas;

/** La même note, à l'octave la plus proche qu'on voie : une basse sert de repère même quand elle est bien plus bas. */
export function replier(note: number, bas: number, haut: number): number {
  let n = note;
  while (n < bas) n += OCTAVE;
  while (n > haut) n -= OCTAVE;
  return n;
}

/** Une note dessinée : la largeur et la hauteur de sa case, dont chaque dessin retire ses marges. */
export interface Boite {
  readonly id: number;
  readonly note: number;
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  /** De 0 à 1. */
  readonly force: number;
  /** Une de celles que le hasard peut tirer. */
  readonly faible: boolean;
}

/** Les notes qu'on voit, à leur place. « ou » : la rangée où montrer chacune ; null : pas là. */
export function boites(
  t: Temps,
  r: Rangees,
  d: number,
  notes: readonly NoteVue[],
  ou: (note: number) => number | null,
): Boite[] {
  const l: Boite[] = [];
  for (const n of notes) {
    const note = ou(n.note);
    if (note === null) continue;
    const x = Math.max(xDe(t, n.k * d), 0);
    const fin = Math.min(xDe(t, (n.k + n.duree) * d), t.l);
    const force = Math.min(n.velocite / 100, 1);
    l.push({ id: n.id, note, x, y: yDe(r, note), l: Math.max(fin - x, 3), h: r.h, force, faible: n.faible });
  }
  return l;
}

/** Ce qu'il y a de la note sous le doigt : son corps, ou son bout, qu'on étire. */
export interface Touchee {
  readonly boite: Boite;
  readonly bout: boolean;
}
export function toucher(l: readonly Boite[], x: number, y: number): Touchee | null {
  const boite = l.findLast((b) => x >= b.x && x < b.x + b.l && y >= b.y && y < b.y + b.h);
  if (boite === undefined) return null;
  return { boite, bout: x > boite.x + boite.l - Math.min(6, boite.l / 3) };
}

// Les voies

export const VOIE = 26;
/** Ce que monte une barre entière. */
const PLEINE = { force: 22, verrou: 24 } as const;
const FORTE = 100;
const MAX = 127;
/** La hauteur d'une vélocité dans sa voie : jusqu'à 100, comme sur la planche ; au-delà, ce qui reste. */
export const hautDeForce = (v: number): number =>
  v <= FORTE ? (PLEINE.force * v) / FORTE : PLEINE.force + ((VOIE - PLEINE.force) * (v - FORTE)) / (MAX - FORTE);
/** La vélocité à cette hauteur (depuis le haut de la voie). */
export function forceA(y: number): number {
  const h = entre(VOIE - y, 0, VOIE);
  const v = h <= PLEINE.force ? (h / PLEINE.force) * FORTE : FORTE + ((h - PLEINE.force) / 4) * (MAX - FORTE);
  return entre(Math.round(v), 1, MAX);
}
export const hautDeVerrou = (part: number): number => PLEINE.verrou * part;
export const partA = (y: number): number => entre((VOIE - y) / PLEINE.verrou, 0, 1);
