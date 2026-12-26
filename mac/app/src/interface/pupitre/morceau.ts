// Ce que les dessins du Pupitre lisent du morceau : le vrai, sous les noms de celui de démonstration sur lequel ils ont
// été dessinés (ecrans/musique.js). Un import est vivant : ce que « suivre » change ici change chez eux. Tant qu'il n'a
// rien dit, c'est la démonstration qu'ils lisent, et leurs fiches se font avec elle.
//
// Le temps. Un dessin reçoit « t », en secondes à 140, et en tire son pas : pas(t). On lui donne le pas du morceau remis
// en ces secondes-là, quel que soit le tempo (secondes). Ce qu'il demande pour ce « t » est maintenant ; pour un « t »
// plus petit, un peu avant (dessinerA).
//
// Les rangs. Ils rangent les pistes par rôle : les accords, la basse, l'arpège, la mélodie, la batterie, puis les autres
// (rangsDe). Ceux qui montrent la liste des pistes les veulent à leurs places (ranger).
//
// Les notes. Une mesure de seize pas qui glisse avec la lecture : huit pas derrière elle, huit devant. Chaque rôle a
// l'étendue où il a été dessiné ; la mélodie garde ses montées et ses descentes, pas son octave. Un dessin qui écrit le
// nom d'une note reçoit la vraie par son état (pages.ts).
import { NOMBRES, reglage, type IdReglage } from '../../gen/registre';
import {
  auMorceau,
  estUnKit,
  lesPistes,
  nomDeLaPiste,
  reglageDeScene,
  sorteDe,
  valeurDe,
  valeurParmi,
  type Piste,
  type Projet,
} from '../../modele';
import { estActif, MESURE, Partition } from '../ecrans/pas/partition';
import { nomDuSon } from '../etat/vues';
import { court } from './ecrans/lettres.js';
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

export const { TEMPO, TONALITE, pas, secondes, nomDeNote } = DEMO;
/** Les huit fûts ; « kit » : tous à la fois, quand on tourne une molette du kit entier. */
export const FUTS = Object.assign([...DEMO.FUTS], { kit: 'KIT' });
export type Fut = number | 'kit';
export let SCENES = DEMO.SCENES;
export let PISTES = DEMO.PISTES;
/** Seize pas par fût : une force de 1 à 9, ou un point. */
export let RYTHME = DEMO.RYTHME;
export let NOTES = DEMO.NOTES;
export const { ACCORDS } = DEMO;

/** Le morceau à un instant, comme le sait l'app. */
export interface Instant {
  readonly projet: Projet;
  /** Où en est la lecture, en doubles croches, avec la fraction. */
  readonly pas: number;
  readonly joue: boolean;
  /** Par tranche : s'entend-elle ? */
  readonly entendues: readonly boolean[];
  /** Les fûts de la batterie : s'entendent-ils ? */
  readonly futs: readonly boolean[];
  /** Par tranche, de 0 à 1. */
  readonly niveaux: readonly number[];
  readonly scene: number;
}

/** Une mesure, en pas ; ce que la fenêtre de notes montre derrière la lecture, et devant. */
const PAS = 16;
const DEMIE = PAS / 2;
/** Un pas, en impulsions de la Partition. */
const DOUBLE = MESURE / PAS;
const BATTERIE_AU_RANG = 4;
/** Le nom de chaque rang chez les dessins. */
const CLES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS', 'TRACK 6', 'TRACK 7', 'TRACK 8'] as const;
const ROLES = ['accords', 'basse', 'arpege', 'melodie', 'batterie'] as const;
/** L'étendue où chaque rôle a été dessiné ; les pistes d'après prennent celle de la mélodie. */
const ETENDUES: readonly (readonly [number, number])[] = [
  [66, 73],
  [40, 49],
  [66, 78],
  [69, 78],
];
const MELODIE = 3;
/** Le rang de la piste qu'on touche, pour les dessins qui n'en montrent qu'une. */
export const CHOISIE = 8;
const LOIN = 99;

