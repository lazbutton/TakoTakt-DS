// Les lois des cinq mouvements, sans écran ni horloge : un âge en secondes entre, une place ou une part sort. Ce sont celles
// de la maquette (outils/maquette_compose/vivant.js), que l'essai rejoue à côté (essais/unitaires/compose-mouvement.test.ts).
// Elle compte en points d'une fenêtre de 1440 × 900, où l'unité de l'app en vaut un et demi.

/** Un point de la maquette, en unités. */
export const PT = 1 / 1.5;
/** Une place, en unités : x, y. */
export type Place = readonly [number, number];
type Allant = { readonly x: number; readonly y: number };

const borne = (u: number): number => Math.min(Math.max(u, 0), 1);
/** Vite d'abord, puis elle se pose. */
export const douce = (u: number): number => 1 - (1 - borne(u)) ** 3;
/** Elle dépasse un peu, et revient : ce qu'on vient de poser. */
export const rebond = (u: number): number => 1 + 2.9 * (borne(u) - 1) ** 3 + 1.9 * (borne(u) - 1) ** 2;

// --- La corde ---------------------------------------------------------------------------------------------------------

/** Ce qu'elle vibre en tout ; en combien elle s'éteint ; sa vitesse, en radians par seconde. */
export const VIBRE = 1.8;
const [ETEINTE, VITESSE] = [0.32, 52];
/** Sous cette part de sa course, elle est droite. */
const DROITE = 0.04;
const MORCEAUX = 18;
/** Où en est sa course à cet âge : de −1 à 1, fois sa force. */
export const elan = (age: number, force = 1): number =>
  age < 0 || age >= VIBRE ? 0 : force * Math.exp(-age / ETEINTE) * Math.sin(age * VITESSE);
/** De combien son ventre s'écarte à pleine course : une longue corde bat plus large, jusqu'à sept points. */
export const course = (l: number): number => Math.min(7, 2.5 + l / PT / 90) * PT;
/** Son ventre est un peu avant le milieu : elle n'est pas pincée droit. */
const ventre = (u: number): number => Math.sin(Math.PI * u) + 0.35 * Math.sin(2 * Math.PI * u);
/** Le plus loin qu'elle aille d'un trait droit, pincée à cette force : l'air à laisser à sa zone. */
export const debord = (l: number, force = 1): number => 1.07 * course(l) * force;
/** Ses points, de x1 à x2 : deux quand elle est droite. */
export function pointsDeLaCorde(x1: number, x2: number, y: number, e: number): Place[] {
  if (Math.abs(e) < DROITE) return [[x1, y], [x2, y]]; // prettier-ignore
  const h = course(Math.abs(x2 - x1)) * e;
  return Array.from({ length: MORCEAUX + 1 }, (_, i) => {
    const u = i / MORCEAUX;
    return [x1 + (x2 - x1) * u, y + h * ventre(u)];
  });
}
/** Ce qui reste de clair sur la corde qu'une note frappe, de 0 à 1 : elle n'est là que le temps de sonner. */
export const reste = (age: number): number => (age < 0 || age >= VIBRE ? 0 : 0.85 * Math.exp(-age / 0.42));

// --- Le courant -------------------------------------------------------------------------------------------------------

/** D'un bout à l'autre du fil, où que la note parte. */
export const COURT = 0.55;
const [GRAINS, SUIT] = [6, 0.012];
/** Où l'on est à la part u du chemin : de « de » au premier coude, à la hauteur du premier point, puis de point en point. */
export function surLeFil(fil: readonly Allant[], de: number, u: number): Place {
  const [tete, ...suite] = fil;
  if (tete === undefined) return [de, 0];
  const points = suite.length > 0 ? suite : [tete];
  let [x, y] = [de, tete.y];
  let loin = 0;
  for (const p of points) {
    loin += Math.hypot(p.x - x, p.y - y);
    [x, y] = [p.x, p.y];
  }
  loin *= borne(u);
  [x, y] = [de, tete.y];
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (loin < d) return [x + ((p.x - x) * loin) / d, y + ((p.y - y) * loin) / d];
    loin -= d;
    [x, y] = [p.x, p.y];
  }
  return [x, y];
}
/** Une note sur le fil : six grains qui se suivent, le premier le plus gros, et le tout s'efface en arrivant. « o » : leur
 * clarté, de 0 à 1. */
