// Ce que les dessins du Pupitre lisent du morceau : le vrai, sous les noms de celui de démonstration sur lequel ils ont
// été dessinés (ecrans/musique.js). Un import est vivant : ce que « lire » et « avancer » changent ici change chez eux.
// Tant qu'ils n'ont rien dit, c'est la démonstration qu'ils lisent, et leurs fiches se font avec elle.
//
// Rien ici ne connaît le projet de l'app : « lire » reçoit des nombres et des mots (Lu), que « morceau.ts » tire du projet,
// et que l'iPad reçoit par le réseau (../../aquarium). Les deux dessinent donc la même chose.
//
// Le temps. Un dessin reçoit « t », en secondes à 140, et en tire son pas : pas(t). On lui donne le pas du morceau remis
// en ces secondes-là, quel que soit le tempo (secondes). Ce qu'il demande pour ce « t » est maintenant ; pour un « t »
// plus petit, un peu avant (dessinerA).
//
// Les notes. Une mesure de seize pas qui glisse avec la lecture : huit pas derrière elle, huit devant.
import * as DEMO from './ecrans/musique.js';

export interface NoteDessinee {
  /** Son pas dans la mesure, de 0 à 16. */
  readonly p: number;
  readonly n: number;
  /** Sa durée, en pas. */
  readonly l: number;
  /** Sa force, de 0 à 1. */
  readonly f: number;
}
/** La dernière note d'une piste : son âge en pas, et si elle est encore tenue. */
export interface Derniere {
  readonly age: number;
  readonly n: number;
  readonly f: number;
  readonly l: number;
  readonly tenue: boolean;
}
export interface PisteDessinee {
  readonly nom: string;
  readonly son: string;
  readonly kit?: boolean;
}
export interface SceneDessinee {
  readonly nom: string;
  readonly mesures: number;
  readonly energie: number;
  /** Par rang : 1, elle y joue. */
  readonly jouent: readonly number[];
}
export interface AccordDessine {
  readonly nom: string;
  readonly notes: readonly number[];
}

/** Une note ou un coup, à sa place dans le morceau, en pas. */
export interface Coup {
  readonly a: number;
  readonly n: number;
  readonly l: number;
  readonly f: number;
}
/** Une piste, de la mesure d'avant à celle d'après ; pour un kit, les coups de chaque fût. */
export interface Partie {
  readonly notes: readonly Coup[];
  readonly futs: readonly (readonly Coup[])[];
}
/** Tout ce qu'il faut du morceau pour le dessiner : des nombres et des mots, qui voyagent tels quels. */
export interface Lu {
  readonly tempo: number;
  /** La tranche de chaque rang : les rôles d'abord, puis les autres. */
  readonly rangs: readonly (number | null)[];
  /** La tranche de chaque place, dans l'ordre de l'app, et son nom. */
  readonly places: readonly number[];
  readonly noms: readonly string[];
  /** Par rang. */
  readonly pistes: readonly PisteDessinee[];
  readonly parties: readonly (Partie | null)[];
  readonly scenes: readonly SceneDessinee[];
  /** Les fûts de la batterie : s'entendent-ils ? */
  readonly futs: readonly boolean[];
}
/** Le motif de la piste choisie, tel que la tablette le montre (motifDe, morceau.ts). */
export interface MotifDessine {
  readonly nom: string;
  readonly kit: boolean;
  /** Sa longueur, en pas, et ce que dure un pas, en doubles croches. */
  readonly pas: number;
  readonly d: number;
  /** Le premier pas qu'on voit, et combien. */
  readonly de: number;
  readonly vus: number;
  /** Son étendue ; d'un kit : ses lignes, le nom des fûts qu'il frappe. */
  readonly bas: number;
  readonly haut: number;
  readonly lignes: readonly string[];
  /** Le pas, depuis « de » ; la hauteur, ou la ligne ; la durée, en pas ; la force, de 0 à 1. */
  readonly notes: readonly (readonly [k: number, n: number, l: number, f: number])[];
}
export interface Moment {
  /** Où en est la lecture, en doubles croches, avec la fraction. */
  readonly pas: number;
  readonly joue: boolean;
  /** Par tranche, de 0 à 1. */
  readonly niveaux: readonly number[];
}

export const { TEMPO, TONALITE, pas, secondes, nomDeNote, ACCORDS } = DEMO;
/** Les huit fûts ; « kit » : tous à la fois, quand on tourne une molette du kit entier. */
export const FUTS = Object.assign([...DEMO.FUTS], { kit: 'KIT' });
export type Fut = number | 'kit';
export let SCENES = DEMO.SCENES;
export let PISTES = DEMO.PISTES;
/** Seize pas par fût : une force de 1 à 9, ou un point. */
export let RYTHME = DEMO.RYTHME;
export let NOTES = DEMO.NOTES;
export let MOTIF: MotifDessine = DEMO.MOTIF;