/** Une note ou un coup, à sa place dans le morceau, en pas. */
interface Coup {
  readonly a: number;
  readonly n: number;
  readonly l: number;
  readonly f: number;
}
interface Partie {
  /** Ce dont elle dépend : le même, elle est encore bonne. */
  readonly de: readonly unknown[];
  /** Les notes, de la mesure d'avant à celle d'après. */
  readonly notes: readonly Coup[];
  /** Pour un kit, les coups de chaque fût. */
  readonly futs: readonly (readonly Coup[])[];
}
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
const parties = new Map<number, Partie>();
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
let vus: readonly unknown[] = [];

const memes = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * La tranche de chaque rang : les cinq rôles d'abord, puis les autres pistes dans l'ordre de leurs places. Un rôle sans
 * piste prend un des instruments qui restent (un second chant tient la place de l'arpège) ; null : il n'y en a plus.
 */
export function rangsDe(p: Projet): readonly (number | null)[] {
  const libres = lesPistes(p).map((x) => x.tranche);
  const prendre = (bon: (t: number) => boolean): number | null => {
    const i = libres.findIndex(bon);
    return i < 0 ? null : (libres.splice(i, 1)[0] ?? null);
  };
  const l = ROLES.map((r) => prendre((t) => sorteDe(p, t) === r));
  for (const [i, t] of l.entries())
    if (t === null && i !== BATTERIE_AU_RANG) l[i] = prendre((x) => sorteDe(p, x) !== 'batterie');
  return [...l, ...libres];
}

/** Les noms des scènes, chacun le sien : les dessins les retrouvent par lui. */
export function nomsDesScenes(p: Projet): string[] {
  const vusDeja = new Set<string>();
  return Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, i) => {
    const lu = court(p.morceau.scenes[i]?.nom ?? '') || `SCENE ${i + 1}`;
    const nom = vusDeja.has(lu) ? `${lu} ${i + 1}` : lu;
    vusDeja.add(nom);
    return nom;
  });
}

/** Ramène une hauteur dans l'étendue de son rôle : d'un bloc si elle y tient, sinon en la resserrant. */
export function dansLEtendue(n: number, [bas, haut]: readonly [number, number], min: number, max: number): number {
  const large = max - min;
  const x = large <= haut - bas ? n + (bas + haut - min - max) / 2 : bas + ((n - min) / large) * (haut - bas);
  return Math.min(Math.max(Math.round(x), bas), haut);
}

const FORT = 112;
const force = (velocite: number): number => Math.min(velocite / FORT, 1);

function partieDUnKit(p: Projet, piste: Piste, tranche: number, mesure: number): readonly (readonly Coup[])[] {
  const part = new Partition(p.morceau, piste, tranche);
  const [de, a] = [Math.max(mesure - 1, 0) * MESURE, (mesure + 2) * MESURE];
  const lire = (r: Piste['reglages'], id: IdReglage): number => valeurParmi(r, reglage(id));
  return piste.futs.map((f, rang) => {
    const l: Coup[] = [];
    if (lire(f.reglages, 'fut_jeu.muet') !== 0) return l;
    for (let k = Math.ceil(de / part.d); k * part.d < a; k++) {
      const r = f.frappes[part.rangDuFut(k, rang)]?.reglages;
      if (r === undefined || lire(r, 'frappe.actif') === 0) continue;
      l.push({ a: (k * part.d) / DOUBLE, n: rang, l: 1, f: force(lire(r, 'frappe.velocite')) });
    }
    return l;
  });
}

