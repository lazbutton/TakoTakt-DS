// Les dessins des écrans sur <canvas>. Chacun reçoit de quoi dessiner (le contexte, sa taille en
// points, les teintes) et ses données ; il ne garde rien et ne demande rien. Les mesures sont celles
// des maquettes (ecran_onde, ecran_table, ecran_spectre… de outils/maquettes_mac.py).
import { placeFrequence, type AxeFrequence } from './courbes';
import { meler, type NomTeinte, type Teintes } from './teintes';

export interface Pinceau {
  ctx: CanvasRenderingContext2D;
  /** La taille du dessin, en points : le contexte est déjà à l'échelle de l'écran. */
  l: number;
  h: number;
  teintes: Teintes;
}

/** Des échantillons : ce qu'envoie le moteur, ou un tableau. */
export type Points = ArrayLike<number>;

function ligne(p: Pinceau, x1: number, y1: number, x2: number, y2: number, c: string): void {
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = 1;
  p.ctx.lineCap = 'butt';
  p.ctx.beginPath();
  p.ctx.moveTo(x1, y1);
  p.ctx.lineTo(x2, y2);
  p.ctx.stroke();
}

/** Le tracé d'une onde de −1 à 1, de x0 à x1, autour de y. */
function tracer(p: Pinceau, points: Points, x0: number, x1: number, y: number, a: number): void {
  const n = points.length;
  p.ctx.beginPath();
  for (let i = 0; i < n; i++) p.ctx.lineTo(x0 + ((x1 - x0) * i) / (n - 1), y - a * (points[i] ?? 0));
}

function trait(p: Pinceau, c: string, epaisseur: number): void {
  p.ctx.strokeStyle = c;
  p.ctx.lineWidth = epaisseur;
  p.ctx.lineJoin = 'round';
  p.ctx.lineCap = 'round';
  p.ctx.stroke();
}

/** La marge laissée au titre de l'écran, et celle du bas. */
export interface Marges {
  haut: number;
  bas: number;
}

export interface DonneesOnde {
  points: Points;
  /** Les voix de l'unisson, derrière : leurs points, et leur force de 0 à 1. */
  copies?: readonly { points: Points; force: number }[] | undefined;
  /** La force du trait : 1, la teinte de la piste. */
  force?: number | undefined;
  marges?: Marges | undefined;
  /** Une tête de lecture : sa place, de 0 à 1. */
  tete?: number | undefined;
}

export function dessinerOnde(p: Pinceau, d: DonneesOnde): void {
  const { l, h, teintes: k } = p;
  const { haut, bas } = d.marges ?? { haut: 34, bas: 14 };
  const y = (haut + h - bas) / 2;
  const a = (h - haut - bas) / 2 - 2;
  const c = d.force === undefined ? k.piste : meler(k.ecran, k.piste, d.force);
  ligne(p, 12, y, l - 12, y, k.bord);
  for (const copie of d.copies ?? []) {
    tracer(p, copie.points, 12, l - 12, y, a);
    trait(p, meler(k.ecran, c, copie.force), 1.4);
  }
  if (d.points.length < 2) return;
  tracer(p, d.points, 12, l - 12, y, a);
  p.ctx.lineTo(l - 12, y);
  p.ctx.lineTo(12, y);
  p.ctx.closePath();
  p.ctx.globalAlpha = 0.13;
  p.ctx.fillStyle = c;
  p.ctx.fill();
  p.ctx.globalAlpha = 1;
  tracer(p, d.points, 12, l - 12, y, a);
  trait(p, c, 2.2);
  if (d.tete === undefined) return;
  const i = Math.min(Math.max(d.tete, 0), 1) * (d.points.length - 1);
  const bout = Math.min(Math.floor(i), d.points.length - 2);
  const v = (d.points[bout] ?? 0) + ((d.points[bout + 1] ?? 0) - (d.points[bout] ?? 0)) * (i - bout);
  const x = 12 + ((l - 24) * i) / (d.points.length - 1);
  ligne(p, x, haut - 3, x, h - 12, meler(k.ecran, c, 0.4));
  p.ctx.fillStyle = k.blanc;
  p.ctx.beginPath();
  p.ctx.arc(x, y - a * v, 4.5, 0, 2 * Math.PI);
  p.ctx.fill();
}

