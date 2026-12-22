// Les dessins de l'écran Pas, aux mesures et aux teintes de ecran_pas, ecran_un_pas et ecran_motif
// (outils/maquettes_mac.py). Les textes n'y sont pas : ils sont dans la page.
import type { Pinceau } from '../../composants/dessins';
import { meler, type NomTeinte } from '../../composants/teintes';
import { hautDeVoie, VOIE, xDe, yDe, type Boite, type Geo } from './geometrie';
import { MESURE, NOIRE, type AccordPose } from './partition';

/** Au dixième de point, comme les maquettes. */
const f = (x: number): number => Math.round(x * 10) / 10;

function plein(p: Pinceau, x: number, y: number, l: number, h: number, c: string, rayon = 0): void {
  p.ctx.fillStyle = c;
  p.ctx.beginPath();
  if (rayon === 0) p.ctx.rect(f(x), f(y), f(l), f(h));
  else p.ctx.roundRect(f(x), f(y), f(l), f(h), Math.min(rayon, l / 2, h / 2));
  p.ctx.fill();
}
/** Beaucoup de rectangles d'une même teinte, en un seul tracé. */
function pleins(p: Pinceau, l: readonly (readonly [number, number, number, number])[], c: string, rayon: number): void {
  if (l.length === 0) return;
  p.ctx.fillStyle = c;
  p.ctx.beginPath();
  for (const [x, y, w, h] of l) p.ctx.roundRect(f(x), f(y), f(w), f(h), Math.min(rayon, w / 2, h / 2));
  p.ctx.fill();
}
function ligne(p: Pinceau, x1: number, y1: number, x2: number, y2: number, c: string, e = 1): void {
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = e;
  p.ctx.lineCap = 'butt';
  p.ctx.beginPath();
  p.ctx.moveTo(f(x1), f(y1));
  p.ctx.lineTo(f(x2), f(y2));
  p.ctx.stroke();
}
function courbe(p: Pinceau, points: readonly (readonly [number, number])[], c: string, e: number): void {
  if (points.length < 2) return;
  p.ctx.beginPath();
  for (const [x, y] of points) p.ctx.lineTo(f(x), f(y));
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = e;
  p.ctx.lineJoin = 'round';
  p.ctx.lineCap = 'round';
  p.ctx.stroke();
}

/** Un pas dans une voie : sa place, de 0 à 1 ; null : il ne verrouille pas. */
export interface Barre {
  k: number;
  part: number | null;
}
export interface Voie {
  barres: readonly Barre[];
  /** La place de la valeur de la piste, là où rien ne verrouille ; null : la vélocité, qui n'en a pas. */
  base: number | null;
}

export interface DonneesRouleau {
  geo: Geo;
  /** Ce que dure un pas de la piste, en impulsions. */
  d: number;
  accords: readonly AccordPose[];
  /** L'accord que joue la lecture, par son début. */
  accordIci: number | null;
  notes: readonly Boite[];
  derriere: readonly { teinte: NomTeinte; notes: readonly Boite[] }[];
  voies: readonly Voie[];
  /** Les pas choisis, et les autres tours du motif des mêmes. */
  choisis: ReadonlySet<number>;
  echos: ReadonlySet<number>;
}

const NOIRES = [1, 3, 6, 8, 10];

/** Une barre d'une voie : son rectangle. */
function barre(g: Geo, d: number, voie: number, k: number, part: number): [number, number, number, number] {
  const bas = hautDeVoie(g, voie) + VOIE.haut;
  const h = part * (VOIE.haut - 2);
  return [xDe(g, k * d) + 1.5, bas - h, xDe(g, (k + 1) * d) - xDe(g, k * d) - 3, h];
}

