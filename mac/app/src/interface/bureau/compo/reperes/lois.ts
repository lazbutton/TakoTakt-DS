// Ce que la grille montre autour des notes, sans écran : les accords sous la phrase, un autre bras en filigrane, ce que vaut
// la sélection. Un pas k est celui de la phrase (../loi.ts) ; « tour » : combien de pas ont passé quand elle a recommencé.
// Une phrase plus courte que la suite d'accords passe sous l'un, puis sous l'autre : tout se lit donc au tour où l'on est.
import { FUTS, reglage, type IdReglage } from '../../../../gen/registre';
import {
  estUneBoucle,
  estUnKit,
  IMPULSIONS,
  lesPistes,
  lesSections,
  sorteDe,
  tenueDe,
  valeurParmi,
  type PlaceDeSuite,
  type Projet,
  type Reglages,
  PAS_PAR_TOUR,
} from '../../../../modele';
import { nomDeNote } from '../../../composants/touches';
import { estActif, NOIRE, Partition, valeurDuPas } from '../../../ecrans/pas/partition';
import { enPhrase } from '../../../ecrans/pas/phrase';
import { nomDeLAccord, notesDe } from '../../../etat/accords';
import { GRILLE } from '../../../textes/bureau-grille';
import { REPERES as T } from '../../../textes/compose-grille';
import { DEGRES, hauteurDeLaLigne, ligneDe, type Note, type Vue } from '../loi';

// --- Les accords ------------------------------------------------------------------------------------------------------

export interface AccordSous {
  /** Son premier pas dans la phrase, et celui d'après son dernier. */
  readonly k: number;
  readonly fin: number;
  readonly nom: string;
  /** Ses notes, de 0 (C) à 11 (B). */
  readonly classes: ReadonlySet<number>;
}
/** Ceux qui passent sous ce qu'on lit de la phrase, chacun à sa place. « p » : sous les accords de la section (moment.svelte.ts). */
export function accordsSous(p: Projet, v: Vue, tour: number): readonly AccordSous[] {
  const piste = p.pistes[v.tranche];
  if (piste === undefined) return [];
  const part = new Partition(p.morceau, piste, v.tranche);
  const { d } = part;
  const l: { k: number; fin: number; a: Reglages }[] = [];
  let noire = -1;
  for (let k = 0; k < v.lus; k++) {
    const t = (tour + k) * d;
    const dernier = l.at(-1);
    // Un accord dure des noires entières : il ne change pas entre deux.
    if (dernier !== undefined && Math.floor(t / NOIRE) === noire) {
      dernier.fin = k + 1;
      continue;
    }
    noire = Math.floor(t / NOIRE);
    const a = p.morceau.accords[part.accordA(t).rang] ?? {};
    if (dernier?.a === a) dernier.fin = k + 1;
    else l.push({ k, fin: k + 1, a });
  }
  return l.map(({ k, fin, a }) => ({ k, fin, nom: nomDeLAccord(a), classes: new Set(notesDe(a).map((n) => n % 12)) }));
}
/** À l'arrêt, le tour de la phrase qu'on entendrait en premier dans cette section, en pas depuis que les motifs se comptent. « ou » :
 * là où ils commencent ; « d » : un pas, en impulsions. */
export function premierTour(p: Projet, section: number, ou: PlaceDeSuite, d: number, lus: number): number {
  const s = lesSections(p)[section];
  if (s === undefined) return 0;
  const [de, fin] = [s.debut, s.debut + s.mesures].map((m) => (m * IMPULSIONS.mesure - ou.motifs) / (d * lus));
  const tour = Math.ceil((de ?? 0) - 1e-9);
  return lus * (tour < (fin ?? 0) ? tour : Math.floor(de ?? 0));
}
/** Où tombent ses notes dans une grille de « nb » lignes, comptées du haut : au milieu d'une ligne, ou entre deux quand la
 * gamme ne l'a pas. */
export function lignesDeLAccord(v: Vue, haut: number, nb: number, classes: ReadonlySet<number>): readonly number[] {
  if (v.sorte !== 'note') return [];
  const l: number[] = [];
  for (let n = hauteurDeLaLigne(v, haut, nb); n <= hauteurDeLaLigne(v, haut, -1); n++) {
    const y = ligneDe(v, haut, n);
    if (classes.has(n % 12) && y >= -0.5 && y <= nb - 0.5) l.push(y);
  }
  return l;
}
/** La note qu'on entend au pas k d'une basse qui suit l'accord. */
export function notesDesDegres(p: Projet, v: Vue, tour: number): (k: number) => number | null {
  const piste = p.pistes[v.tranche];
  if (piste === undefined) return () => null;
  const part = new Partition(p.morceau, enPhrase(piste, v.depart), v.tranche);
  return (k) => part.notes(tour + k).notes[0] ?? null;
}

// --- Le filigrane -----------------------------------------------------------------------------------------------------

/** Celui qu'on met derrière d'office : la batterie sous une basse, les accords sous une mélodie ; sans lui, l'autre des
 * deux. null : il n'y en a pas. */