export interface DonneesRelief {
  /** Les images de la table d'ondes, de l'avant à l'arrière, chacune de −1 à 1. */
  images: readonly Points[];
  /** Celle qu'on entend, et sa place dans la table, de 0 à 1. */
  courante: Points;
  position: number;
  /** Ce que balaie la modulation, de 0 à 1. */
  plage?: readonly [number, number] | undefined;
}

/** Une table d'ondes en relief ; l'image qu'on entend est allumée. */
export function dessinerRelief(p: Pinceau, d: DonneesRelief): void {
  const { l, h, teintes: k } = p;
  const n = d.images.length;
  const [dy, dx] = [3.9, 4.3];
  const [x0, x1, bas] = [14, l - 78, h - 24];
  for (let i = n - 1; i >= 0; i--) {
    const dedans = d.plage !== undefined && d.plage[0] * (n - 1) - 0.3 <= i && i <= d.plage[1] * (n - 1) + 0.3;
    tracer(p, d.images[i] ?? [], x0 + dx * i, x1 + dx * i, bas - dy * i, 13);
    trait(p, meler(k.ecran, k.piste, dedans ? 0.42 : 0.24), 1.2);
  }
  const ici = d.position * (n - 1);
  tracer(p, d.courante, x0 + dx * ici, x1 + dx * ici, bas - dy * ici, 13);
  trait(p, k.piste, 2.4);
}

export interface CoucheSpectre {
  /** Le niveau de chaque bande, en dB, des graves aux aigus. */
  bandes: Points;
  /** La teinte de sa piste ; sans elle, --piste. */
  teinte?: NomTeinte | undefined;
}

export interface DonneesSpectre {
  /** Une couche, ou celles de toutes les pistes empilées (le général). Autant de bandes dans chacune. */
  couches: readonly CoucheSpectre[];
  /** Ce que montre le bas de l'écran, en dB. */
  plancher?: number | undefined;
  /** La courbe d'un égaliseur par-dessus, en dB, des graves aux aigus. */
  courbe?: Points | undefined;
}

/** Le spectre d'une tranche, et la courbe de son égaliseur. */
export function dessinerSpectre(p: Pinceau, d: DonneesSpectre): void {
  const { ctx, l, h, teintes: k } = p;
  const plancher = d.plancher ?? -54;
  const [x0, x1, y0, y1] = [10, l - 10, 32, h - 7];
  const n = d.couches[0]?.bandes.length ?? 0;
  const pas = (x1 - x0) / Math.max(n, 1);
  const seule = d.couches.length === 1;
  const haut = (db: number): number => Math.max(1, (y1 - y0) * Math.min(Math.max(0, 1 - db / plancher), 1));
  ligne(p, x0, y1 + 0.5, x1, y1 + 0.5, k.bord);
  // Le bas de chaque barre : les couches s'empilent, chacune pour sa part de l'énergie de la bande.
  const totaux = Array.from({ length: n }, (_, i) =>
    d.couches.reduce((s, c) => s + 10 ** ((c.bandes[i] ?? -200) / 10), 1e-12),
  );
  const hauteurs = totaux.map((t) => haut(10 * Math.log10(t)));
  const base = new Float64Array(n).fill(y1);
  for (const couche of d.couches) {
    ctx.fillStyle = meler(k.ecran, couche.teinte === undefined ? k.piste : k[couche.teinte], seule ? 0.62 : 0.8);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const part = 10 ** ((couche.bandes[i] ?? -200) / 10) / (totaux[i] ?? 1);
      const hh = seule ? (hauteurs[i] ?? 0) : (hauteurs[i] ?? 0) * part;
      const y = (base[i] ?? y1) - hh;
      base[i] = y;
      if (seule) ctx.roundRect(x0 + i * pas, y, pas - 0.8, hh, 0.5);
      else ctx.rect(x0 + i * pas, y, pas - 0.8, hh);
    }
    ctx.fill();
  }
  if (d.courbe === undefined || d.courbe.length < 2) return;
  const m = d.courbe.length - 1;
  ctx.beginPath();
  for (let i = 0; i <= m; i++) {
    const y = (y0 + y1) / 2 - 4 - (d.courbe[i] ?? 0) * 1.7;
    ctx.lineTo(x0 + ((x1 - x0) * i) / m, Math.min(Math.max(y, y0 - 2), y1));
  }
  trait(p, k.blanc, 1.5);
}