/** Tout, sauf ce que la lecture allume. */
export function dessinerRouleau(p: Pinceau, r: DonneesRouleau): void {
  const { geo: g, d } = r;
  const { teintes: k, ctx } = p;
  const bas = g.h - 10;
  const lp = xDe(g, d) - xDe(g, 0);
  // Les accords, et les rangées de leurs notes qu'ils éclairent
  const eclairee = meler(k.ecran, k.rose, 0.115);
  for (const a of r.accords) {
    const [xa, xb] = [Math.max(xDe(g, a.debut), g.x0), Math.min(xDe(g, a.fin), g.x1)];
    const classes = new Set(a.notes.map((n) => n % 12));
    for (let n = g.bas; n <= g.haut; n++) if (classes.has(n % 12)) plein(p, xa, yDe(g, n), xb - xa, g.lh, eclairee);
    plein(p, xa + 1, 52, xb - xa - 2, 22, meler(k.ecran, k.rose, a.debut === r.accordIci ? 0.5 : 0.24), 5);
  }
  // La grille : les temps, et les mesures plus haut
  for (let t = g.debut; t <= g.debut + g.duree; t += NOIRE) {
    const mesure = t % MESURE === 0;
    ligne(p, xDe(g, t), mesure ? 44 : g.y0, xDe(g, t), bas, mesure ? k.creux : k.filet);
  }
  // Le clavier, debout
  const ivoire = meler(k.texte, k.ecran, 0.22);
  for (let n = g.bas; n <= Math.min(g.haut, 127); n++) {
    const noire = NOIRES.includes(n % 12);
    plein(p, 46, yDe(g, n) + 0.5, noire ? 17 : 26, g.lh - 1, noire ? k.filet : ivoire, 1);
  }
  // Les pas choisis : leur colonne
  ctx.globalAlpha = 0.07;
  for (const x of r.choisis) if (dedans(g, d, x)) plein(p, xDe(g, x * d), g.y0, lp, bas - g.y0, k.blanc);
  ctx.globalAlpha = 1;
  // Les pistes derrière, puis la sienne
  const boite = (b: Boite): [number, number, number, number] => [b.x, b.y, b.l, b.h];
  for (const { teinte, notes } of r.derriere) pleins(p, notes.map(boite), meler(k.ecran, k[teinte], 0.46), 2);
  pleins(p, r.notes.filter((b) => b.faible).map(boite), meler(k.ecran, k.piste, 0.42), 2);
  pleins(p, r.notes.filter((b) => !b.faible).map(boite), k.piste, 2);
  for (const b of r.notes) {
    const choisi = r.choisis.has(b.k);
    if (!choisi && !r.echos.has(b.k)) continue;
    ctx.strokeStyle = choisi ? k.blanc : k.eteint;
    ctx.lineWidth = choisi ? 1.5 : 1;
    // Serrés, deux contours voisins ne se mordent pas.
    const m = b.l < 8 ? 1 : 2.5;
    ctx.beginPath();
    ctx.roundRect(f(b.x - m), f(b.y - m), f(b.l + 2 * m), f(b.h + 2 * m), 1 + m);
    ctx.stroke();
  }
  // Les voies : la vélocité, puis ce que des pas verrouillent
  r.voies.forEach((v, i) => {
    const y = hautDeVoie(g, i) + VOIE.haut;
    ligne(p, g.x0, y + 0.5, g.x1, y + 0.5, k.bord);
    const poses = v.barres.flatMap((b) => (b.part === null ? [] : [{ k: b.k, r: barre(g, d, i, b.k, b.part) }]));
    if (v.base === null) {
      pleins(
        p,
        poses.map((b) => b.r),
        meler(k.ecran, k.piste, 0.8),
        1.5,
      );
      return;
    }
    const base = y - VOIE.haut * v.base - 1;
    pleins(
      p,
      v.barres.filter((b) => b.part === null).map((b) => [xDe(g, b.k * d) + 2, base, lp - 4, 1.5]),
      k.eteint,
      0,
    );
    pleins(
      p,
      poses.map((b) => b.r),
      meler(k.ecran, k.citron, 0.3),
      1.5,
    );
    const tetes = (choisis: boolean): (readonly [number, number, number, number])[] =>
      poses.filter((b) => r.choisis.has(b.k) === choisis).map(({ r: [x, yy, l] }) => [x, yy, l, 2.5] as const);
    pleins(p, tetes(false), k.citron, 1);
    pleins(p, tetes(true), k.blanc, 1);
  });
}

const dedans = (g: Geo, d: number, k: number): boolean => k * d >= g.debut && k * d < g.debut + g.duree;

/** Ce que la lecture allume : les notes qui sonnent, et la vélocité du pas. */
export function dessinerIci(p: Pinceau, r: { geo: Geo; d: number; notes: readonly Boite[]; ici: Barre | null }): void {
  const blanc = p.teintes.blanc;
  pleins(
    p,
    r.notes.map((b) => [b.x, b.y, b.l, b.h]),
    blanc,
    2,
  );
  const part = r.ici?.part ?? null;
  if (r.ici !== null && part !== null && dedans(r.geo, r.d, r.ici.k))
    pleins(p, [barre(r.geo, r.d, 0, r.ici.k, part)], blanc, 1.5);
}

/** Une frappe d'un pas : sa force, de 0 à 1 et un peu plus pour la vélocité la plus forte. */
export interface DonneesUnPas {
  frappes: readonly number[];
}
/** Les marges de l'écran d'un pas : les côtés, le haut d'une frappe entière, le bas. */
export const UN_PAS = { cote: 14, bas: 22 } as const;
export const hautUnPas = (h: number): number => Math.min(40, h * 0.42);