export function traine(age: number, force: number): { readonly u: number; readonly r: number; readonly o: number }[] {
  const u = age / COURT;
  if (u < 0 || u >= 1) return [];
  const clair = Math.min(0.5 + force / 2, 1.14);
  return Array.from({ length: GRAINS }, (_, q) => ({
    u: Math.max(0, douce(u) - q * SUIT),
    r: (2.6 - q * 0.35) * PT,
    o: Math.min((1 - u) * (1 - q / 7) * clair, 1),
  }));
}
/** En lecture, depuis quand une note joue, en secondes : d'après le pas où l'on est, celui de la note et la longueur de la
 * phrase qui tourne ; « pas » : ce que dure un pas. Elle ne vient qu'à son pas, jamais avant : au premier tour, la fin de la
 * phrase n'a pas joué (« depuis » : les pas écoulés depuis que la lecture est partie). */
export function ageEnLecture(
  ici: number,
  note: number,
  longueur: number,
  pas: number,
  depuis = Infinity,
): number | null {
  const d = (((ici - note) % longueur) + longueur) % longueur;
  return d > depuis ? null : d * pas;
}

// --- L'ambre ----------------------------------------------------------------------------------------------------------

/** Un tiret, un vide : sept points chacun. Ils avancent de vingt-six points par seconde, vers la droite. */
export const TIRET = 7 * PT;
export const marche = (n: number): number => (n * 26 * PT) % (2 * TIRET);
/** Les temps qui restent avant la mesure, celui qu'on entend compris : 4, 3, 2, 1. */
export const tempsAvant = (pas: number, temps = 4, pasParTemps = 4): number =>
  Math.max(
    1,
    temps - Math.floor((((pas % (temps * pasParTemps)) + temps * pasParTemps) % (temps * pasParTemps)) / pasParTemps),
  );

// --- Le trait ---------------------------------------------------------------------------------------------------------

/** Comment une suite se dessine : ce que chacun prend, son retard sur celui d'avant, et ce qu'on attend d'abord, en secondes. */
export interface Allure {
  readonly duree: number;
  readonly ecart: number;
  readonly apres?: number;
}
/** Les notes d'une section, de gauche à droite ; rang : leur pas. */
export const NOTES: Allure = { duree: 0.16, ecart: 0.012 };
/** Ses accords ; rang : leur pas. */
export const ACCORDS: Allure = { duree: 0.2, ecart: 0.012 };
/** Ce qu'on propose, une section après l'autre. */
export const SECTIONS: Allure = { duree: 0.25, ecart: 0.07 };
/** À l'ouverture, ses bras et leurs lignes se déroulent l'un après l'autre. */
export const EVEIL: Allure = { duree: 0.55, ecart: 0.11, apres: 0.15 };
/** À cet âge, où en est celui de ce rang. */
export const avance = (age: number, rang: number, { duree, ecart, apres = 0 }: Allure): number =>
  douce((age - apres - rang * ecart) / duree);
/** Ce que prend toute la suite, jusqu'à celui de ce rang. */
export const entier = (rang: number, { duree, ecart, apres = 0 }: Allure): number =>
  apres + Math.max(rang, 0) * ecart + duree;
/** Une note qu'on vient de poser : elle pousse, dépasse, et se pose. */
export const POUSSE = 0.22;
/** L'éclat d'une note que la lecture touche, de 1 à 0. */
export const eclat = (age: number): number => (age < 0 ? 0 : Math.max(0, 1 - age / 0.3));
/** Ce qui rejoint sa place : de « de » vers « a », vite puis doucement. Neuf fois « tau », et il y est. */
export const rejoint = (de: number, a: number, age: number, tau: number): number => a + (de - a) * Math.exp(-age / tau);
export const ARRIVE = 9;
/** Un panneau dessine son contour : ce qui en est tracé à cet âge. */
export const OUVRE = 0.06;
/** Le début de ce trait, jusqu'à cette part de sa longueur. */
export function jusquA(points: readonly Place[], part: number): Place[] {
  if (part >= 1) return [...points];
  const longs = points.map((p, i) => Math.hypot(p[0] - (points[i - 1] ?? p)[0], p[1] - (points[i - 1] ?? p)[1]));
  let loin = borne(part) * longs.reduce((s, d) => s + d, 0);
  const faits: Place[] = [];
  for (const [i, p] of points.entries()) {
    const d = longs[i] ?? 0;
    const a = points[i - 1];
    if (a !== undefined && loin < d)
      return [...faits, [a[0] + ((p[0] - a[0]) * loin) / d, a[1] + ((p[1] - a[1]) * loin) / d]];
    loin -= d;
    faits.push(p);
  }
  return faits;
}