export interface DonneesHarmoniques {
  /** Pour chaque harmonique, la part de chaque oscillateur (de 0 à 1). */
  parts: readonly (readonly number[])[];
  /** Le bruit sous chaque harmonique, en points de haut. */
  bruit?: Points | undefined;
}

/** Les harmoniques du mélange, chacune à la teinte de l'oscillateur qui la donne. */
export function dessinerHarmoniques(p: Pinceau, d: DonneesHarmoniques): void {
  const { l, h, teintes: k } = p;
  const n = d.parts.length;
  const pas = (l - 28) / Math.max(n, 1);
  const bas = h - 12;
  const forces = [1, 0.7, 0.46, 0.3];
  const barre = (i: number, y: number, hh: number, c: string, rayon: number): void => {
    p.ctx.fillStyle = c;
    p.ctx.beginPath();
    p.ctx.roundRect(14 + i * pas, y, pas - 3, hh, rayon);
    p.ctx.fill();
  };
  ligne(p, 12, bas + 0.5, l - 12, bas + 0.5, k.bord);
  d.parts.forEach((parts, i) => {
    const bruit = d.bruit?.[i] ?? 0;
    if (bruit > 0) barre(i, bas - bruit, bruit, k.releve, 1);
    const total = parts.reduce((s, x) => s + x, 0);
    if (total <= 0) return;
    const haut = Math.max(0, (20 * Math.log10(total) + 54) / 54) * (h - 50);
    let y = bas;
    parts.forEach((x, o) => {
      const hh = (haut * x) / total;
      if (hh <= 0.8) return;
      barre(i, y - hh, hh, meler(k.ecran, k.piste, forces[o] ?? 0.3), 1.5);
      y -= hh;
    });
  });
}

export interface DonneesNiveau {
  /** Un niveau par rangée (gauche, droite), de 0 à 1. */
  valeurs: readonly number[];
  /** La crête tenue de chaque rangée : une diode qui reste. */
  cretes?: readonly number[] | undefined;
  /** Le nombre de diodes, leur longueur dans le sens du niveau, leur largeur en travers, leurs écarts. */
  diodes: number;
  longueur: number;
  largeur: number;
  ecart: number;
  entre: number;
  vertical: boolean;
  /** Où commencent le citron et le rouge, de 0 à 1. */
  citron: number;
  rouge: number;
  rayon: number;
  eteinte: 'releve' | 'creux';
}

