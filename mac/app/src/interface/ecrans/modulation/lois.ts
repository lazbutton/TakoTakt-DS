// Ce que l'écran Modulation calcule pour dessiner : les mêmes lois que le moteur
// (mac/moteur/src/voix/lfo, voix/modulation, noyau/grille.cpp), en TypeScript. Le son ne passe jamais par
// ici : ce ne sont que des courbes à montrer. Essayé dans essais/unitaires/modulation.test.ts.
import { GRILLE, reglageNomme, SOURCES, versNorme, deNorme, type Grille, type Reglage } from '../../../gen/registre';
import { lireCible, reglageVise, type Fil, type PointDessin } from '../../../modele';

const borne = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);
const fraction = (v: number): number => v - Math.floor(v);

// --- Les segments d'un dessin et d'un LFO ----------------------------------------------------------

/** ln 1000 : la raideur de l'exponentielle de la DS (voix/modulation/courbe.h). */
export const RAIDEUR = Math.log(1000);

/** Le chemin d'un segment, de 0 à 1 : raideur > 0, il part vite ; < 0, lentement ; 0, droit. */
export function chemin(u: number, raideur: number): number {
  return Math.abs(raideur) < 1e-5 ? u : Math.expm1(-raideur * u) / Math.expm1(-raideur);
}

/** La courbure d'un segment qui monte ou descend de dy : au-dessus de 0, il passe au-dessus de la droite. */
const raideurDe = (courbure: number, dy: number): number => RAIDEUR * courbure * (dy < 0 ? -1 : 1);

/** La valeur d'un dessin (0 à 1) à cette place du cycle. Avant le premier point et après le dernier, il tient
 * leur valeur ; deux points à la même place : un saut. Sans point, le milieu (le LFO ne bouge pas). */
export function interpoler(points: readonly PointDessin[], p: number): number {
  let s = -1;
  while (s + 1 < points.length && (points[s + 1]?.[0] ?? 0) <= p) s++;
  const a = points[s];
  if (a === undefined) return points[0]?.[1] ?? 0.5;
  const b = points[s + 1];
  if (b === undefined) return a[1];
  const dy = b[1] - a[1];
  return a[1] + dy * chemin((p - a[0]) / (b[0] - a[0]), raideurDe(a[2], dy));
}

/** Les formes du LFO, dans l'ordre du registre (lfo.forme). */
export const FORME = { tri: 0, carre: 1, scie: 2, hasard: 3, sinus: 4, descente: 5, escalier: 6, dessin: 7 } as const;

/** L'ordre des boutons de forme, celui de la maquette ; une forme de plus au registre se range après. */
export const ORDRE_DES_FORMES: readonly number[] = [
  FORME.sinus,
  FORME.tri,
  FORME.scie,
  FORME.descente,
  FORME.carre,
  FORME.escalier,
  FORME.hasard,
  FORME.dessin,
];

export function ordreDesFormes(nombre: number): number[] {
  return [
    ...ORDRE_DES_FORMES.filter((f) => f < nombre),
    ...Array.from({ length: Math.max(0, nombre - 8) }, (_, i) => 8 + i),
  ];
}

/** La valeur du Hasard au cycle « tour » : le moteur sème les siennes, l'écran n'en montre qu'un exemple. */
export const exempleDeHasard = (tour: number): number => 2 * fraction(Math.sin((tour + 1) * 12.9898) * 43758.5453) - 1;

/** La valeur d'un LFO (−1 à 1) à la place « p » de son cycle, de 0 à 1 ; « tour » : le rang du cycle. */
export function formeLfo(forme: number, p: number, points: readonly PointDessin[], tour = 0): number {
  switch (forme) {
    case FORME.tri:
      return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
    case FORME.carre:
      return p < 0.5 ? 1 : -1;
    case FORME.scie:
      return 2 * p - 1;
    case FORME.hasard:
      return exempleDeHasard(tour);
    case FORME.descente:
      return 1 - 2 * p;
    case FORME.escalier:
      return Math.floor(p * 8) * (2 / 7) - 1;
    case FORME.dessin:
      return points.length === 0 ? 0 : 2 * interpoler(points, p) - 1;
    default:
      return Math.sin(2 * Math.PI * p);
  }
}

// --- Le temps d'un LFO -----------------------------------------------------------------------------

/** Un cycle de chaque division (lfo.division), en noires (voix/lfo/lfo.cpp). */
export const CYCLES: readonly number[] = [
  32,
  16,
  8,
  4,
  2,
  1,
  0.5,
  0.25,
  0.125,
  4 / 3,
  2 / 3,
  1 / 3,
  1 / 6,
  1.5,
  0.75,
  0.375,
  64,
  1.25,
  1.75,
];

