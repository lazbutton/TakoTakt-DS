// Les dessins de l'écran Batterie : des chemins SVG calculés d'après les réglages d'un fût, aux mesures de la
// maquette (forme_du_son, ecran_corps, ecran_claque, ecran_bruit, fx_saturation de outils/maquettes_mac.py).
// Aucun message du protocole ne porte l'onde d'un fût : ce sont les lois du moteur (mac/moteur/src/batterie/),
// refaites ici pour l'œil, pas le son. Le bruit et la claque viennent d'un tirage semé : le même à chaque fois.

/** La valeur d'un réglage du fût montré, dans son unité. */
export type Lire = (id: DessinId) => number;
export type DessinId =
  | 'fut_corps.actif'
  | 'fut_corps.onde'
  | 'fut_corps.accord'
  | 'fut_corps.chute'
  | 'fut_corps.vitesse'
  | 'fut_corps.declin'
  | 'fut_corps.courbe'
  | 'fut_corps.fm'
  | 'fut_corps.phase'
  | 'fut_corps.rapport'
  | 'fut_corps.second'
  | 'fut_corps.second_declin'
  | 'fut_claque.actif'
  | 'fut_claque.sorte'
  | 'fut_claque.hauteur'
  | 'fut_claque.duree'
  | 'fut_claque.durete'
  | 'fut_claque.retard'
  | 'fut_claque.niveau'
  | 'fut_bruit.actif'
  | 'fut_bruit.declin'
  | 'fut_bruit.attaque'
  | 'fut_bruit.eclats'
  | 'fut_bruit.ecart'
  | 'fut_bruit.traine'
  | 'fut_bruit.niveau'
  | 'fut_couleur.actif'
  | 'fut_couleur.genre'
  | 'fut_couleur.saturation';

/** Un chemin, et ce qu'il faut pour le dessiner fermé (une aire). */
export interface Point {
  x: number;
  y: number;
}

const f1 = (v: number): string => (Math.round(v * 10) / 10).toString();
export const chemin = (p: readonly Point[], ferme = false): string =>
  p.length === 0 ? '' : `M${p.map((q) => `${f1(q.x)} ${f1(q.y)}`).join(' ')}${ferme ? 'Z' : ''}`;
export const aire = (p: readonly Point[], y0: number): string => {
  const [a, z] = [p[0], p.at(-1)];
  if (a === undefined || z === undefined) return '';
  return chemin([{ x: a.x, y: y0 }, ...p, { x: z.x, y: y0 }], true);
};

/** Un tirage semé (mulberry32) : de 0 à 1. */
export function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Le temps qu'un son en couches met à perdre 60 dB : la courbe plie le temps du déclin. */
export function enveloppe(ms: number, declin: number, courbe: number): number {
  if (declin <= 0) return ms === 0 ? 1 : 0;
  return 10 ** (-3 * (ms / declin) ** (2 ** (0.015 * courbe)));
}

/** La hauteur part de « chute » demi-tons au-dessus de l'accord ; l'écart en hertz s'éteint. */
export function hertz(accord: number, chute: number, vitesse: number, ms: number): number {
  return accord * (1 + (2 ** (chute / 12) - 1) * Math.exp(-ms / Math.max(vitesse, 0.05)));
}

/** Les tours faits depuis la frappe : l'intégrale de la hauteur. */
function tours(accord: number, chute: number, vitesse: number, ms: number): number {
  const tau = Math.max(vitesse, 0.05);
  return (accord * (ms + (2 ** (chute / 12) - 1) * tau * (1 - Math.exp(-ms / tau)))) / 1000;
}

function onde(sorte: number, p: number): number {
  const q = p - Math.floor(p);
  if (sorte === 1) return 1 - 4 * Math.abs(((q + 0.25) % 1) - 0.5);
  if (sorte === 2) return q < 0.5 ? 1 : -1;
  return Math.sin(2 * Math.PI * q);
}

