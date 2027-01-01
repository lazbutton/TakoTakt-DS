// Le morceau de l'app, tel que les dessins du Pupitre le lisent (lecture.ts). Ici, on le tire du projet : ce qui joue, à
// quelle hauteur, dans quelle scène. Ce qui en sort n'est que des nombres et des mots (Lu) : la mini-fenêtre le lit sur
// place, l'iPad le reçoit par le réseau.
//
// Les rangs. Les dessins rangent les pistes par rôle : les accords, la basse, l'arpège, la mélodie, la batterie, puis les
// autres (rangsDe). Ceux qui montrent la liste des pistes les veulent à leurs places (ranger).
//
// Les hauteurs. Chaque rôle a l'étendue où il a été dessiné ; la mélodie garde ses montées et ses descentes, pas son
// octave. Un dessin qui écrit le nom d'une note reçoit la vraie par son état (pages.ts).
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
import { enPhrase } from '../ecrans/pas/phrase';
import { nomDuSon } from '../etat/vues';
import { court } from './ecrans/lettres.js';
import {
  avancer,
  BATTERIE_AU_RANG,
  CLES,
  etendueDe,
  forceDe,
  FUTS,
  lire,
  PAS,
  type Coup,
  type Lu,
  type Moment,
  type MotifDessine,
  type Partie,
} from './lecture';

// Les dessins de l'app importent le morceau d'ici.
export * from './lecture';

/** Le morceau à un instant, comme le sait l'app. */
export interface Instant extends Moment {
  readonly projet: Projet;
  /** Par tranche : s'entend-elle ? */
  readonly entendues: readonly boolean[];
  /** Les fûts de la batterie : s'entendent-ils ? */
  readonly futs: readonly boolean[];
  readonly scene: number;
  /** Par tranche : la variation que joue la piste (S510) ; sans rien, ses pas se lisent depuis le premier. */
  readonly variations?: readonly (number | undefined)[];
}

/** Un pas, en impulsions de la Partition. */
const DOUBLE = MESURE / PAS;
const ROLES = ['accords', 'basse', 'arpege', 'melodie', 'batterie'] as const;

/** Ce qu'on a tiré d'une piste ; « de » : ce dont ça dépend. Le même, c'est encore bon. */
const gardees = new Map<number, Partie & { readonly de: readonly unknown[] }>();
let rangs: readonly (number | null)[] = [];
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

