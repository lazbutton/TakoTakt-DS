// Les dessins du rouleau, aux mesures et aux teintes de composer_complet (outils/maquettes_grille.py) : les rangées et
// leurs accords, les pistes de derrière, les notes ; la voie de la force, celle d'un réglage verrouillé. Les textes
// n'y sont pas : ils sont dans la page.
import type { Pinceau } from '../../composants/dessins';
import { meler, type NomTeinte } from '../../composants/teintes';
import { MESURE, NOIRE, type AccordPose } from '../../ecrans/pas/partition';
import { hautDeForce, hautDeVerrou, VOIE, xDe, type Boite, type Rangees, type Temps } from './geometrie';

/** Au dixième de point, comme les maquettes. */
const f = (x: number): number => Math.round(x * 10) / 10;
type Rect = readonly [number, number, number, number];

/** Deux teintes que les autres dessins n'emploient pas ; elles ne changent jamais. */
let autres: { panneau: string; nuit: string } | null = null;
function lireLesAutres(p: Pinceau): { panneau: string; nuit: string } {
  if (autres !== null) return autres;
  const style = getComputedStyle(p.ctx.canvas);
  const lire = (nom: string): string => style.getPropertyValue(nom).trim();
  return (autres = { panneau: lire('--panneau'), nuit: lire('--nuit') });
}

/** Des rectangles d'une même teinte, en un seul tracé. */
function pleins(p: Pinceau, l: readonly Rect[], c: string, rayon: number, opacite = 1): void {
  if (l.length === 0) return;
  const { ctx } = p;
  ctx.fillStyle = c;
  ctx.globalAlpha = opacite;
  ctx.beginPath();
  for (const [x, y, w, h] of l)
    if (rayon === 0) ctx.rect(f(x), f(y), f(w), f(h));
    else ctx.roundRect(f(x), f(y), f(w), f(h), Math.min(rayon, w / 2, h / 2));
  ctx.fill();
  ctx.globalAlpha = 1;
}
function lignes(p: Pinceau, l: readonly Rect[], c: string, e: number): void {
  const { ctx } = p;
  ctx.strokeStyle = c;
  ctx.lineWidth = e;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of l) {
    ctx.moveTo(f(x1), f(y1));
    ctx.lineTo(f(x2), f(y2));
  }
  ctx.stroke();
}

/** L'opacité d'une note selon sa force : 1 à « fort », 0,7 à « moyen », comme sur la planche. */
export const opaciteDe = (force: number): number =>
  force >= 1 ? 1 : Math.round((0.28 + 0.583 * Math.max(force, 0)) * 20) / 20;

export interface DonneesNotes {
  temps: Temps;
  rangees: Rangees;
  /** La hauteur de toutes les rangées. */
  hauteur: number;
  /** Ce que dure un pas de la piste. */
  d: number;
  /** Les classes de hauteur de la gamme ; null : des fûts. */
  gamme: ReadonlySet<number> | null;
  tonique: number;
  accords: readonly AccordPose[];
  /** Les pistes de derrière ; « plaque » : des accords, plus minces et plus pâles. */
  derriere: readonly { teinte: NomTeinte; plaque: boolean; notes: readonly Boite[] }[];
  notes: readonly Boite[];
  /** Celles qui sont au-dessus et au-dessous de ce qu'on voit. */
  dehors: readonly { x: number; l: number; haut: boolean }[];
  choisis: ReadonlySet<number>;
  /** Les autres tours du motif des mêmes. */
  echos: ReadonlySet<number>;
}