export interface TempsLfo {
  synchro: boolean;
  /** Le rang de la division. */
  division: number;
  vitesse: number;
  /** « Fast » : la vitesse compte seize fois. Sans effet, calé. */
  rapide: boolean;
  /** 0 : libre ; 1 : à la note ; 2 : à la mesure ; 3 : à la note, une seule fois. */
  depart: number;
  /** En degrés. */
  phase: number;
  tempo: number;
}

const cycleDe = (t: TempsLfo): number => CYCLES[borne(Math.round(t.division), 0, CYCLES.length - 1)] ?? 4;

/** Ce que « Fast » multiplie (voix/lfo/lfo.cpp). */
export const RAPIDE = 16;
/** Ses tours par seconde, libre. */
export const hertzLibres = (t: Pick<TempsLfo, 'vitesse' | 'rapide'>): number => t.vitesse * (t.rapide ? RAPIDE : 1);

/** Les trois places de SYNC : libre, calé sur le tempo, ou libre et seize fois plus vite. */
export const ALLURES = ['libre', 'calee', 'rapide'] as const;
export type Allure = (typeof ALLURES)[number];
export const allureDe = (t: Pick<TempsLfo, 'synchro' | 'rapide'>): Allure =>
  t.synchro ? 'calee' : t.rapide ? 'rapide' : 'libre';

export function periodeMs(t: TempsLfo): number {
  return t.synchro ? (cycleDe(t) * 60_000) / t.tempo : 1000 / hertzLibres(t);
}

/** Où en est le LFO dans son cycle pendant la lecture (0 à 1) ; null : on ne le sait pas (libre en Hz, ou parti
 * d'une note). « pas » : la double croche du morceau, avec sa fraction. */
export function placeLecture(t: TempsLfo, pas: number): number | null {
  const noires = pas / 4;
  let tours: number;
  if (t.depart === 1 || t.depart === 3) return null;
  if (t.synchro) {
    const cycle = cycleDe(t);
    tours = (t.depart === 2 && cycle <= 4 ? noires - 4 * Math.floor(noires / 4 + 1e-12) : noires) / cycle;
  } else {
    if (t.depart !== 2) return null;
    const mesure = noires - 4 * Math.floor(noires / 4 + 1e-12);
    tours = (mesure * 60_000) / t.tempo / periodeMs(t);
  }
  return fraction(tours + t.phase / 360);
}

/** Ce que disent les quatre repères sous l'écran : des temps du morceau (« 3.1 ») quand un cycle fait des mesures
 * entières, des durées sinon. « mesure » : celle qui joue, à partir de 0. */
export function reperes(t: TempsLfo, mesure: number): ({ temps: string } | { ms: number })[] {
  const mesures = t.synchro ? cycleDe(t) / 4 : 0;
  if (Number.isInteger(mesures) && mesures >= 1) {
    const debut = Math.floor(mesure / mesures) * mesures;
    return [0, 1, 2, 3].map((i) => {
      const t4 = i * mesures;
      return { temps: `${debut + Math.floor(t4 / 4) + 1}.${(t4 % 4) + 1}` };
    });
  }
  const periode = periodeMs(t);
  return [0, 1, 2, 3].map((i) => ({ ms: (i * periode) / 4 }));
}

// --- Ce qu'un fil fait de sa source ----------------------------------------------------------------

/** Les sources à deux signes (noyau/grille.h) : les LFO, la note, le hasard. */
export const deuxSignes = (source: string): boolean => /^lfo|^note$|^hasard$/.test(source);

/** La courbe d'un fil (Lin., Expo, Log), la même des deux côtés de zéro. */
export function courberFil(courbe: number, x: number): number {
  if (courbe === 1) return x * x * x;
  if (courbe === 2) {
    const y = 1 - Math.abs(x);
    return Math.sign(x) * (1 - y * y * y);
  }
  return x;
}

export interface ReglagesFil {
  quantite: number;
  courbe: number;
  /** 0 : Haut ; 1 : Autour. */
  sens: number;
  decalage: number;
}

/** La part de la course (−1 à 1, plus le décalage) qu'un fil ajoute pour cette valeur de sa source, avant son
 * « via » et ses bornes (voix/modulation/fil.h). */
export function doser(f: ReglagesFil, source: string, valeur: number): number {
  const deux = deuxSignes(source);
  let s = valeur;
  if (f.sens === 0 && deux) s = 0.5 * (valeur + 1);
  else if (f.sens === 1 && !deux) s = 2 * valeur - 1;
  return (f.quantite / 100) * (courberFil(f.courbe, s) + f.decalage / 100);
}