/** Le corps à cet instant, de −1 à 1. */
export function corps(v: Lire, ms: number): number {
  const s = v('fut_corps.second') / 100;
  const g1 = Math.min(1, 2 - 2 * s);
  const g2 = Math.min(1, 2 * s);
  const declin = v('fut_corps.declin');
  const courbe = v('fut_corps.courbe');
  const declin2 = (declin * v('fut_corps.second_declin')) / 100;
  const t = tours(v('fut_corps.accord'), v('fut_corps.chute'), v('fut_corps.vitesse'), ms) + v('fut_corps.phase') / 360;
  const t2 = t * v('fut_corps.rapport');
  // La FM : le second son plie la phase du premier, de moins en moins.
  const fm = (v('fut_corps.fm') / 100) * 0.8 * Math.sin(2 * Math.PI * t2) * enveloppe(ms, declin2 / 0.7, 0);
  const sorte = v('fut_corps.onde');
  let y = g1 * enveloppe(ms, declin, courbe) * onde(sorte, t + fm);
  if (g2 > 0) y += g2 * enveloppe(ms, declin2, courbe) * onde(sorte, t2);
  return y / Math.max(g1 + g2, 1);
}

/** Les durées de l'axe du temps : la première qui contient tout le son. */
const DUREES = [100, 200, 300, 500, 800, 1000, 1500, 2000, 3000, 5000, 10000];
const GRADUATIONS: Readonly<Record<number, number>> = {
  100: 20,
  200: 50,
  300: 50,
  500: 100,
  800: 200,
  1000: 200,
  1500: 250,
  2000: 500,
  3000: 500,
  5000: 1000,
  10000: 2000,
};

/** Une couche s'entend-elle : allumée, et avec du volume. */
const corpsLa = (v: Lire): boolean => v('fut_corps.actif') >= 0.5;
const claqueLa = (v: Lire): boolean => v('fut_claque.actif') >= 0.5 && v('fut_claque.niveau') > 0;
const bruitLa = (v: Lire): boolean => v('fut_bruit.actif') >= 0.5 && v('fut_bruit.niveau') > 0;

/** L'axe du temps du grand dessin : sa durée et ses graduations. */
export function axe(v: Lire): { duree: number; pas: number } {
  const dure = [
    corpsLa(v) ? v('fut_corps.declin') : 0,
    claqueLa(v) ? v('fut_claque.retard') + v('fut_claque.duree') : 0,
    bruitLa(v)
      ? v('fut_bruit.declin') + v('fut_bruit.attaque') + (v('fut_bruit.eclats') - 1) * v('fut_bruit.ecart')
      : 0,
  ].reduce((a, b) => Math.max(a, b), 1);
  const duree = DUREES.find((d) => d >= dure) ?? 10000;
  return { duree, pas: GRADUATIONS[duree] ?? duree / 5 };
}

export interface Forme {
  duree: number;
  pas: number;
  /** La courbe du corps, son aire ; rien sans corps. */
  corps: string;
  aireCorps: string;
  claque: string;
  bruit: { x: number; y: number; h: number }[];
  hauteur: string;
  /** La place du début de la hauteur, et de sa fin (les deux textes). */
  debut: Point;
  fin: Point;
  x: (ms: number) => number;
}