/** Une mesure, en pas ; ce que la fenêtre de notes montre derrière la lecture, et devant. */
export const PAS = 16;
const DEMIE = PAS / 2;
export const BATTERIE_AU_RANG = 4;
/** Le nom de chaque rang chez les dessins. */
export const CLES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS', 'TRACK 6', 'TRACK 7', 'TRACK 8'] as const;
/** L'étendue où chaque rôle a été dessiné ; les pistes d'après prennent celle de la mélodie. */
const ETENDUES: readonly (readonly [number, number])[] = [
  [66, 73],
  [40, 49],
  [66, 78],
  [69, 78],
];
export const MELODIE = 3;
export const etendueDe = (rang: number): readonly [number, number] => ETENDUES[rang] ?? ETENDUES[MELODIE] ?? [60, 72];
/** Le rang de la piste qu'on touche, pour les dessins qui n'en montrent qu'une. */
export const CHOISIE = 8;
const LOIN = 99;

/** Une note jouée à la main : la lecture peut être arrêtée, son âge se compte à la montre. */
interface ALaMain {
  readonly n: number;
  readonly f: number;
  readonly instant: number;
  fin: number | null;
}

let rangs: readonly (number | null)[] = [];
let places: readonly number[] = [];
let parPlaces = false;
let choisie = 0;
let parNom = new Map<string, number>();
/** Par tranche. */
let parties = new Map<number, Partie>();
let parRang: readonly (Partie | null)[] = [];
let futsEntendus: readonly boolean[] = [];
let ici = 0;
let joue = false;
/** Le « t » du dessin en cours : ce qui vaut « maintenant » pour lui. */
let maintenant = 0;
let tempo = DEMO.TEMPO;
let niveaux: readonly number[] = [];
const mains = new Map<number, ALaMain>();
let montre = 0;
/** Les niveaux de tantôt, une entrée par image. */
const HISTOIRE = 720;
let histoire: { readonly a: number; readonly niveaux: readonly number[] }[] = [];
/** Le pas entier autour duquel la mesure est rangée ; null : à refaire. */
let range: number | null = null;

const FORT = 112;
export const forceDe = (velocite: number): number => Math.min(velocite / FORT, 1);

/** Une note muette, pour qu'un dessin trouve toujours une partie à lire. */
const muettes = (rang: number): NoteDessinee[] => {
  const [bas, haut] = etendueDe(rang);
  return [0, 4, 8, 12].map((p, i) => ({ p, n: i % 2 === 0 ? bas : haut, l: 1, f: 0 }));
};
/** Ce qui est à moins de huit pas de la lecture, rangé dans la mesure. */
function dansLaMesure(l: readonly Coup[], centre: number): NoteDessinee[] {
  return l
    .filter((c) => c.a >= centre - DEMIE && c.a < centre + DEMIE)
    .map((c) => ({ p: c.a % PAS, n: c.n, l: c.l, f: c.f }))
    .sort((x, y) => x.p - y.p);
}

/** Le morceau a changé, ou la mesure : ce qu'il y a à lire. */
export function lire(l: Lu): void {
  ({ tempo, rangs, places } = l);
  parNom = new Map(l.places.map((t, i) => [l.noms[i] ?? '', t] as const).reverse());
  parRang = l.parties;
  parties = new Map();
  for (const [rang, t] of l.rangs.entries()) {
    const partie = l.parties[rang];
    if (t !== null && partie !== undefined && partie !== null) parties.set(t, partie);
  }
  PISTES = l.pistes;
  SCENES = l.scenes;
  futsEntendus = l.futs;
  range = null;
}

/** Ce qu'on écrit a changé, ou la page a tourné. */
export function lireLeMotif(m: MotifDessine): void {
  MOTIF = m;
}
export const leMotif = (): MotifDessine => MOTIF;

/** Une image de plus : où l'on en est. « horloge » : la montre, en secondes. */
export function avancer(m: Moment, horloge: number): void {
  montre = horloge;
  ({ joue, niveaux } = m);
  const avant = ici;
  ici = Math.max(m.pas, 0);
  // Reparti d'ailleurs : ce qu'on gardait n'est plus « tantôt ».
  if (ici < avant - 1 || ici > avant + PAS) histoire = [];
  if (joue) {
    histoire.push({ a: ici, niveaux });
    if (histoire.length > HISTOIRE) histoire.splice(0, histoire.length - HISTOIRE);
  }
  const entier = Math.floor(ici);
  if (range === entier || rangs.length === 0) return;
  range = entier;
  const notes: Record<string, readonly NoteDessinee[]> = {};
  for (const [rang, partie] of parRang.entries()) {
    if (rang === BATTERIE_AU_RANG || PISTES[rang]?.kit === true) continue;
    const m = partie === null ? [] : dansLaMesure(partie.notes, entier);
    notes[CLES[rang] ?? ''] = m.length === 0 ? muettes(rang) : m;
  }
  NOTES = notes;
  const kit = parRang[BATTERIE_AU_RANG]?.futs ?? [];
  RYTHME = FUTS.map((_, f) => {
    const m = futsEntendus[f] === false ? [] : dansLaMesure(kit[f] ?? [], entier);
    return Array.from({ length: PAS }, (_x, s) => {
      const c = m.find((x) => Math.floor(x.p) === s);
      return c === undefined ? '.' : String(Math.max(1, Math.round(c.f * 9)));
    }).join('');
  });
}