// --- La course d'un réglage mené (noyau/grille.cpp) ------------------------------------------------

type Loi = 'hauteur' | 'lin' | 'octaves' | 'jauge';
const loi = (r: Reglage): Loi =>
  r.etendueMod !== null && r.etendueMod > 0
    ? 'hauteur'
    : r.courbe === 'lin'
      ? 'lin'
      : r.courbe === 'exp' && r.min > 0 && r.plancher <= 0
        ? 'octaves'
        : 'jauge';

/** La place d'une valeur sur la course qu'un fil peut balayer (0 à 1). Une hauteur sort de sa cellule. */
export function placeSurLaCourse(r: Reglage, v: number): number {
  switch (loi(r)) {
    case 'hauteur': {
      const e = r.etendueMod ?? 0;
      return (v - (r.min - e)) / (r.max - r.min + 2 * e);
    }
    case 'lin':
      return (v - r.min) / (r.max - r.min);
    case 'octaves':
      return Math.log(v / r.min) / Math.log(r.max / r.min);
    case 'jauge':
      return versNorme(r, v);
  }
}

export function valeurSurLaCourse(r: Reglage, place: number): number {
  const p = borne(place, 0, 1);
  switch (loi(r)) {
    case 'hauteur': {
      const e = r.etendueMod ?? 0;
      return r.min - e + p * (r.max - r.min + 2 * e);
    }
    case 'lin':
      return r.min + p * (r.max - r.min);
    case 'octaves':
      return r.min * (r.max / r.min) ** p;
    case 'jauge':
      return deNorme(r, p);
  }
}

/** Ce que valent 100 % d'un fil, en part de la course. */
export function courseDunFil(r: Reglage): number {
  return loi(r) === 'hauteur' ? (r.etendueMod ?? 0) / (r.max - r.min + 2 * (r.etendueMod ?? 0)) : 1;
}

export interface Apport {
  /** Ce que doser rend, déjà multiplié par le « via ». */
  dose: number;
  /** Les bornes du fil, en % de la course. */
  minimum: number;
  maximum: number;
}

/** La valeur d'un réglage, partie de « base » et menée par ses fils : chacun ne le pousse pas au-delà de ses bornes. */
export function mener(r: Reglage, base: number, apports: readonly Apport[]): number {
  const p0 = placeSurLaCourse(r, base);
  const course = courseDunFil(r);
  let p = p0;
  for (const a of apports) {
    const bas = Math.min(a.minimum, a.maximum) / 100 - p0;
    const haut = Math.max(a.minimum, a.maximum) / 100 - p0;
    p += borne(a.dose * course, Math.min(0, bas), Math.max(0, haut));
  }
  return valeurSurLaCourse(r, p);
}

/** Une borne d'un fil (% de la course) dans l'unité du réglage visé, et le contraire. */
export const valeurDeBorne = (r: Reglage, pourCent: number): number => valeurSurLaCourse(r, pourCent / 100);
export const borneDeValeur = (r: Reglage, v: number): number => borne(100 * placeSurLaCourse(r, v), 0, 100);

/** La quantité d'un fil qu'on pose d'un clic : assez pour s'entendre, sans tout emporter. Une hauteur va à
 * plusieurs octaves à 100 % : un centième suffit (48 cents). */
export const quantiteDePose = (r: Reglage): number => (loi(r) === 'hauteur' ? 1 : 25);

// --- Le suiveur ------------------------------------------------------------------------------------

export interface Frappe {
  ms: number;
  /** De 0 à 1. */
  niveau: number;
}
export interface Suiveur {
  attaque: number;
  tient: number;
  relache: number;
  seuil: number;
}

/** Ce que le suiveur tire des frappes à l'instant t (ms) : il vaut 1 dès que le son atteint le seuil, monte tout
 * droit en « attaque », tient, et redescend à un centième en « relâche ». */
export function suivre(frappes: readonly Frappe[], s: Suiveur, t: number): number {
  const seuil = 10 ** (s.seuil / 20);
  let v = 0;
  for (const f of frappes) {
    const dt = t - f.ms;
    if (dt < 0) continue;
    const enveloppe =
      dt < s.attaque
        ? dt / s.attaque
        : dt < s.attaque + s.tient
          ? 1
          : 0.01 ** ((dt - s.attaque - s.tient) / Math.max(s.relache, 1e-3));
    v = Math.max(v, Math.min(1, f.niveau / seuil) * enveloppe);
  }
  return v;
}