/** Le grand dessin : le son du fût, sa hauteur qui tombe. « l » et « h » : la taille de l'écran. */
export function formeDuSon(v: Lire, l: number, h: number): Forme {
  const [x0, x1, y0, y1] = [14, l - 14, 36, h - 22];
  const ym = (y0 + y1) / 2;
  const a = (y1 - y0) / 2;
  const { duree, pas } = axe(v);
  const x = (ms: number): number => x0 + ((x1 - x0) * ms) / duree;
  const colonnes = Math.max(Math.round(x1 - x0), 1);

  // Le corps : le plus bas et le plus haut de chaque colonne. Une basse y est une ligne, un aigu une bande.
  const courbe: Point[] = [];
  if (corpsLa(v)) {
    const brut: [number, number][] = [];
    let crete = 1e-6;
    const PARTS = 6;
    for (let i = 0; i < colonnes; i++) {
      let [bas, haut] = [Infinity, -Infinity];
      for (let k = 0; k < PARTS; k++) {
        const y = corps(v, ((i + k / PARTS) * duree) / colonnes);
        bas = Math.min(bas, y);
        haut = Math.max(haut, y);
      }
      brut.push([bas, haut]);
      crete = Math.max(crete, -bas, haut);
    }
    brut.forEach(([bas, haut], i) => {
      const xi = x0 + ((x1 - x0) * i) / colonnes;
      courbe.push({ x: xi, y: ym - (a * haut) / crete }, { x: xi, y: ym - (a * bas) / crete });
    });
  }

  const claque: Point[] = [];
  if (claqueLa(v)) {
    const alea = tirage(2);
    const debut = v('fut_claque.retard');
    const dure = Math.max(v('fut_claque.duree') * 1.5, 1);
    for (let i = 0; i < 40; i++) {
      const t = (dure * i) / 40;
      claque.push({ x: x(debut + t), y: ym - a * 0.8 * Math.exp(-i / 9) * (2 * alea() - 1) });
    }
  }

  const bruit: { x: number; y: number; h: number }[] = [];
  if (bruitLa(v)) {
    const alea = tirage(7);
    const declin = Math.max(v('fut_bruit.declin'), 1);
    const pasBarre = duree / 333;
    for (let t = 0; t < declin * 1.3 && t < duree; t += pasBarre) {
      const hh = a * 0.3 * Math.exp(-t / (declin * 0.345)) * (0.4 + 0.6 * alea());
      if (hh < 0.3) continue;
      bruit.push({ x: x(t), y: ym - hh, h: 2 * hh });
    }
  }

  const [chute, vitesse] = [v('fut_corps.chute'), v('fut_corps.vitesse')];
  const hauteur: Point[] = [];
  for (let i = 0; i <= 100; i++) {
    const t = (duree * i) / 100;
    const reste = chute > 0 ? Math.exp(-t / Math.max(vitesse, 0.05)) : 0;
    hauteur.push({ x: x(t), y: y0 + 4 + (y1 - y0 - 8) * (1 - reste) });
  }

  return {
    duree,
    pas,
    corps: chemin(courbe),
    aireCorps: aire(courbe, ym),
    claque: chemin(claque),
    bruit,
    hauteur: corpsLa(v) ? chemin(hauteur) : '',
    debut: { x: x0 + 1, y: y0 + 4 },
    fin: { x: x1, y: y1 - 10 },
    x,
  };
}

/** L'écran du corps : l'enveloppe, et la hauteur qui tombe ; ses deux poignées. */
export function dessinCorps(
  v: Lire,
  l: number,
  h: number,
): { enveloppe: string; aire: string; hauteur: string; poignees: [Point, Point] } {
  // Un écran bas (petite fenêtre) rogne la place du titre.
  const [x0, x1, y0, y1] = [14, l - 14, Math.min(40, Math.max(28, h - 78)), h - 16];
  const declin = Math.max(v('fut_corps.declin'), 1);
  const courbe = v('fut_corps.courbe');
  const [chute, vitesse] = [v('fut_corps.chute'), v('fut_corps.vitesse')];
  // La maquette montre une chute de 18 à pleine hauteur ; au-delà, elle ne monte plus.
  const amplitude = chute <= 0 ? 0 : Math.min(1, Math.sqrt(chute / 18));
  const points = Array.from({ length: 101 }, (_, i) => {
    const t = (declin * i) / 100;
    return { i, x: x0 + ((x1 - x0) * i) / 100, t };
  });
  const env = points.map((p) => ({ x: p.x, y: y1 - (y1 - y0) * enveloppe(p.t, declin, courbe) }));
  const hauteur = points.map((p) => ({
    x: p.x,
    y: y1 - (y1 - y0) * (0.12 + 0.88 * amplitude * Math.exp(-p.t / Math.max(vitesse, 0.05))),
  }));
  return {
    enveloppe: chemin(env),
    aire: aire(env, y1),
    hauteur: chemin(hauteur),
    poignees: [hauteur[0] ?? { x: x0, y: y1 }, hauteur[24] ?? { x: x0, y: y1 }],
  };
}

