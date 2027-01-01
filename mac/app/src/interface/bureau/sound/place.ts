// Où va chaque chose dans SOUND, aux places de la maquette (`sound` de outils/maquettes_bureau/source/sound.js) : la chaîne
// d'un bord à l'autre ; au milieu le grand dessin, le réglage pas après pas, ce qu'on entend ; à droite les réglages. Une
// fonction pure, en unités de la fenêtre.
import { ligneDuBras, type Boite, type Place } from '../place';

/** Ce qu'on joue en bas. */
export const JOUER = 46;
/** La chaîne : ses vignettes, le fil, leurs noms. */
export const VIGNETTE = 0.74;
const [HAUT, SOL, SOUS_ELLE] = [2, 58, 28];
/** Le panneau : une page de l'iPhone, et le fil qui redescend à sa droite. */
const [PANNEAU, BORD, FIL] = [256, 28, 13];
/** D'où part le fil, avant la première vignette. */
const AVANT = 24;
/** Le ruban, avec son titre, et l'air au-dessus de lui. */
const [RUBAN, AVANT_LUI] = [84, 6];

export interface PlaceDeSound {
  readonly chaine: Boite;
  /** Le fil : sa hauteur sous les vignettes, d'où il part, où il finit. */
  readonly sol: number;
  readonly depart: readonly [x: number, y: number];
  readonly fin: readonly [x: number, y: number];
  /** Le fil hors de la chaîne : à gauche il y monte, à droite il en redescend. */
  readonly montee: Boite;
  readonly descente: Boite;
  /** Ce qui est sous la chaîne, d'un bord à l'autre : le choix d'un effet y tient. */
  readonly dessous: Boite;
  readonly dessin: Boite & { readonly z: number };
  readonly ruban: Boite;
  readonly spectre: Boite;
  readonly cote: Boite;
  /** HOLD TO COMPARE, ACCEPT ; ce que le bras devient ailleurs. */
  readonly comparer: Boite;
  readonly ailleurs: Boite;
}

/** « b » : le milieu, sans panneau de droite. « i » : le rang du bras choisi, de 0. */
/** « bus » : rien ne s'y joue pas à pas, le dessin prend la place du ruban. */
export function placeDeSound(b: Boite, P: Place, i: number, bus = false): PlaceDeSound {
  const bas = b.y + b.h + 6;
  // Sans la colonne des bras, le fil a besoin de sa place au bord de la fenêtre.
  const [x, bout] = [Math.max(b.x, AVANT), P.L - BORD];
  const sol = b.y + SOL;
  const y1 = sol + SOUS_ELLE;
  const haut = Math.min(150, Math.max(100, (P.H - 400) * 0.22 + 60));
  const yo = bas - haut;
  const xc = bout - PANNEAU;
  const large = xc - 22 - x;
  const yr = yo - RUBAN;
  const dispo = (bus ? yo : yr) - AVANT_LUI - (y1 + 4);
  const z = Math.min(4, dispo / 64, (large - 8) / 128);
  const bras = P.bras === null ? null : ligneDuBras(P.bras, i);
  const depart = [x - AVANT, bras === null ? sol : bras.y + bras.h - 4] as const;
  const fin = [P.L - FIL, yo + 4] as const;
  const arrivee = Math.max(depart[1] + 6, sol + 8);
  return {
    chaine: { x: x - 1, y: b.y + HAUT, l: bout - x + 1, h: y1 - b.y - HAUT },
    sol,
    depart,
    fin,
    montee: { x: x - 18, y: sol - 8, l: 17, h: arrivee - sol + 8 },
    descente: { x: bout, y: sol - 8, l: BORD - 2, h: fin[1] - sol + 12 },
    dessous: { x, y: y1 + 10, l: bout - 6 - x, h: bas - y1 - 18 },
    dessin: { x: x + (large - 128 * z) / 2, y: y1 + 4 + Math.max(0, (dispo - 64 * z) / 2), l: 128 * z, h: 64 * z, z },
    ruban: { x, y: yr, l: large, h: RUBAN - 8 },
    spectre: { x, y: yo + 2, l: large, h: haut - 4 },
    cote: { x: xc, y: y1 + 2, l: PANNEAU, h: yo - 30 - y1 - 2 },
    comparer: { x: xc, y: yo - 28, l: PANNEAU, h: 24 },
    ailleurs: { x: xc, y: yo, l: PANNEAU, h: haut - 2 },
  };
}

// --- Le fil -----------------------------------------------------------------------------------------------

type Point = [number, number];
function courbe(a: Point, b: Point, c: Point, d: Point, n: number): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]];
  });
}
/** De la ligne du bras, sous les vignettes, jusqu'à ce qu'on entend, à droite. Au repos : l'onde s'y ajoute en se dessinant. */
export function filDe(p: PlaceDeSound): readonly Point[] {
  const { sol, chaine } = p;
  const [x, y] = p.depart;
  const [xf, yf] = p.fin;
  const [x0, bout] = [chaine.x, chaine.x + chaine.l];
  const l: Point[] = courbe([x, y], [x + 16, y], [x + 4, sol], [x0 - 1, sol], 26);
  for (let u = x0 + 5; u < bout; u += 5) l.push([u, sol]);
  l.push(...courbe([bout, sol], [bout + 12, sol], [xf, sol + 4], [xf, sol + 26], 14));
  for (let v = sol + 32; v < yf; v += 6) l.push([xf, v]);
  l.push([xf, yf]);
  return l;
}
/** Ce que la colonne des bras en montre, à droite de sa ligne : elle ne se redessine pas pour lui, il n'y bouge pas. */
const DANS_LA_COLONNE = 7;
export function debutDuFil(p: PlaceDeSound): readonly Point[] {
  const l = filDe(p);
  return l.slice(0, sortie(l) + 1);
}
/** Le premier point hors d'elle. */
const sortie = (l: readonly Point[]): number =>
  Math.max(
    l.findIndex(([x]) => x > (l[0] as Point)[0] + DANS_LA_COLONNE),
    0,
  );
/** Le même, qui ondule d'autant, à cet instant ; ses deux bouts ne bougent pas. */
export function onduler(fil: readonly Point[], force: number, t: number): Point[] {
  const de = sortie(fil);
  let d = 0;
  let total = 0;
  for (let i = de + 1; i < fil.length; i++) total += ecart(fil, i);
  return fil.map(([x, y], i) => {
    if (i > de) d += ecart(fil, i);
    const doux = Math.max(0, Math.min(1, d / 40, (total - d) / 24));
    const o = force * doux * Math.sin(d * 0.11 - t * 1.9);
    // De travers : en hauteur quand il va de côté, de côté quand il descend.
    const [dx, dy] = sens(fil, i);
    return [x - o * dy, y + o * dx];
  });
}
const ecart = (l: readonly Point[], i: number): number => {
  const [a, b] = [l[i - 1] as Point, l[i] as Point];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};
function sens(l: readonly Point[], i: number): Point {
  const [a, b] = [l[Math.max(i - 1, 0)] as Point, l[Math.min(i + 1, l.length - 1)] as Point];
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
}