/** Ce que dure un pas de chaque division du motif (motif.division), en doubles croches : comme etat/vues.ts. */
export const DIVISIONS: readonly number[] = [4, 2, 4 / 3, 1, 0.5];

/** Les frappes d'un motif autour d'une mesure : « niveaux » par pas (0 : il ne joue pas), qui tournent en boucle.
 * Les temps sont comptés depuis le début de la mesure, et la mesure d'avant donne ce qui sonne encore. */
export function frappesDeLaMesure(
  niveaux: readonly number[],
  division: number,
  mesure: number,
  msParDouble: number,
): Frappe[] {
  const debut = mesure * 16;
  const d = DIVISIONS[division] ?? 1;
  const frappes: Frappe[] = [];
  if (niveaux.length === 0) return frappes;
  for (let k = Math.max(Math.ceil((debut - 16) / d), 0); k * d < debut + 16 - 1e-9; k++) {
    const niveau = niveaux[k % niveaux.length] ?? 0;
    if (niveau > 0) frappes.push({ ms: (k * d - debut) * msParDouble, niveau });
  }
  return frappes;
}

// --- La grille -------------------------------------------------------------------------------------

export type Colonne = Grille['colonnes'][number];

/** Les colonnes de la grille qu'un fil de cette piste peut viser. */
export function colonnesDe(tranche: number): readonly Colonne[] {
  return GRILLE.colonnes.filter((c) => reglageVise(c.id, tranche, 'fil') !== null);
}

export const MACROS_SOURCES: readonly string[] = SOURCES.filter((s) => s.id.startsWith('macro')).map((s) => s.id);

export const nomDeSource = (id: string): string => SOURCES.find((s) => s.id === id)?.nom ?? id;

/** Le numéro d'un LFO (« lfo2 » : 2) ; null : ce n'en est pas un. */
export const lfoDe = (source: string): number | null => (/^lfo[1-4]$/.test(source) ? Number(source.slice(3)) : null);

/** Les lignes de la grille : celles du registre, et les sources qu'un fil (ou le LFO montré) emploie sans ligne. */
export function lignesDe(fils: readonly (Fil | null)[], lfoMontre: string): string[] {
  const lignes = [...GRILLE.lignes];
  const employees = new Set(fils.flatMap((f) => (f === null ? [] : [f.source])));
  employees.add(lfoMontre);
  for (const s of SOURCES) {
    if (s.id.startsWith('macro') || lignes.includes(s.id) || !employees.has(s.id)) continue;
    // Un LFO de plus se range après les autres ; les autres sources à la fin.
    const apres = lfoDe(s.id) === null ? -1 : lignes.findLastIndex((l) => lfoDe(l) !== null);
    if (apres < 0) lignes.push(s.id);
    else lignes.splice(apres + 1, 0, s.id);
  }
  return lignes;
}

/** La place (le rang) du fil qui mène cette source à ce réglage ; null : aucun. S'il y en a plusieurs, le premier. */
export function placeDuFil(fils: readonly (Fil | null)[], source: string, cible: string): number | null {
  const i = fils.findIndex((f) => f !== null && f.source === source && f.cible === cible);
  return i < 0 ? null : i;
}

export interface FilPlace {
  rang: number;
  fil: Fil;
}
const poses = (fils: readonly (Fil | null)[]): FilPlace[] =>
  fils.flatMap((fil, rang) => (fil === null ? [] : [{ rang, fil }]));

/** Les fils d'une source, dans l'ordre des colonnes de la grille, puis de leur place. */
export function filsDe(fils: readonly (Fil | null)[], source: string, colonnes: readonly Colonne[]): FilPlace[] {
  const ordre = (c: string): number => {
    const i = colonnes.findIndex((x) => x.id === c);
    return i < 0 ? colonnes.length : i;
  };
  return poses(fils)
    .filter((f) => f.fil.source === source)
    .sort((a, b) => ordre(a.fil.cible) - ordre(b.fil.cible) || a.rang - b.rang);
}

/** Les fils qui visent un réglage que la grille ne montre pas. */
export function filsAilleurs(fils: readonly (Fil | null)[], colonnes: readonly Colonne[]): FilPlace[] {
  return poses(fils).filter((f) => !colonnes.some((c) => c.id === f.fil.cible));
}

/** Le premier fil de la piste, dans l'ordre de la grille ; null : aucun. */
export function premierFil(fils: readonly (Fil | null)[], colonnes: readonly Colonne[]): Fil | null {
  for (const s of [...GRILLE.lignes, ...SOURCES.map((x) => x.id)]) {
    const [f] = filsDe(fils, s, colonnes);
    if (f !== undefined) return f.fil;
  }
  return null;
}