/** L'écran de la claque : une onde brève, de la sorte choisie (Clic, Bois, Métal, Souffle). */
export function dessinClaque(v: Lire, l: number, h: number): string {
  if (v('fut_claque.actif') < 0.5 || v('fut_claque.niveau') <= 0) return '';
  const [x0, x1, ym] = [14, l - 14, (h + 24) / 2];
  const ampleur = Math.min(40, (h - 34) / 2);
  const alea = tirage(9);
  const sorte = v('fut_claque.sorte');
  const durete = v('fut_claque.durete') / 100;
  // La fenêtre : une fois et demie la durée. La hauteur dit combien de tours on y voit.
  const cycles = Math.min(Math.max((v('fut_claque.hauteur') * v('fut_claque.duree')) / 1000, 2), 60);
  return chemin(
    Array.from({ length: 151 }, (_, i) => {
      const u = i / 150;
      const env = Math.exp(-u * 4.4) * Math.min(1, i / (1 + 8 * (1 - durete)));
      const phi = 2 * Math.PI * cycles * (u + 0.45 * (1 - Math.exp(-u * 5)) * (sorte === 0 ? 1 : 0.2));
      const bruit = 2 * alea() - 1;
      let y: number;
      if (sorte === 1) y = 0.6 * Math.sin(phi * 0.6) + 0.4 * Math.sin(phi * 1.6);
      else if (sorte === 2) y = Math.sin(phi + 2.5 * Math.sin(phi * 1.41));
      else if (sorte === 3) y = bruit;
      else y = Math.sin(phi) + 0.35 * durete * bruit;
      return { x: x0 + (x1 - x0) * u, y: ym - ampleur * env * y };
    }),
  );
}

/** L'écran du bruit : 88 barres qui retombent, les premiers instants de son déclin. */
export function dessinBruit(v: Lire, l: number, h: number): { x: number; y: number; h: number }[] {
  if (v('fut_bruit.actif') < 0.5 || v('fut_bruit.niveau') <= 0) return [];
  const [x0, x1, ym] = [14, l - 14, (h + 24) / 2];
  const ampleur = Math.min(42, (h - 30) / 2);
  const alea = tirage(6);
  const declin = Math.max(v('fut_bruit.declin'), 1);
  const fenetre = 0.53 * declin;
  const [eclats, ecart, attaque] = [v('fut_bruit.eclats'), v('fut_bruit.ecart'), v('fut_bruit.attaque')];
  const traine = v('fut_bruit.traine') / 100;
  const chute = (t: number): number => 10 ** ((-3 * t) / declin);
  return Array.from({ length: 88 }, (_, i) => {
    const t = (fenetre * i) / 88;
    let env = chute(t);
    if (eclats > 1) {
      const fin = (eclats - 1) * ecart;
      // Chaque départ retombe jusqu'au suivant ; puis la traîne.
      env = t < fin ? 10 ** ((-1.5 * (t % ecart)) / ecart) : traine * chute(t - fin);
    }
    if (attaque > 0) env *= Math.min(1, t / attaque);
    const hh = ampleur * env * (0.3 + 0.7 * alea());
    return { x: x0 + ((x1 - x0) * i) / 88, y: ym - hh, h: 2 * hh };
  });
}

/** La courbe d'une saturation du moteur : de pente positive en zéro (coup.cpp). */
function courbeDe(genre: number, x: number): number {
  const BIAIS = 0.35;
  if (genre === 0) return Math.tanh(x + BIAIS) - Math.tanh(BIAIS);
  if (genre === 1) return x / Math.sqrt(1 + x * x);
  if (genre === 2) return x > 0 ? -Math.expm1(-x) : Math.expm1(0.5 * x) * 2;
  const a = Math.min(Math.max(x, -1.5), 1.5);
  return a - (a * a * a * 4) / 27;
}

/** Ce qui sort pour ce qui entre (de −1 à 1) : un gain de 16 × s², et la crête reste la crête. */
export function saturer(genre: number, saturation: number, x: number): number {
  const g = 16 * (saturation / 100) ** 2;
  if (g <= 0) return x;
  return courbeDe(genre, g * x) / (0.5 * (courbeDe(genre, g) - courbeDe(genre, -g)));
}

export interface Couleur {
  courbe: string;
  aire: string;
  /** Le point blanc qu'on attrape. */
  point: Point;
  xm: number;
  ym: number;
  a: number;
}

export function dessinCouleur(v: Lire, l: number, h: number): Couleur {
  const [xm, ym, a] = [l / 2, (h + 24) / 2, (h - 46) / 2];
  const actif = v('fut_couleur.actif') >= 0.5;
  const [genre, saturation] = [v('fut_couleur.genre'), actif ? v('fut_couleur.saturation') : 0];
  const points = Array.from({ length: 101 }, (_, i) => {
    const x = -1 + (2 * i) / 100;
    return { x: xm + x * (l / 2 - 20), y: ym - (a * saturer(genre, saturation, x)) / 1.32 };
  });
  return { courbe: chemin(points), aire: aire(points, ym), point: points[64] ?? { x: xm, y: ym }, xm, ym, a };
}
