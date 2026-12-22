// Où tombent les notes et les voies sur l'écran du rouleau (ecran_pas de outils/maquettes_mac.py), et ce qu'il
// y a sous le doigt.
import type { PasJoue } from './partition';
import { MESURE } from './partition';

/** Les rangées de notes qu'on voit : de « bas », « nombre » demi-tons vers le haut. */
export interface Cadrage {
  bas: number;
  nombre: number;
}

export const MARGE = { gauche: 78, droite: 14, haut: 80 } as const;
export const VOIE = { haut: 40, pas: 48 } as const;
/** Trop peu de hauteur pour trois voies : la dernière laisse sa place aux notes. */
const HAUT_DE_TROIS_VOIES = 430;
/** Une rangée plus basse ne s'attrape plus. */
const RANGEE_MIN = 6.5;
/** Celles de la maquette : trois octaves, un do en haut. */
const RANGEES_MIN = 38;
const OCTAVE = 12;

export interface Geo {
  l: number;
  h: number;
  x0: number;
  x1: number;
  y0: number;
  /** Le bas des notes. */
  y1: number;
  /** La hauteur d'une rangée. */
  lh: number;
  bas: number;
  haut: number;
  /** Le premier instant qu'on voit, et ce que dure la fenêtre, en impulsions. */
  debut: number;
  duree: number;
  voies: number;
}

export const nombreDeVoies = (h: number): number => (h < HAUT_DE_TROIS_VOIES ? 2 : 3);
const basDesNotes = (h: number): number => h - 14 - (VOIE.pas * nombreDeVoies(h) - 8);
/** Combien de rangées tiennent à cette hauteur. */
export const rangeesAuPlus = (h: number): number =>
  Math.max(OCTAVE, Math.floor((basDesNotes(h) - MARGE.haut) / RANGEE_MIN));

export function geometrie(l: number, h: number, c: Cadrage, debut: number, mesures: number): Geo {
  const y1 = basDesNotes(h);
  return {
    l,
    h,
    x0: MARGE.gauche,
    x1: l - MARGE.droite,
    y0: MARGE.haut,
    y1,
    lh: (y1 - MARGE.haut) / c.nombre,
    bas: c.bas,
    haut: c.bas + c.nombre - 1,
    debut,
    duree: mesures * MESURE,
    voies: nombreDeVoies(h),
  };
}

export const xDe = (g: Geo, t: number): number => g.x0 + ((g.x1 - g.x0) * (t - g.debut)) / g.duree;
export const yDe = (g: Geo, note: number): number => g.y0 + (g.haut - note) * g.lh;
const entre = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

/** L'instant sous ce point, ramené dans la fenêtre. */
export const instantA = (g: Geo, x: number): number =>
  g.debut + entre((x - g.x0) / (g.x1 - g.x0), 0, 1 - 1e-9) * g.duree;
export const noteA = (g: Geo, y: number): number =>
  entre(g.haut - Math.floor((y - g.y0) / g.lh), g.bas, Math.min(g.haut, 127));

export const hautDeVoie = (g: Geo, voie: number): number => g.y1 + 9 + voie * VOIE.pas;
/** La voie sous ce point ; null : ce sont les notes. */
export const voieA = (g: Geo, y: number): number | null =>
  y < g.y1 + 5 ? null : entre(Math.floor((y - g.y1 - 5) / VOIE.pas), 0, g.voies - 1);
/** La place dans la voie, de 0 à 1. */
export const placeA = (g: Geo, voie: number, y: number): number =>
  entre((hautDeVoie(g, voie) + VOIE.haut - y) / (VOIE.haut - 2), 0, 1);

/** Une note dessinée. */
export interface Boite {
  k: number;
  note: number;
  x: number;
  y: number;
  l: number;
  h: number;
  /** Une de celles que le hasard peut tirer. */
  faible: boolean;
}

/** Les notes qu'on voit, dans leurs rangées. */
export function boites(g: Geo, pas: readonly PasJoue[], d: number, retrait = 0.3): Boite[] {
  return pas.flatMap(({ k, duree, notes, uneSeule }) =>
    notes
      .filter((n) => n >= g.bas && n <= g.haut)
      .map((note) => {
        const x = Math.max(xDe(g, k * d) + 1, g.x0);
        const fin = Math.min(xDe(g, (k + duree) * d) - 1, g.x1);
        return {
          k,
          note,
          x,
          y: yDe(g, note) + retrait,
          l: Math.max(fin - x, 2),
          h: g.lh - 2 * retrait,
          faible: uneSeule,
        };
      }),
  );
}

/** Ce qu'il y a de la note sous le doigt : son corps, ou son bout, qu'on étire. */
export interface Touchee {
  boite: Boite;
  bout: boolean;
}

export function toucher(l: readonly Boite[], x: number, y: number): Touchee | null {
  const boite = l.findLast((b) => x >= b.x - 1 && x <= b.x + b.l + 1 && y >= b.y - 0.5 && y < b.y + b.h + 0.5);
  if (boite === undefined) return null;
  return { boite, bout: x > boite.x + boite.l - Math.min(5, boite.l / 3) };
}

/** Le cadrage qui montre « il faut », et « si possible » s'il y a la place. Celui d'avant reste tant qu'il montre
 * ce qu'il faut : l'écran ne bouge pas sous la main. */
export function cadrer(
  avant: Cadrage | null,
  ilFaut: readonly number[],
  siPossible: readonly number[],
  auPlus: number,
): Cadrage {
  const [lo, hi] = ilFaut.length === 0 ? [60, 71] : [Math.min(...ilFaut), Math.max(...ilFaut)];
  if (avant !== null && avant.nombre <= auPlus) {
    if (lo >= avant.bas && hi < avant.bas + avant.nombre) return avant;
  }
  const doDuDessus = (n: number): number => Math.ceil(n / OCTAVE) * OCTAVE;
  const poser = (de: number, a: number): Cadrage | null => {
    const haut = doDuDessus(a);
    const nombre = haut - de + 1;
    if (nombre > auPlus) return null;
    const n = Math.min(Math.max(nombre, RANGEES_MIN), auPlus);
    return { bas: Math.max(0, haut - n + 1), nombre: n };
  };
  const tout = [...ilFaut, ...siPossible];
  const voulu = ilFaut.length === 0 && siPossible.length === 0 ? null : poser(Math.min(...tout), Math.max(...tout));
  if (voulu !== null) return voulu;
  const juste = poser(lo, hi);
  if (juste !== null) return juste;
  // Elles ne tiennent pas toutes : le milieu.
  return { bas: Math.max(0, Math.floor((lo + hi - auPlus + 1) / 2)), nombre: auPlus };
}