function partieDUnInstrument(p: Projet, piste: Piste, tranche: number, rang: number, mesure: number): readonly Coup[] {
  if (!piste.pas.some(estActif)) return [];
  const part = new Partition(p.morceau, piste, tranche);
  const seule = (x: { notes: readonly number[]; uneSeule: boolean; k: number }): number =>
    x.uneSeule ? (x.notes[(x.k * 7) % x.notes.length] ?? 60) : Math.max(...x.notes);
  // Son étendue à elle se lit sur la boucle entière, pour qu'elle ne bouge pas d'une mesure à l'autre.
  const tout = part.joues(0, 4 * MESURE).map(seule);
  const [min, max] = [Math.min(...tout), Math.max(...tout)];
  const etendue = ETENDUES[rang] ?? ETENDUES[MELODIE] ?? [60, 72];
  return part.joues(Math.max(mesure - 1, 0) * MESURE, (mesure + 2) * MESURE).map((x) => ({
    a: (x.k * part.d) / DOUBLE,
    n: tout.length === 0 ? 60 : dansLEtendue(seule(x), etendue, min, max),
    l: (x.duree * part.d) / DOUBLE,
    f: force(x.velocite),
  }));
}

function partieDe(p: Projet, tranche: number, rang: number, mesure: number): Partie | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const { accords, reglages } = p.morceau;
  const de = [piste.pas, piste.futs, piste.motif, piste.reglages, accords, reglages, rang, mesure];
  const avant = parties.get(tranche);
  if (avant !== undefined && memes(avant.de, de)) return avant;
  const kit = estUnKit(tranche, piste);
  const partie = {
    de,
    notes: kit ? [] : partieDUnInstrument(p, piste, tranche, rang, mesure),
    futs: kit ? partieDUnKit(p, piste, tranche, mesure) : [],
  };
  parties.set(tranche, partie);
  return partie;
}

/** Une note muette, pour qu'un dessin trouve toujours une partie à lire. */
const muettes = (rang: number): NoteDessinee[] => {
  const [bas, haut] = ETENDUES[rang] ?? ETENDUES[MELODIE] ?? [60, 72];
  return [0, 4, 8, 12].map((p, i) => ({ p, n: i % 2 === 0 ? bas : haut, l: 1, f: 0 }));
};

/** Ce qui est à moins de huit pas de la lecture, rangé dans la mesure. */
function dansLaMesure(l: readonly Coup[], centre: number): NoteDessinee[] {
  return l
    .filter((c) => c.a >= centre - DEMIE && c.a < centre + DEMIE)
    .map((c) => ({ p: c.a % PAS, n: c.n, l: c.l, f: c.f }))
    .sort((x, y) => x.p - y.p);
}

function relire(i: Instant, pasEntier: number): void {
  const { projet: p } = i;
  const mesure = Math.floor(pasEntier / PAS);
  rangs = rangsDe(p);
  places = p.places;
  parNom = new Map(
    lesPistes(p)
      .map((x) => [court(nomDeLaPiste(p, x.tranche)), x.tranche] as const)
      .reverse(),
  );
  const entend = (t: number | null): boolean => i.joue && t !== null && (i.entendues[t] ?? false);
  const l = rangs.map((t, rang) => (t === null ? null : partieDe(p, t, rang, mesure)));
  PISTES = rangs.map((t, rang) => ({
    nom: CLES[rang] ?? `TRACK ${rang + 1}`,
    son: t === null ? '' : court(nomDuSon(p, t)),
    kit: rang === BATTERIE_AU_RANG || (t !== null && estUnKit(t, p.pistes[t])),
  }));
  const notes: Record<string, readonly NoteDessinee[]> = {};
  for (const [rang, partie] of l.entries()) {
    if (rang === BATTERIE_AU_RANG || PISTES[rang]?.kit === true) continue;
    const m = partie === null ? [] : dansLaMesure(partie.notes, pasEntier);
    notes[CLES[rang] ?? ''] = m.length === 0 ? muettes(rang) : m;
  }
  NOTES = notes;
  const kit = l[BATTERIE_AU_RANG]?.futs ?? [];
  RYTHME = FUTS.map((_, f) => {
    const m = i.futs[f] === false ? [] : dansLaMesure(kit[f] ?? [], pasEntier);
    return Array.from({ length: PAS }, (_x, s) => {
      const c = m.find((x) => Math.floor(x.p) === s);
      return c === undefined ? '.' : String(Math.max(1, Math.round(c.f * 9)));
    }).join('');
  });
  const noms = nomsDesScenes(p);
  SCENES = noms.map((nom, s) => ({
    nom,
    mesures: valeurDe(p, auMorceau('scene.cycle', s)),
    energie: valeurDe(p, auMorceau('scene.energie', s)),
    // Celle qui joue dit ce qu'on entend vraiment, coupures comprises.
    jouent: rangs.map((t) => {
      if (s === i.scene || t === null) return entend(t) ? 1 : 0;
      const id = reglageDeScene(t);
      return id === null ? 1 : valeurDe(p, auMorceau(id, s));
    }),
  }));
  futsEntendus = i.futs;
}
let futsEntendus: readonly boolean[] = [];

