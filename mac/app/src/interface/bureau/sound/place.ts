// Où va chaque chose dans SOUND, aux places de la maquette (`sound` de outils/maquettes_bureau/source/sound.js) : la chaîne
// d'un bord à l'autre ; au milieu le grand dessin, le réglage pas après pas, ce qu'on entend ; à droite les réglages. Et dans
// COMPOSE, à la place des notes. Deux fonctions pures, en unités de la fenêtre, qui ne lisent que la boîte qu'on leur donne.
import type { Boite } from '../place';

/** Ce qu'on joue en bas. */
export const JOUER = 46;
/** La chaîne : ses vignettes, le fil, leurs noms. */
export const VIGNETTE = 0.74;
const [HAUT, SOL, SOUS_ELLE] = [2, 58, 28];
/** Le panneau : une page de l'iPhone, et le fil qui redescend à sa droite. */
const [PANNEAU, BORD, FIL] = [256, 28, 13];
/** D'où part le fil, avant la première vignette. */
export const AVANT = 24;
type Point = [number, number];
/** Le ruban, avec son titre, et l'air au-dessus de lui. */
const [RUBAN, AVANT_LUI] = [84, 6];

/** Ce que demande la chaîne (chaine.ts) : où sont ses vignettes, la hauteur du fil dessous, et lui, au repos. */
export interface PlaceDeLaChaine {
  readonly chaine: Boite;
  /** Le fil : sa hauteur sous les vignettes. */
  readonly sol: number;
  readonly fil: readonly Point[];
  /** Combien de lignes de valeurs tiennent sous les noms. */
  readonly lignes: 1 | 2;
}
export interface PlaceDeSound extends PlaceDeLaChaine {
  /** D'où part le fil, où il finit. */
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

/** Dans le lieu SOUND. « b » : tout ce qu'il a, le bord droit de la fenêtre compris ; le fil a besoin d'AVANT à sa gauche.
 * « depart » : la hauteur d'où part le fil, celle du bras ; sans rien, celle de la chaîne. « bus » : rien ne s'y joue pas à
 * pas, et rien en bas : le dessin prend la place du ruban. */
export function placeDeSound(
  b: Boite,
  { bus = false, depart: de }: { readonly bus?: boolean; readonly depart?: number | undefined } = {},
): PlaceDeSound {
  const bas = b.y + b.h + 6;
  const [x, bout] = [b.x, b.x + b.l - BORD];
  const sol = b.y + SOL;
  const y1 = sol + SOUS_ELLE;
  const haut = Math.min(150, Math.max(100, (b.h - (bus ? 348 : 288)) * 0.22 + 60));
  const yo = bas - haut;
  const xc = bout - PANNEAU;
  const large = xc - 22 - x;
  const yr = yo - RUBAN;
  const dispo = (bus ? yo : yr) - AVANT_LUI - (y1 + 4);
  const z = Math.min(4, dispo / 64, (large - 8) / 128);
  const depart = [x - AVANT, de ?? sol] as const;
  const fin = [b.x + b.l - FIL, yo + 4] as const;
  const arrivee = Math.max(depart[1] + 6, sol + 8);
  const chaine = { x: x - 1, y: b.y + HAUT, l: bout - x + 1, h: y1 - b.y - HAUT };
  return {
    chaine,
    sol,
    fil: filDe({ chaine, sol, depart, fin }),
    lignes: 1,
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

// --- À la place des notes ---------------------------------------------------------------------------------

/** La chaîne, ses vignettes, le fil, ses noms et leurs deux valeurs ; et le mot qui la referme, au bout. */
const [SUR_PLACE, SON_SOL, FERMER] = [62, 33, 52];
/** L'air sous elle ; entre deux colonnes, entre deux vues. */
const [SOUS, ENTRE, ECART] = [2, 22, 14];
/** Comparer, tout en bas ; le ruban, au plus haut ; les vues, au plus étroit. */
const [COMPARER, RUBAN_HAUT, VUES] = [22, 120, 290];
/** La colonne de droite des vues : l'onde, et qui bouge quoi. */
const LISTE = 126;

export interface PlaceSurPlace extends PlaceDeLaChaine {
  /** Le mot qui rend les notes. */
  readonly fermer: Boite;
  /** Tout ce qui est sous la chaîne : le choix d'un effet. */
  readonly dessous: Boite;
  /** Les réglages de l'étape. */
  readonly cote: Boite;
  /** À côté d'eux, de haut en bas ; null : trop étroit, la banque est ouverte. */
  readonly vues: {
    /** Ce que fait l'étape, l'onde, qui bouge quoi. */
    readonly etape: Boite;
    readonly onde: Boite;
    readonly liens: Boite | null;
    /** null : un retour, ALL. */
    readonly ruban: Boite | null;
    readonly comparer: Boite | null;
  } | null;
}

/** Dans COMPOSE, à la place des notes : le grand dessin et le nom du son sont à droite, dans le panneau du bras. */
export function placeSurPlace(b: Boite, bus = false): PlaceSurPlace {
  const chaine = { x: b.x, y: b.y, l: b.l - FERMER, h: SUR_PLACE };
  const sol = b.y + SON_SOL;
  const y = b.y + SUR_PLACE + SOUS;
  const h = b.y + b.h - y;
  const xc = b.x + b.l - PANNEAU;
  const large = b.l - PANNEAU - ENTRE;
  const fil: Point[] = [];
  for (let u = 0; u < chaine.l; u += 5) fil.push([chaine.x + u, sol]);
  fil.push([chaine.x + chaine.l, sol]);
  const seul = large < VUES;
  const r = bus ? 0 : Math.min(RUBAN_HAUT, (h - COMPARER) * 0.4);
  const yv = y + AVANT_LUI;
  const hv = h - AVANT_LUI - (bus ? 0 : COMPARER + r + ECART);
  const le = large - LISTE - ECART;
  const ho = bus ? hv : Math.min(Math.max(hv * 0.4, 42), 70);
  const xl = b.x + le + ECART;
  return {
    chaine,
    sol,
    fil,
    lignes: 2,
    fermer: { x: b.x + b.l - FERMER, y: b.y, l: FERMER, h: SUR_PLACE },
    dessous: { x: b.x, y, l: b.l, h },
    cote: { x: seul ? b.x + Math.max(large, 0) / 2 : xc, y, l: PANNEAU, h },
    vues: seul
      ? null
      : {
          etape: { x: b.x, y: yv, l: le, h: hv },
          onde: { x: xl, y: yv, l: LISTE, h: ho },
          liens: bus ? null : { x: xl, y: yv + ho + 8, l: LISTE, h: hv - ho - 8 },
          ruban: bus ? null : { x: b.x, y: yv + hv + ECART, l: large, h: r },
          comparer: bus ? null : { x: b.x - 12, y: b.y + b.h - COMPARER, l: large, h: COMPARER },
        },
  };
}

// --- Le fil -----------------------------------------------------------------------------------------------

function courbe(a: Point, b: Point, c: Point, d: Point, n: number): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]];
  });
}
/** De la ligne du bras, sous les vignettes, jusqu'à ce qu'on entend, à droite. Au repos : l'onde s'y ajoute en se dessinant. */
export function filDe(p: Pick<PlaceDeSound, 'chaine' | 'sol' | 'depart' | 'fin'>): readonly Point[] {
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
  const l = p.fil;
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
