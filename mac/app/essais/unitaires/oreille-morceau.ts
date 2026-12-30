// Pour les essais de l'oreille (S433) : le témoin, qui est la maquette elle-même (outils/maquettes_etabli/, lue, jamais
// recopiée), le morceau de ses planches, le même en vrai projet, et des projets tirés au hasard.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { type IdReglage } from '../../src/gen/registre';
import {
  appliquer,
  auMorceau,
  oreille,
  pasDe,
  projetNeuf,
  type Operation,
  type Pas,
  type Projet,
  PAS_PAR_MOITIE,
} from '../../src/modele';

const RACINE = join(import.meta.dirname, '..', '..', '..', '..');
const MAQUETTE = join(RACINE, 'outils', 'maquettes_etabli');
const importer = async <T>(fichier: string): Promise<T> =>
  (await import(/* @vite-ignore */ pathToFileURL(join(MAQUETTE, fichier)).href)) as T;

export interface NoteDuTemoin {
  p: number;
  d: number;
  l: number;
  f: number;
}
export interface SuiteDuTemoin {
  mot: string;
  n?: number;
  ote?: NoteDuTemoin | NoteDuTemoin[];
  notes: NoteDuTemoin[];
}
export interface AccordDuTemoin {
  r: number;
  s: string;
  i: number[];
}
interface PartieDuTemoin {
  nom: string;
  mesures: number;
  energie: number;
}
type Notes = readonly NoteDuTemoin[];

export interface Theorie {
  ACCORDS: AccordDuTemoin[];
  FORMES: string[];
  hauteur: (d: number, ton: number) => number;
  nomDe: (a: AccordDuTemoin, ton: number) => string;
  tension: (a: AccordDuTemoin) => number;
  mieux: (suite: AccordDuTemoin[], k: number, notes: Notes) => AccordDuTemoin | null;
  calme: (d: number) => number;
  lireLigne: (notes: Notes, n: number) => number[];
  former: (notes: Notes, n: number, forme: number) => NoteDuTemoin[];
  etirer: (notes: Notes, x: number) => NoteDuTemoin[];
  peupler: (notes: Notes, n: number, combien: number) => NoteDuTemoin[];
  aerer: (notes: Notes, n: number, espace: number) => NoteDuTemoin[];
  finir: (notes: Notes, n: number) => SuiteDuTemoin | null;
  repondre: (notes: Notes, n: number) => SuiteDuTemoin;
  degager: (notes: Notes, coups: string[]) => SuiteDuTemoin | null;
  idee: (role: string, graine: number) => { n: number; notes?: NoteDuTemoin[]; coups?: string[] };
  varier: (notes: Notes, n: number, graine: number, de: number) => NoteDuTemoin[];
  varierRythme: (coups: string[], graine: number, de: number) => string[];
  partieSuivante: (parties: PartieDuTemoin[]) => PartieDuTemoin | null;
  quiJoue: (partie: { nom: string; energie: number }) => number[];
  clarte: (partie: { nom: string; energie: number }) => number;
  monte: (partie: { nom: string }) => boolean;
}

export interface PisteDesPlanches {
  nom: string;
  n: number;
  notes?: NoteDuTemoin[];
  coups?: string[];
}
export interface MorceauDesPlanches {
  ton: number;
  accords: number[];
  voix: number;
  pistes: PisteDesPlanches[];
  parties: PartieDuTemoin[];
}
/** Le morceau de la maquette, et ce qu'elle y propose. */
interface Morceau {
  M: MorceauDesPlanches;
  reprendre: (m: MorceauDesPlanches) => void;
  suggestion: () => SuiteDuTemoin | null;
  meilleurAccord: (k: number) => number;
  suite: () => PartieDuTemoin | null;
}

export const T = await importer<Theorie>('theorie.js');
export const MO = await importer<Morceau>('morceau.js');

const DONNEES = join(RACINE, 'mac', 'maquettes', 'etabli', 'donnees.json');
export const planches = (): MorceauDesPlanches =>
  (JSON.parse(readFileSync(DONNEES, 'utf8')) as { morceau: MorceauDesPlanches }).morceau;

// --- Le même, en vrai projet -----------------------------------------------------------------------------------------

export const ACCORDS = 0;
export const BASSE = 1;
export const ARPEGE = 2;
export const MELODIE = 3;
export const KIT = 4;
const MINEUR = 1;
/** Le rang de « accord.qualite » des accords de la maquette : m7, maj7, add9, et le septième de dominante. */
const QUALITES = new Map([
  ['0,3,7,10', 4],
  ['0,4,7,11', 3],
  ['0,4,7,14', 14],
  ['0,4,7,10', 2],
]);
export const GAMME_MINEURE = [0, 2, 3, 5, 7, 8, 10];