export function dessinerNotes(p: Pinceau, r: DonneesNotes): void {
  const { temps: t, rangees: g, hauteur: h } = r;
  const { teintes: k, ctx } = p;
  const { panneau, nuit } = lireLesAutres(p);
  const claire = meler(k.ecran, panneau, 0.8);
  // Les rangées : celles de la gamme plus claires, un trait sous la tonique
  const dedans = (n: number): boolean => (r.gamme === null ? n % 2 === 0 : r.gamme.has(n % 12));
  const rangee = (i: number): Rect => [0, i * g.h, t.l, g.h - 0.8];
  const [claires, sombres]: [Rect[], Rect[]] = [[], []];
  g.notes.forEach((n, i) => (dedans(n) ? claires : sombres).push(rangee(i)));
  pleins(p, claires, claire, 0);
  pleins(p, sombres, k.ecran, 0);
  if (r.gamme !== null) {
    const y = (i: number): number => (i + 1) * g.h - 0.4;
    lignes(
      p,
      g.notes.flatMap((n, i) => (n % 12 === r.tonique ? [[0, y(i), t.l, y(i)] as const] : [])),
      k.bord,
      1,
    );
  }
  // Sous chaque accord, ses notes : là où une mélodie tombera juste
  for (const a of r.accords) {
    const [xa, xb] = [Math.max(xDe(t, a.debut), 0), Math.min(xDe(t, a.fin), t.l)];
    const classes = new Set(a.notes.map((n) => n % 12));
    const siennes = g.notes.flatMap((n, i) =>
      classes.has(n % 12) ? [[xa, i * g.h, xb - xa, g.h - 0.8] as const] : [],
    );
    pleins(p, siennes, k.rose, 0, 0.1);
  }
  // Le temps : les pas quand il y a la place, les temps, les mesures
  const traits = (pas: number, garder: (x: number) => boolean): Rect[] => {
    const l: Rect[] = [];
    for (let x = Math.ceil(t.debut / pas) * pas; x <= t.debut + t.duree; x += pas)
      if (garder(x)) l.push([xDe(t, x), 0, xDe(t, x), h]);
    return l;
  };
  if (t.duree < 4 * MESURE) {
    ctx.globalAlpha = 0.45;
    lignes(
      p,
      traits(r.d, (x) => x % NOIRE !== 0),
      k.filet,
      1,
    );
    ctx.globalAlpha = 1;
  }
  lignes(
    p,
    traits(NOIRE, (x) => x % MESURE !== 0),
    k.filet,
    1,
  );
  lignes(
    p,
    traits(MESURE, () => true),
    k.bord,
    1.2,
  );
  // Derrière, puis la sienne
  for (const { teinte, plaque, notes } of r.derriere) {
    const m = plaque ? 2.5 : 1.5;
    const retrait = plaque ? 5.6 : 3.6;
    pleins(
      p,
      notes.map((b) => [b.x + 1, b.y + m, Math.max(b.l - 2, 1), Math.max(b.h - retrait, 1.5)]),
      k[teinte],
      plaque ? 1.5 : 2,
      plaque ? 0.26 : 0.34,
    );
  }
  const case_ = (b: Boite): Rect => [b.x + 1, b.y + 0.8, Math.max(b.l - 2, 1), Math.max(b.h - 2.4, 2)];
  const lots = new Map<number, Boite[]>();
  for (const b of r.notes) {
    const o = b.faible ? 0.35 : opaciteDe(b.force);
    const lot = lots.get(o);
    if (lot === undefined) lots.set(o, [b]);
    else lot.push(b);
  }
  for (const [o, lot] of lots) pleins(p, lot.map(case_), k.piste, 3, o);
  if (r.gamme !== null)
    pleins(
      p,
      r.notes.map((b) => [b.x + 3, b.y + b.h / 2 - 1, Math.max(b.l - 9, 2), 1.6]),
      nuit,
      1,
      0.28,
    );
  const contour = (qui: ReadonlySet<number>, c: string, e: number): void => {
    const l = r.notes.filter((b) => qui.has(b.id));
    if (l.length === 0) return;
    ctx.strokeStyle = c;
    ctx.lineWidth = e;
    ctx.beginPath();
    for (const [x, y, w, hh] of l.map(case_)) ctx.roundRect(f(x), f(y), f(w), f(hh), Math.min(3, f(w) / 2, f(hh) / 2));
    ctx.stroke();
  };
  contour(r.echos, k.legende, 1);
  contour(r.choisis, k.blanc, 1.6);
  // Une note hors de ce qu'on voit laisse une marque au bord : elle existe toujours.
  pleins(
    p,
    r.dehors.map((b) => [b.x + 1, b.haut ? 1 : h - 3, Math.max(b.l - 2, 2), 2]),
    k.piste,
    1,
  );
}

export interface DonneesForce {
  temps: Temps;
  d: number;
  notes: readonly { k: number; duree: number; velocite: number; choisie: boolean }[];
}
export function dessinerForce(p: Pinceau, { temps: t, d, notes }: DonneesForce): void {
  const lp = xDe(t, t.debut + d);
  const haut = (v: number): number => VOIE - hautDeForce(v);
  const vues = notes.filter((n) => n.k * d >= t.debut);
  pleins(
    p,
    vues.map((n) => [xDe(t, n.k * d) + 1, haut(n.velocite), Math.max(3, lp - 3), hautDeForce(n.velocite)]),
    p.teintes.piste,
    1.5,
  );
  // Ce que dure la note, d'un trait
  pleins(
    p,
    vues
      .filter((n) => n.duree > 1)
      .map((n) => {
        const x = xDe(t, n.k * d);
        return [x + 1, haut(n.velocite), Math.min(n.duree * lp, t.l - x) - 2, 2];
      }),
    p.teintes.piste,
    1,
    0.5,
  );
}

export interface DonneesVerrou {
  temps: Temps;
  d: number;
  barres: readonly { k: number; part: number | null }[];
  /** La place de la valeur de la piste, là où rien ne verrouille. */
  base: number;
}
export function dessinerVerrou(p: Pinceau, { temps: t, d, barres, base }: DonneesVerrou): void {
  const lp = xDe(t, t.debut + d);
  const barre = (k: number, part: number): Rect => {
    const h = Math.max(hautDeVerrou(part), 1);
    return [xDe(t, k * d) + 0.5, VOIE - h, lp - 1, h];
  };
  const citron = p.teintes.citron;
  pleins(
    p,
    barres.flatMap((b) => (b.part === null ? [barre(b.k, base)] : [])),
    citron,
    1,
    0.22,
  );
  pleins(
    p,
    barres.flatMap((b) => (b.part === null ? [] : [barre(b.k, b.part)])),
    citron,
    1,
    0.85,
  );
}