/** Le morceau, à chaque image. « horloge » : la montre, en secondes. */
export function suivre(i: Instant, horloge: number): void {
  montre = horloge;
  joue = i.joue;
  niveaux = i.niveaux;
  tempo = valeurDe(i.projet, auMorceau('morceau.tempo'));
  const avant = ici;
  ici = Math.max(i.pas, 0);
  // Reparti d'ailleurs : ce qu'on gardait n'est plus « tantôt ».
  if (ici < avant - 1 || ici > avant + PAS) histoire = [];
  if (joue) {
    histoire.push({ a: ici, niveaux });
    if (histoire.length > HISTOIRE) histoire.splice(0, histoire.length - HISTOIRE);
  }
  const cle = [i.projet, Math.floor(ici), i.joue, i.scene, ...i.entendues, ...i.futs];
  if (memes(vus, cle)) return;
  vus = cle;
  relire(i, Math.floor(ici));
}

/** Une note jouée à la main ; vélocité 0 : lâchée. « n » : sa hauteur, ou le fût d'un kit. */
export function jouerALaMain(tranche: number, n: number, velocite: number, instant: number): void {
  if (velocite > 0) mains.set(tranche, { n, f: force(velocite), instant, fin: null });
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
/** Combien les dessins ont de pistes à montrer. */
export const nombreDePistes = (): number => Math.min(rangs.length, NOMBRES.pistes);
/** Par rang : 1, on l'entend. */
export const quiJouent = (i: Instant): number[] =>
  rangs.map((t) => (i.joue && t !== null && (i.entendues[t] ?? false) ? 1 : 0));

/** Le pas du morceau à ce « t ». */
const pasA = (t: number): number => ici - pas(maintenant - t);
/** L'âge d'une note jouée à la main, en pas ; loin : il n'y en a pas, ou elle est trop vieille. */
const ageALaMain = (m: ALaMain | undefined): number =>
  m === undefined ? LOIN : Math.min(((montre - m.instant) * tempo) / 15, LOIN);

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

/** La dernière note d'une piste, par son nom ou par celui de son rôle. */
export function note(piste: string, t: number): Derniere {
  const tranche = trancheNommee(piste);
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
  const lire = (c: Coup): void => {
    if (c.a <= p && p - c.a < r.age) r = { age: p - c.a, n: c.n, f: c.f, l: c.l, tenue: p - c.a < c.l };
  };
  for (const c of partie.notes) lire(c);
  for (const f of partie.futs) for (const c of f) lire(c);
  return r;
}

/** Le niveau d'une piste, de 0 à 1 : maintenant, ou à un « t » d'avant. */
export function niveau(rang: number, t: number): number {
  const tranche = rang === CHOISIE ? choisie : parPlaces ? places[rang] : rangs[rang];
  if (tranche === undefined || tranche === null) return 0;
  const p = pasA(t);
  if (p > ici - 0.25) return niveaux[tranche] ?? 0;
  return histoire.findLast((h) => h.a <= p)?.niveaux[tranche] ?? 0;
}