/** Le pas de près : ses frappes, l'une après l'autre. */
export function dessinerUnPas(p: Pinceau, { frappes }: DonneesUnPas): void {
  const { l, h, teintes: k, ctx } = p;
  const [x0, x1, yb, y0] = [UN_PAS.cote, l - UN_PAS.cote, h - UN_PAS.bas, hautUnPas(h)];
  ligne(p, x0, yb + 0.5, x1, yb + 0.5, k.bord);
  const n = Math.max(frappes.length, 1);
  const lp = (x1 - x0) / n;
  frappes.forEach((v, i) => {
    const xa = x0 + lp * i;
    const points = Array.from({ length: 41 }, (_, j) => {
      const forme =
        Math.min(1, j / 4) * (0.42 + 0.58 * Math.exp(-Math.max(0, j - 4) / 11)) * (j < 36 ? 1 : (40 - j) / 4);
      return [xa + (lp * j) / 40, yb - (yb - y0) * v * forme] as const;
    });
    ctx.beginPath();
    ctx.moveTo(f(xa), f(yb));
    for (const [x, y] of points) ctx.lineTo(f(x), f(y));
    ctx.lineTo(f(xa + lp), f(yb));
    ctx.closePath();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = k.piste;
    ctx.fill();
    ctx.globalAlpha = 1;
    courbe(p, points, k.piste, 2);
    ctx.beginPath();
    ctx.arc(f(xa + lp * 0.1), f(yb - (yb - y0) * v), 3.6, 0, 2 * Math.PI);
    ctx.fillStyle = k.ecran;
    ctx.fill();
    ctx.strokeStyle = k.blanc;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  });
  for (let i = 0; i <= n; i++) ligne(p, x0 + lp * i, yb + 1, x0 + lp * i, yb + 5, k.creux);
}

export interface DonneesMotif {
  /** Les notes de chaque pas de la page ; aucune : il ne joue pas. */
  pas: readonly (readonly number[])[];
  /** Le pas que joue la lecture, et le pas choisi, dans la page. */
  ici: number;
  choisi: number;
  /** Où le trait qui relie les notes s'arrête : après ces pas. Rien : on ne les relie pas. */
  coupes: ReadonlySet<number> | null;
}
export const MOTIF = { cote: 14, haut: 42, bas: 24 } as const;

/** Le motif : seize pas au plus, à la hauteur de leurs notes. */
export function dessinerMotif(p: Pinceau, r: DonneesMotif): void {
  const { l, h, teintes: k, ctx } = p;
  const [x0, x1, y0, y1] = [MOTIF.cote, l - MOTIF.cote, Math.min(MOTIF.haut, h * 0.36), h - MOTIF.bas];
  const lp = (x1 - x0) / Math.max(r.pas.length, 1);
  const toutes = [...new Set(r.pas.flat())].sort((a, b) => a - b);
  const [min, max] = [toutes[0] ?? 0, toutes.at(-1) ?? 0];
  const y = (n: number): number => (max === min ? (y0 + y1) / 2 : y1 - ((y1 - y0) * (n - min)) / (max - min));
  const x = (i: number): number => x0 + lp * (i + 0.5);
  for (const n of toutes) ligne(p, x0, y(n), x1, y(n), k.filet);
  if (r.coupes !== null) {
    let suite: [number, number][] = [];
    r.pas.forEach(([n], i) => {
      if (n !== undefined) suite.push([x(i), y(n)]);
      if (r.coupes?.has(i) === true || i === r.pas.length - 1) {
        courbe(p, suite, meler(k.ecran, k.piste, 0.4), 1.5);
        suite = [];
      }
    });
  }
  const c = Math.min(11, lp - 2, toutes.length > 1 ? Math.max(4, ((y1 - y0) / (toutes.length - 1)) * 0.9 + 2) : 11);
  r.pas.forEach((notes, i) => {
    if (notes.length === 0) plein(p, x(i) - 2, y1 + 3, 4, 4, k.creux, 2);
    for (const n of notes) plein(p, x(i) - c / 2, y(n) - c / 2, c, c, i === r.ici ? k.blanc : k.piste, 3);
    if (i !== r.choisi) return;
    ctx.strokeStyle = k.blanc;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const [n] = notes;
    if (n === undefined) ctx.roundRect(f(x(i) - 4.5), f(y1 + 0.5), 9, 9, 4);
    else for (const m of notes) ctx.roundRect(f(x(i) - c / 2 - 2.5), f(y(m) - c / 2 - 2.5), c + 5, c + 5, 4);
    ctx.stroke();
  });
}
