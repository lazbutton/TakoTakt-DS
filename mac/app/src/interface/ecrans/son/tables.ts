// Les tables d'ondes pour le dessin : les recettes de mac/sons/tables/usine.h, refaites en TypeScript avec moins
// d'harmoniques (l'écran n'en montre pas plus que ce qu'on voit). Le son, lui, vient du moteur. Dans l'ordre des
// choix de « osc.table » ; une table de plus au registre se dessine comme la dernière.

/** Les harmoniques d'un cadre : leur amplitude et leur phase, de 1 à N. */
export interface Harmoniques {
  amplitude: Float64Array;
  phase: Float64Array;
}

export const N = 64;
const PI = Math.PI;

const entre = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Où tombe « position » parmi n étapes égales : l'étape de départ, et la part du chemin vers la suivante. */
function etape(position: number, n: number): [number, number] {
  const x = Math.min(Math.max(position, 0), 1) * (n - 1);
  const i = Math.min(Math.floor(x), n - 2);
  return [i, x - i];
}

/** La bosse d'une résonance de fréquence f0 et de largeur « bande », vue à la fréquence f. */
function bosse(f: number, f0: number, bande: number): number {
  const d = (f * f - f0 * f0) / (f * bande);
  return 1 / Math.sqrt(1 + d * d);
}

function bessel(k: number, x: number): number {
  const points = 64;
  let s = 0;
  for (let i = 0; i < points; i++) {
    const t = (PI * (i + 0.5)) / points;
    s += Math.cos(k * t - x * Math.sin(t));
  }
  return s / points;
}

const VOYELLES: readonly { f: readonly number[]; db: readonly number[]; bande: readonly number[] }[] = [
  { f: [650, 1080, 2650, 2900, 3250], db: [0, -6, -7, -8, -22], bande: [80, 90, 120, 130, 140] },
  { f: [400, 1700, 2600, 3200, 3580], db: [0, -14, -12, -14, -20], bande: [70, 80, 100, 120, 120] },
  { f: [290, 1870, 2800, 3250, 3540], db: [0, -15, -18, -20, -30], bande: [40, 90, 100, 120, 120] },
  { f: [400, 800, 2600, 2800, 3000], db: [0, -10, -12, -12, -26], bande: [40, 80, 100, 120, 120] },
  { f: [350, 600, 2700, 2900, 3300], db: [0, -20, -17, -14, -26], bande: [40, 60, 100, 120, 120] },
];

const RANGS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
const JEUX = [
  [1.0, 0.3, 0.1, 0, 0, 0, 0, 0, 0, 0],
  [1.0, 0.8, 0.6, 0.5, 0.1, 0.3, 0.2, 0, 0, 0],
  [0.9, 0.8, 0.8, 0.7, 0.4, 0.6, 0.6, 0.3, 0.4, 0.3],
  [0.6, 0.5, 0.9, 0.6, 0.9, 0.7, 0.8, 0.7, 0.6, 0.6],
];

type Recette = (position: number, h: Harmoniques) => void;

const voyelles: Recette = (position, c) => {
  const [i, part] = etape(position, 5);
  const [a, b] = [VOYELLES[i], VOYELLES[i + 1]];
  if (a === undefined || b === undefined) return;
  for (let h = 1; h <= N; h++) {
    const f = 110 * h;
    let somme = 0;
    for (let k = 0; k < 5; k++) {
      const f0 = (a.f[k] ?? 0) * ((b.f[k] ?? 1) / (a.f[k] ?? 1)) ** part;
      const db = entre(a.db[k] ?? 0, b.db[k] ?? 0, part);
      somme += 10 ** (db / 20) * bosse(f, f0, 2.5 * entre(a.bande[k] ?? 0, b.bande[k] ?? 0, part));
    }
    c.amplitude[h] = f > 4000 ? somme * (4000 / f) ** 4 : somme;
  }
  c.amplitude[1] = (c.amplitude[1] ?? 0) + 0.5;
};

const verre: Recette = (position, c) => {
  c.amplitude[1] = 1;
  const pente = entre(1.6, 0.22, position);
  for (let k = 2; k * k <= N; k++) {
    const h = k * k;
    c.amplitude[h] = 0.9 * Math.exp(-pente * (k - 1));
    c.phase[h] = 0.5 * PI * k;
    if (h + 1 <= N) c.amplitude[h + 1] = 0.25 * position * (c.amplitude[h] ?? 0);
  }
};

const formes: Recette = (position, c) => {
  const [i, part] = etape(position, 4);
  for (let h = 1; h <= N; h++) {
    const impaire = h % 2 === 1;
    const liste = [
      h === 1 ? 1 : 0,
      impaire ? ((8 / (PI * PI)) * (Math.floor(h / 2) % 2 === 0 ? 1 : -1)) / (h * h) : 0,
      ((2 / PI) * (impaire ? 1 : -1)) / h,
      impaire ? 4 / PI / h : 0,
    ];
    c.amplitude[h] = entre(liste[i] ?? 0, liste[i + 1] ?? 0, part);
  }
};

const harmoniques: Recette = (position, c) => {
  const centre = 5 * position;
  for (let h = 1; h <= N; h++) {
    const d = (Math.log2(h) - centre) / 0.45;
    c.amplitude[h] = Math.exp(-0.5 * d * d);
  }
  c.amplitude[1] = Math.max(c.amplitude[1] ?? 0, 0.35);
};

const resonance: Recette = (position, c) => {
  const coupure = 2 ** (1 + 5 * position);
  for (let h = 1; h <= N; h++) {
    const x = h / coupure;
    const gain = 1 / Math.sqrt((1 - x * x) * (1 - x * x) + (x / 6) * (x / 6));
    c.amplitude[h] = ((h % 2 === 1 ? 1 : -1) / h) * gain;
  }
};

const orgue: Recette = (position, c) => {
  const [i, part] = etape(position, 4);
  RANGS.forEach((rang, k) => {
    c.amplitude[rang] = entre(JEUX[i]?.[k] ?? 0, JEUX[i + 1]?.[k] ?? 0, part);
    c.phase[rang] = 2 * PI * ((rang * 0.381966011) % 1);
  });
};

const impulsion: Recette = (position, c) => {
  const largeur = 0.5 * 0.06 ** position;
  for (let h = 1; h <= N; h++) {
    c.amplitude[h] = (2 / (PI * h)) * Math.sin(PI * h * largeur);
    c.phase[h] = 0.5 * PI;
  }
};

const cloche: Recette = (position, c) => {
  const indice = 6 * position;
  for (let k = -24; k <= 24; k++) {
    const rang = 1 + 3 * k;
    if (Math.abs(rang) > N) continue;
    const a = bessel(Math.abs(k), indice) * (k < 0 && -k % 2 === 1 ? -1 : 1);
    if (rang > 0) c.amplitude[rang] = (c.amplitude[rang] ?? 0) + a;
    else c.amplitude[-rang] = (c.amplitude[-rang] ?? 0) - a;
  }
};

export const TABLES: readonly Recette[] = [voyelles, verre, formes, harmoniques, resonance, orgue, impulsion, cloche];

/** Le cadre d'une table à cette position (0 à 1). */
export function cadre(table: number, position: number): Harmoniques {
  const h = { amplitude: new Float64Array(N + 1), phase: new Float64Array(N + 1) };
  (TABLES[table] ?? cloche)(position, h);
  return h;
}