/** Le nom d'un but : la colonne de la grille, avec son groupe quand un autre groupe a le même nom avant elle ; hors
 * de la grille, le nom du réglage (avec sa place, s'il en a une). */
export function nomDuBut(cible: string): { nom: string; groupe: string } {
  const i = GRILLE.colonnes.findIndex((c) => c.id === cible);
  const c = GRILLE.colonnes[i];
  if (c !== undefined) {
    const premier = GRILLE.colonnes.findIndex((x) => x.nom === c.nom);
    return { nom: c.nom, groupe: premier === i ? '' : c.groupe };
  }
  const { id, rang } = lireCible(cible);
  return { nom: reglageNomme(id)?.nomLong ?? id, groupe: rang === 0 ? '' : String(rang + 1) };
}

// --- Le dessin d'un LFO ----------------------------------------------------------------------------

/** À la grille la plus proche (n divisions du cycle ; 0 : libre). */
export const aimanter = (x: number, n: number): number => borne(n > 0 ? Math.round(x * n) / n : x, 0, 1);

/** Pose un point ; rend le dessin et sa place. */
export function ajouterPoint(
  points: readonly PointDessin[],
  x: number,
  y: number,
): { points: PointDessin[]; rang: number } {
  const suivant = points.findIndex((p) => p[0] > x);
  const rang = suivant < 0 ? points.length : suivant;
  // La courbure du segment coupé en deux reste au premier.
  const courbure = points[rang - 1]?.[2] ?? 0;
  return { points: points.toSpliced(rang, 0, [borne(x, 0, 1), borne(y, 0, 1), courbure]), rang };
}

/** Déplace un point sans passer par-dessus ses voisins : deux points à la même place font un saut. */
export function deplacerPoint(points: readonly PointDessin[], rang: number, x: number, y: number): PointDessin[] {
  const p = points[rang];
  if (p === undefined) return [...points];
  const [min, max] = [points[rang - 1]?.[0] ?? 0, points[rang + 1]?.[0] ?? 1];
  return points.with(rang, [borne(x, min, max), borne(y, 0, 1), p[2]]);
}

export const retirerPoint = (points: readonly PointDessin[], rang: number): PointDessin[] => points.toSpliced(rang, 1);

export function courberSegment(points: readonly PointDessin[], rang: number, courbure: number): PointDessin[] {
  const p = points[rang];
  return p === undefined ? [...points] : points.with(rang, [p[0], p[1], borne(courbure, -1, 1)]);
}

/** Peint à main levée : la case de la grille sous le doigt tient une droite à sa hauteur y. */
export function peindre(points: readonly PointDessin[], x: number, y: number, n: number): PointDessin[] {
  const cases = n > 0 ? n : 64;
  const i = Math.min(Math.floor(borne(x, 0, 1) * cases), cases - 1);
  const [de, a] = [i / cases, (i + 1) / cases];
  const h = borne(y, 0, 1);
  // Ce qui était dans la case s'en va ; la valeur d'avant et d'après garde sa place, par un saut.
  const avant = points.filter((p) => p[0] < de);
  const apres = points.filter((p) => p[0] > a);
  const gauche: PointDessin[] = avant.length > 0 && de > 0 ? [[de, interpoler(points, Math.max(de - 1e-9, 0)), 0]] : [];
  const droite: PointDessin[] = apres.length > 0 && a < 1 ? [[a, interpoler(points, a), 0]] : [];
  return [...avant, ...gauche, [de, h, 0], [a, h, 0], ...droite, ...apres];
}

/** Le dessin qui ressemble à une forme : de quoi commencer à dessiner sans partir d'une feuille blanche. */
export function semer(forme: number): PointDessin[] {
  const p = (x: number, v: number): PointDessin => [x, borne((v + 1) / 2, 0, 1), 0];
  switch (forme) {
    case FORME.carre:
      return [p(0, 1), p(0.5, 1), p(0.5, -1), p(1, -1)];
    case FORME.scie:
      return [p(0, -1), p(1, 1)];
    case FORME.descente:
      return [p(0, 1), p(1, -1)];
    case FORME.tri:
      return [p(0, 0), p(0.25, 1), p(0.75, -1), p(1, 0)];
    case FORME.escalier:
    case FORME.hasard:
      return Array.from({ length: 8 }, (_, i) => {
        const v = formeLfo(forme, (i + 0.5) / 8, [], i);
        return [p(i / 8, v), p((i + 1) / 8, v)];
      }).flat();
    default:
      return Array.from({ length: 9 }, (_, i) => p(i / 8, Math.sin((2 * Math.PI * i) / 8)));
  }
}