export const faire = (p: Projet, ...operations: Operation[]): Projet =>
  operations.reduce((q, o) => appliquer(q, o).projet, p);
/** Le projet, une fois la proposition prise. */
export const prise = (p: Projet, x: oreille.Proposition | null): Projet => (x === null ? p : faire(p, x.operation));
export const auMotif = (tranche: number, id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: { tranche, rang, id },
  valeur,
});
export const auxAccords = (id: IdReglage, valeur: number, rang = 0): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});

/** Soixante-quatre pas, dont ceux-là jouent. */
export function lesPas(notes: Notes, note: (d: number) => number | null): Pas[] {
  return Array.from({ length: PAS_PAR_MOITIE }, (_, k) => {
    const q = notes.find((x) => x.p === k);
    if (q === undefined) return pasDe({});
    const n = note(q.d);
    return pasDe({
      'pas.actif': 1,
      ...(n === null ? {} : { 'pas.note': n }),
      'pas.duree': Math.max(1, Math.round(q.l)),
      'pas.velocite': Math.round(q.f * 100),
    });
  });
}

export const accordDuProjet = (a: AccordDuTemoin, ton: number): { fondamentale: number; qualite: number } => ({
  fondamentale: (ton + (GAMME_MINEURE[a.r] ?? 0)) % 12,
  qualite: QUALITES.get(a.i.join()) ?? -1,
});

/**
 * Le morceau des planches. Sa basse descend sous la fondamentale (−15), ce qu'aucun degré de basse ne dit : elle écrit
 * donc ses notes. Son arpège et ses accords n'y gardent que leur rythme ; « arpegeEcrit » : l'arpège écrit ses notes.
 */
export function projetDesPlanches(m = planches(), arpegeEcrit = false): Projet {
  const ecrites = [BASSE, MELODIE, ...(arpegeEcrit ? [ARPEGE] : [])];
  const operations: Operation[] = [
    auxAccords('morceau.tonique', m.ton),
    auxAccords('morceau.mode', MINEUR),
    auxAccords('morceau.nb_accords', m.accords.length),
    ...m.accords.flatMap((i, rang) => {
      const a = accordDuProjet(T.ACCORDS[i] ?? { r: 0, s: '', i: [] }, m.ton);
      return [auxAccords('accord.fondamentale', a.fondamentale, rang), auxAccords('accord.qualite', a.qualite, rang)];
    }),
  ];
  m.pistes.forEach((q, tranche) => {
    if (q.notes !== undefined) {
      const ecrit = ecrites.includes(tranche);
      if (ecrit) operations.push(auMotif(tranche, 'motif.suit', 0), auMotif(tranche, 'motif.sens', 5));
      const pas = lesPas(q.notes, (d) => (ecrit ? T.hauteur(d, m.ton) : null));
      operations.push({ op: 'poser_pas', tranche, rang: 0, pas });
    }
    q.coups?.forEach((ligne, fut) => {
      const pas = [...ligne].map((c) =>
        c === '.' ? pasDe({}) : pasDe({ 'frappe.actif': 1, 'frappe.velocite': Math.round((Number(c) / 9) * 100) }),
      );
      operations.push({ op: 'poser_pas', tranche, rang: fut * PAS_PAR_MOITIE, pas });
    });
  });
  const scenes = ['accords', 'basse', 'arpege', 'melodie', 'batterie'] as const;
  m.parties.forEach((x, rang) => {
    const jouent = T.quiJoue(x);
    if (rang > 0) operations.push({ op: 'inserer_scene', rang, scene: { nom: '', reglages: {} } });
    operations.push(auxAccords('scene.cycle', x.mesures, rang));
    scenes.forEach((s, i) => operations.push(auxAccords(`scene.${s}`, jouent[i] ?? 1, rang)));
  });
  return faire(projetNeuf('OCTOPUS'), ...operations);
}

/** Des nombres semés, à eux : ni ceux de la maquette, ni ceux de l'oreille. */
export class Tirage {
  constructor(private etat: number) {}
  tirer(): number {
    this.etat = (Math.imul(this.etat, 1664525) + 1013904223) >>> 0;
    return ((this.etat ^ (this.etat >>> 15)) >>> 0) / 4294967296;
  }
  entre(a: number, b: number): number {
    return a + Math.floor(this.tirer() * (b - a + 1));
  }
  chance(x: number): boolean {
    return this.tirer() < x;
  }
}

/** Une ligne de la maquette, au hasard : des degrés, des demi-pas. */
export function ligneAuHasard(t: Tirage, n: number): NoteDuTemoin[] {
  const l: NoteDuTemoin[] = [];
  const dense = t.tirer();
  for (let p = 0; p < n; p++) {
    if (t.chance(dense)) l.push({ p, d: t.entre(-14, 14), l: t.entre(1, 12) / 2, f: t.entre(30, 100) / 100 });
  }
  return l;
}