function partieDUnKit(p: Projet, piste: Piste, tranche: number, mesure: number): readonly (readonly Coup[])[] {
  const part = new Partition(p.morceau, piste, tranche);
  const [de, a] = [Math.max(mesure - 1, 0) * MESURE, (mesure + 2) * MESURE];
  const valeur = (r: Piste['reglages'], id: IdReglage): number => valeurParmi(r, reglage(id));
  return piste.futs.map((f, rang) => {
    const l: Coup[] = [];
    if (valeur(f.reglages, 'fut_jeu.muet') !== 0) return l;
    for (let k = Math.ceil(de / part.d); k * part.d < a; k++) {
      const r = f.frappes[part.rangDuFut(k, rang)]?.reglages;
      if (r === undefined || valeur(r, 'frappe.actif') === 0) continue;
      l.push({ a: (k * part.d) / DOUBLE, n: rang, l: 1, f: forceDe(valeur(r, 'frappe.velocite')) });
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
  return part.joues(Math.max(mesure - 1, 0) * MESURE, (mesure + 2) * MESURE).map((x) => ({
    a: (x.k * part.d) / DOUBLE,
    n: tout.length === 0 ? 60 : dansLEtendue(seule(x), etendueDe(rang), min, max),
    l: (x.duree * part.d) / DOUBLE,
    f: forceDe(x.velocite),
  }));
}

function partieDe(p: Projet, tranche: number, rang: number, mesure: number, variation: number): Partie | null {
  const ecrite = p.pistes[tranche];
  if (ecrite === undefined) return null;
  const piste = enPhrase(ecrite, variation);
  const { accords, reglages } = p.morceau;
  const de = [piste.pas, piste.futs, piste.motif, piste.reglages, accords, reglages, rang, mesure];
  const avant = gardees.get(tranche);
  if (avant !== undefined && memes(avant.de, de)) return avant;
  const kit = estUnKit(tranche, piste);
  const partie = {
    de,
    notes: kit ? [] : partieDUnInstrument(p, piste, tranche, rang, mesure),
    futs: kit ? partieDUnKit(p, piste, tranche, mesure) : [],
  };
  gardees.set(tranche, partie);
  return partie;
}

function luDe(i: Instant, mesure: number): Lu {
  const { projet: p } = i;
  rangs = rangsDe(p);
  const entend = (t: number | null): boolean => i.joue && t !== null && (i.entendues[t] ?? false);
  return {
    tempo: valeurDe(p, auMorceau('morceau.tempo')),
    rangs,
    places: p.places,
    noms: lesPistes(p).map((x) => court(nomDeLaPiste(p, x.tranche))),
    pistes: rangs.map((t, rang) => ({
      nom: CLES[rang] ?? `TRACK ${rang + 1}`,
      son: t === null ? '' : court(nomDuSon(p, t)),
      kit: rang === BATTERIE_AU_RANG || (t !== null && estUnKit(t, p.pistes[t])),
    })),
    parties: rangs.map((t, rang) => (t === null ? null : partieDe(p, t, rang, mesure, i.variations?.[t] ?? 0))),
    scenes: nomsDesScenes(p).map((nom, s) => ({
      nom,
      mesures: valeurDe(p, auMorceau('scene.cycle', s)),
      energie: valeurDe(p, auMorceau('scene.energie', s)),
      // Celle qui joue dit ce qu'on entend vraiment, coupures comprises.
      jouent: rangs.map((t) => {
        if (s === i.scene || t === null) return entend(t) ? 1 : 0;
        const id = reglageDeScene(t);
        return id === null ? 1 : valeurDe(p, auMorceau(id, s));
      }),
    })),
    futs: i.futs,
  };
}

let lu: Lu | null = null;
/** Ce que les dessins lisent en ce moment ; un autre objet dès que quelque chose change : c'est lui qui voyage. */
export const lireLe = (): Lu | null => lu;

/** Le morceau, à chaque image. « horloge » : la montre, en secondes. */
export function suivre(i: Instant, horloge: number): void {
  const mesure = Math.floor(Math.max(i.pas, 0) / PAS);
  const cle = [i.projet, mesure, i.joue, i.scene, ...i.entendues, ...i.futs, '', ...(i.variations ?? [])];
  if (!memes(vus, cle)) {
    vus = cle;
    lu = luDe(i, mesure);
    lire(lu);
  }
  avancer(i, horloge);
}

/** La tablette montre deux mesures de doubles croches au plus ; un motif plus long se feuillette. */
const VUS = 32;
let motif: { readonly de: readonly unknown[]; readonly m: MotifDessine } | null = null;
/**
 * Le motif de cette piste, à la page où l'on est : celle du pas qu'on vient de toucher, sinon celle qu'on entend. « ici » : la
 * place dans le morceau, en doubles croches, ou null à l'arrêt. Le même objet tant que rien ne change : il ne voyage qu'alors.
 */
export function motifDe(p: Projet, tranche: number, ici: number | null, touche: number | null): MotifDessine | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const part = new Partition(p.morceau, piste, tranche);
  const [d, bout] = [part.d / DOUBLE, Math.max(part.bout, 1)];
  const k = ici === null ? 0 : Math.max(Math.floor(ici / d), 0);
  const vus = Math.min(bout, VUS);
  const page = Math.floor((touche ?? k % bout) / vus) * vus;
  // Le tour ne compte que si les notes suivent les accords, qui changent de l'un à l'autre.
  const tour = part.suit ? Math.floor(k / bout) * bout : 0;
  const nom = court(nomDeLaPiste(p, tranche));
  const de = [piste.pas, piste.futs, piste.motif, p.morceau.accords, p.morceau.reglages, tranche, page, tour, nom];
  if (motif !== null && memes(motif.de, de)) return motif.m;
  const kit = estUnKit(tranche, piste);
  // Toute la boucle, pour que ni les hauteurs ni les lignes ne bougent d'une page à l'autre.
  const tout = Array.from({ length: bout }, (_, j) => j).flatMap((j) =>
    part.joue(tour + j)
      ? part.notes(tour + j).notes.map((n) => {
          const r = kit ? piste.futs[n]?.frappes[part.rangDuFut(j, n)]?.reglages : part.pas(tour + j).reglages;
          const lu = (id: IdReglage): number => valeurParmi(r ?? {}, reglage(id));
          return { j, n, l: kit ? 1 : lu('pas.duree'), f: lu(kit ? 'frappe.velocite' : 'pas.velocite') / 127 };
        })
      : [],
  );
  const frappes = kit ? FUTS.map((_, f) => f).filter((f) => tout.some((x) => x.n === f)) : [];
  const hauteurs = tout.map((x) => x.n);
  const m: MotifDessine = {
    nom,
    kit,
    pas: bout,
    d,
    de: page,
    vus,
    bas: kit || hauteurs.length === 0 ? 60 : Math.min(...hauteurs),
    haut: kit || hauteurs.length === 0 ? 72 : Math.max(...hauteurs),
    lignes: frappes.map((f) => String(FUTS[f] ?? '')),
    notes: tout
      .filter((x) => x.j + x.l > page && x.j < page + vus)
      .map((x) => [x.j - page, kit ? frappes.indexOf(x.n) : x.n, x.l, Math.round(x.f * 100) / 100]),
  };
  motif = { de, m };
  return m;
}

/** Combien les dessins ont de pistes à montrer. */
export const nombreDePistes = (): number => Math.min(rangs.length, NOMBRES.pistes);
/** Par rang : 1, on l'entend. */
export const quiJouent = (i: Instant): number[] =>
  rangs.map((t) => (i.joue && t !== null && (i.entendues[t] ?? false) ? 1 : 0));