// --- Les bras ---------------------------------------------------------------------------------------------------------

/** Un bras rangé : sa piste est coupée. */
export const RANGE = 0.42;
/** Au-delà, sa main est posée. */
export const TENDU = 0.97;
/** Entre le cou et les mains de la maquette : l'éventail suit l'écart qu'on lui donne. */
const PORTEE = 43 * PT;
const COTES = 26;
export interface Geste {
  readonly niveau: number;
  readonly long: number;
  readonly rang: number;
  readonly combien: number;
  readonly joue: boolean;
  /** La montre, en secondes ; null : immobile. */
  readonly n: number | null;
}
/** Ce que la main lève au-dessus de sa piste : elle y tombe à chaque note. */
export function leve({ niveau, long, joue, n }: Geste): number {
  if (n === null) return 0;
  return (joue ? 5 : 2) * PT * (1 - Math.min(1, niveau * 1.8)) * borne((long - RANGE) / (1 - RANGE));
}
/** Le fil d'un bras : du cou à la main, en éventail. Le premier part à droite, le dernier fait le grand tour. */
export function filDuBras(cou: Allant, main: Allant, g: Geste): Place[] {
  const { long, rang, combien, n } = g;
  const y = main.y - leve(g);
  const e = (main.x - cou.x) / PORTEE;
  const ondule = n === null ? 0 : Math.sin(n * 0.9 + rang * 1.3) * 3.5 * PT;
  const ecart = (11 - 40 * (combien > 1 ? rang / (combien - 1) : 0)) * PT * e;
  const P = [
    [cou.x + (rang < combien / 2 ? -1 : 1) * 2.6 * (14 / 11) * PT * e, cou.y],
    [cou.x + ecart + ondule, cou.y + (y - cou.y) * 0.5 + 4 * PT],
    [cou.x + ecart * 0.75 - 8 * PT * e - ondule * 0.4, y + PT],
    [main.x, y],
  ] as const;
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = P;
  const points: Place[] = [];
  for (let q = 0; q <= COTES; q++) {
    const u = (q / COTES) * borne(long);
    const v = 1 - u;
    const [i, j, k, l] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    const frise = long < 0.98 ? Math.sin(u * 9 + (n ?? 0) * 1.4) * (1 - long) * 5 * PT : 0;
    points.push([i * ax + j * bx + k * cx + l * dx, i * ay + j * by + k * cy + l * dy + frise]);
  }
  return points;
}
/** Son épaisseur : elle grossit avec le niveau. */
export const grosseur = (niveau: number, la: boolean): number => ((la ? 1.8 : 1.3) + borne(niveau) * 1.5) * PT;
/** Son gris, de 0 à 255 ; coupée, le plus sombre. */
export const clarte = (niveau: number, long: number): number =>
  Math.round(0x58 + (0xd6 - 0x58) * borne((0.18 + niveau * 0.8) * borne((long - RANGE) / (1 - RANGE))));
/** Sa main : son rayon, sa clarté. */
export const paume = (niveau: number): { readonly r: number; readonly o: number } => ({
  r: (1.8 + borne(niveau) * 2) * PT,
  o: 0.5 + 0.5 * Math.min(1, niveau * 1.5),
});

/** Une montre qui ne compte que les images qui passent : l'écran se fige, elle aussi, et rien ne saute quand il repart. */
export class Montre {
  private n = 0;
  private vue = -Infinity;
  /** « ici » : l'heure de cette image. */
  lire(ici: number): number {
    if (ici > this.vue) {
      this.n += Math.min(ici - this.vue, 0.1);
      this.vue = ici;
    }
    return this.n;
  }
}