/** Une note jouée à la main ; vélocité 0 : lâchée. « n » : sa hauteur, ou le fût d'un kit. */
export function jouerALaMain(tranche: number, n: number, velocite: number, instant: number): void {
  if (velocite > 0) mains.set(tranche, { n, f: forceDe(velocite), instant, fin: null });
  else {
    const m = mains.get(tranche);
    if (m?.n === n) m.fin = instant;
  }
}

/** Le dessin qui vient reçoit ce « t » : c'est maintenant. « piste » : la tranche qu'il montre, s'il n'en montre qu'une. */
export function dessinerA(t: number, piste: number): void {
  maintenant = t;
  choisie = piste;
}
/** Les pistes par rôle, ou à leurs places. */
export function ranger(auxPlaces: boolean): void {
  parPlaces = auxPlaces;
}
/** La mesure que joue cette piste, à ses hauteurs de dessin. */
export function mesureDe(tranche: number): readonly NoteDessinee[] {
  const rang = rangs.indexOf(tranche);
  return NOTES[CLES[rang] ?? ''] ?? muettes(MELODIE);
}

/** Le pas du morceau à ce « t ». */
const pasA = (t: number): number => ici - pas(maintenant - t);
/** L'âge d'une note jouée à la main, en pas ; loin : il n'y en a pas, ou elle est trop vieille. La montre est
 * celle de l'image : une note jouée depuis son début est d'après, et vaut zéro. */
const ageALaMain = (m: ALaMain | undefined): number =>
  m === undefined ? LOIN : Math.min((Math.max(montre - m.instant, 0) * tempo) / 15, LOIN);

/** Le dernier coup d'un fût de la batterie : son âge en pas, sa force. */
export function frappe(fut: Fut, t: number): { age: number; force: number } {
  if (fut === 'kit') return DEMO.FUTS.map((_, f) => frappe(f, t)).reduce((a, b) => (b.age < a.age ? b : a));
  const kit = rangs[BATTERIE_AU_RANG] ?? -1;
  const main = mains.get(kit);
  let r = { age: LOIN, force: 0 };
  if (main?.n === fut) r = { age: ageALaMain(main), force: main.f };
  if (!joue || futsEntendus[fut] === false) return r;
  const p = pasA(t);
  for (const c of parties.get(kit)?.futs[fut] ?? []) if (c.a <= p && p - c.a < r.age) r = { age: p - c.a, force: c.f };
  return r;
}
/** Le prochain : dans combien de pas, et sa force. */
export function prochaine(fut: Fut, t: number): { dans: number; force: number } {
  if (fut === 'kit') return DEMO.FUTS.map((_, f) => prochaine(f, t)).reduce((a, b) => (b.dans < a.dans ? b : a));
  let r = { dans: LOIN, force: 0 };
  if (!joue || futsEntendus[fut] === false) return r;
  const p = pasA(t);
  for (const c of parties.get(rangs[BATTERIE_AU_RANG] ?? -1)?.futs[fut] ?? [])
    if (c.a > p && c.a - p < r.dans) r = { dans: c.a - p, force: c.f };
  return r;
}

const trancheNommee = (nom: string): number | null => {
  const rang = CLES.findIndex((c) => c === nom);
  return parNom.get(nom) ?? (rang < 0 ? null : (rangs[rang] ?? null));
};

/** La dernière note d'une piste, par son nom, par celui de son rôle, ou par sa place : deux pistes peuvent se nommer pareil. */
export function note(piste: string | number, t: number): Derniere {
  const tranche = typeof piste === 'number' ? (places[piste] ?? null) : trancheNommee(piste);
  let r: Derniere = { age: LOIN, n: 60, f: 0, l: 0, tenue: false };
  if (tranche === null) return r;
  const main = mains.get(tranche);
  const age = ageALaMain(main);
  if (main !== undefined && age < LOIN) {
    const l = main.fin === null ? age + 1 : ((main.fin - main.instant) * tempo) / 15;
    r = { age, n: main.n, f: main.f, l, tenue: main.fin === null };
  }
  const partie = joue ? parties.get(tranche) : undefined;
  if (partie === undefined) return r;
  const p = pasA(t);
  const voir = (c: Coup): void => {
    if (c.a <= p && p - c.a < r.age) r = { age: p - c.a, n: c.n, f: c.f, l: c.l, tenue: p - c.a < c.l };
  };
  for (const c of partie.notes) voir(c);
  for (const f of partie.futs) for (const c of f) voir(c);
  return r;
}

/** Le niveau d'une piste, de 0 à 1 : maintenant, ou à un « t » d'avant. */
export function niveau(rang: number, t: number): number {
  const tranche = rang === CHOISIE ? choisie : parPlaces ? places[rang] : rangs[rang];
  if (tranche === undefined || tranche === null) return 0;
  const p = pasA(t);
  if (p > ici - 0.25) return niveaux[tranche] ?? 0;
  for (let i = histoire.length - 1; i >= 0; i--) {
    const h = histoire[i];
    if (h !== undefined && h.a <= p) return h.niveaux[tranche] ?? 0;
  }
  return 0;
}