export function dessinerNiveau(p: Pinceau, d: DonneesNiveau): void {
  const { ctx, h, teintes: k } = p;
  const lots = new Map<string, [number, number][]>();
  d.valeurs.forEach((v, rangee) => {
    const crete = d.cretes?.[rangee];
    const tenue = crete === undefined ? -1 : Math.ceil(crete * d.diodes - 0.5) - 1;
    for (let i = 0; i < d.diodes; i++) {
      const place = (i + 0.5) / d.diodes;
      const allumee = place <= v || i === tenue;
      const c = !allumee
        ? k[d.eteinte]
        : i / d.diodes >= d.rouge
          ? k.rouge
          : i / d.diodes >= d.citron
            ? k.citron
            : k.vert;
      const lot = lots.get(c);
      if (lot === undefined) lots.set(c, [[i, rangee]]);
      else lot.push([i, rangee]);
    }
  });
  const pas = d.longueur + d.ecart;
  for (const [c, lot] of lots) {
    ctx.fillStyle = c;
    ctx.beginPath();
    for (const [i, rangee] of lot) {
      const travers = rangee * (d.largeur + d.entre);
      if (d.vertical) ctx.roundRect(travers, h - (i + 1) * pas + d.ecart, d.largeur, d.longueur, d.rayon);
      else ctx.roundRect(i * pas, travers, d.longueur, d.largeur, d.rayon);
    }
    ctx.fill();
  }
}

/** Les marges de l'écran d'un filtre, et ce qu'il montre : de +17 dB, 62 dB plus bas. */
export const FILTRE_MARGES = { cote: 14, haut: 32, bas: 18 } as const;
export const FILTRE_DB = { haut: 17, etendue: 62 } as const;

export interface DonneesFiltre {
  reponse: Points;
  seule?: Points | undefined;
  raies: readonly (readonly [number, number])[];
  balayage?: readonly [number, number] | undefined;
  axe: AxeFrequence;
  reperes: readonly number[];
  points: readonly { frequence: number; db: number; plein?: boolean }[];
}

export function dessinerFiltre(p: Pinceau, d: DonneesFiltre): void {
  const { ctx, l, h, teintes: k } = p;
  const { cote, haut } = FILTRE_MARGES;
  const bas = h - FILTRE_MARGES.bas;
  const x = (f: number): number => cote + (l - 2 * cote) * placeFrequence(d.axe, f);
  const y = (db: number): number =>
    haut + (bas - haut) * Math.min(Math.max((FILTRE_DB.haut - db) / FILTRE_DB.etendue, 0), 1);
  const courbe = (points: Points): void => {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      ctx.lineTo(cote + ((l - 2 * cote) * i) / (points.length - 1), y(points[i] ?? 0));
    }
  };
  for (const f of d.reperes) ligne(p, x(f), haut, x(f), bas, k.filet);
  ctx.fillStyle = meler(k.ecran, k.piste, 0.42);
  ctx.beginPath();
  for (const [f, db] of d.raies) if (db > -44) ctx.rect(x(f) - 0.75, y(db), 1.6, bas - y(db));
  ctx.fill();
  if (d.seule !== undefined) {
    courbe(d.seule);
    trait(p, meler(k.ecran, k.piste, 0.55), 1.4);
  }
  courbe(d.reponse);
  ctx.lineTo(l - cote, bas);
  ctx.lineTo(cote, bas);
  ctx.closePath();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = k.piste;
  ctx.fill();
  ctx.globalAlpha = 1;
  courbe(d.reponse);
  trait(p, k.piste, 2.2);
  const tenu = d.points.find((q) => q.plein === true);
  if (tenu !== undefined) {
    ctx.setLineDash([2, 3]);
    ligne(p, x(tenu.frequence), haut, x(tenu.frequence), bas, k.blanc);
    ctx.setLineDash([]);
  }
  if (d.balayage !== undefined) {
    const [a, b] = [x(Math.min(...d.balayage)), x(Math.max(...d.balayage))];
    ctx.fillStyle = k.citron;
    ctx.beginPath();
    ctx.roundRect(a, bas - 3, Math.min(b, l - cote) - a, 3, 1.5);
    ctx.fill();
  }
  for (const q of d.points) {
    ctx.beginPath();
    ctx.arc(x(q.frequence), y(q.db), 8.5, 0, 2 * Math.PI);
    ctx.fillStyle = q.plein === true ? k.blanc : k.ecran;
    ctx.fill();
    if (q.plein !== true) trait(p, k.piste, 1.6);
  }
}