export function dOffice(p: Projet, tranche: number): number | null {
  const autres = lesPistes(p).filter((x) => x.tranche !== tranche);
  const kit = autres.find((x) => estUnKit(x.tranche, x.piste))?.tranche;
  const accords = autres.find((x) => sorteDe(p, x.tranche) === 'accords')?.tranche;
  return (sorteDe(p, tranche) === 'melodie' ? (accords ?? kit) : (kit ?? accords)) ?? null;
}

/** Ce qu'il joue, à sa place dans notre phrase. */
export interface Trace {
  readonly k: number;
  readonly long: number;
  /** De 0, en haut, à 1, en bas. */
  readonly y: number;
  readonly force: number;
}
export interface Filigrane {
  /** Des coups, des ronds ; sinon des notes, des traits. */
  readonly coups: boolean;
  readonly traces: readonly Trace[];
}
/** La grosse caisse en bas, la caisse au milieu, le reste en haut. */
const RANGEE: readonly number[] = FUTS.map(([nom]) => (nom === 'Kick' ? 1 : nom === 'Snare' || nom === 'Clap' ? 0.5 : 0)); // prettier-ignore

/** L'autre bras lit ses pas à lui, depuis sa lettre, à sa division, et tourne à sa longueur : on montre ce qui en passe
 * pendant que notre phrase fait ce tour-ci. */
export function filigrane(p: Projet, v: Vue, tour: number, autre: number, depart: number): Filigrane {
  const [moi, lui] = [p.pistes[v.tranche], p.pistes[autre]];
  if (moi === undefined || lui === undefined) return { coups: false, traces: [] };
  const { d } = new Partition(p.morceau, moi, v.tranche);
  const piste = enPhrase(lui, depart);
  const part = new Partition(p.morceau, piste, autre);
  const [de, fin] = [tour * d, (tour + v.lus) * d];
  const kit = estUnKit(autre, lui);
  const sien = (x: Reglages | undefined, id: IdReglage): number => valeurParmi(x ?? {}, reglage(id));
  if (kit) {
    const boucle = estUneBoucle(p, autre);
    const traces: Trace[] = [];
    for (let k = Math.ceil(de / part.d); k * part.d < fin; k++)
      for (const f of part.notes(k).notes) {
        if (sien(piste.futs[f]?.reglages, 'fut_jeu.muet') !== 0) continue;
        const force = sien(piste.futs[f]?.frappes[part.rangDuFut(k, f)]?.reglages, 'frappe.velocite');
        traces.push({ k: (k * part.d - de) / d, long: part.d / d, y: boucle ? 0.5 : (RANGEE[f] ?? 0), force });
      }
    return { coups: true, traces };
  }
  const notes: { k: number; long: number; n: number; force: number }[] = [];
  for (let k = Math.max(0, Math.floor(de / part.d) - PAS_PAR_TOUR); k * part.d < fin; k++) {
    const pas = part.pas(k);
    if (!estActif(pas)) continue;
    const a = Math.max(k * part.d, de);
    const b = Math.min((k + tenueDe(pas.reglages)) * part.d, fin);
    if (b <= a) continue;
    for (const n of part.notes(k).notes)
      notes.push({ k: (a - de) / d, long: (b - a) / d, n, force: valeurDuPas(pas, 'pas.velocite') });
  }
  const [bas, haut] = [Math.min(...notes.map((x) => x.n)), Math.max(...notes.map((x) => x.n))];
  return {
    coups: false,
    traces: notes.map(({ n, ...x }) => ({ ...x, y: haut === bas ? 0.5 : (haut - n) / (haut - bas) })),
  };
}

// --- La sélection -----------------------------------------------------------------------------------------------------

/** « 3 NOTES · C#4 TO F#4 · VEL 60-100 » ; rien de pris : rien. */
export function ceQueVaut(sorte: Vue['sorte'], prises: readonly Note[]): string {
  const [une] = prises;
  if (une === undefined) return '';
  const bornes = (l: readonly number[]): [number, number] => [Math.min(...l), Math.max(...l)];
  const dit = [(sorte === 'note' || sorte === 'degre' ? GRILLE.notes : GRILLE.pas)(prises.length)];
  if (sorte === 'note') {
    const [a, b] = bornes(prises.map((x) => x.hauteur));
    dit.push(T.entre(nomDeNote(a), nomDeNote(b)));
  } else if (sorte === 'degre') {
    // Du plus grave au plus aigu, comme les lignes.
    const [a, b] = bornes(prises.map((x) => DEGRES.length - 1 - DEGRES.indexOf(x.hauteur as (typeof DEGRES)[number])));
    const nom = (i: number): string => GRILLE.degres[DEGRES[DEGRES.length - 1 - i] ?? 0] ?? '';
    dit.push(T.entre(nom(a), nom(b)));
  }
  dit.push(T.forces(...bornes(prises.map((x) => x.velocite))));
  return dit.join(T.separe);
}
