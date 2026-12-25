// Ce que montre la sonothèque : les sons d'usine et les miens, une ligne par son (la version poussée est une
// version de sa ligne, pas un son de plus), filtrés, cherchés, comptés, rangés. Des fonctions pures.
import {
  FAMILLES,
  placesSurLaCarte,
  type Caractere,
  type Famille,
  type MesuresSon,
  type Place,
  type SonIndexe,
} from '../../../modele';
import { SONOTHEQUE as T } from '../../textes/sonotheque';

/** Un son, d'usine ou à moi : les miens n'ont pas été mesurés. */
export interface Sorte {
  readonly id: string;
  readonly nom: string;
  readonly famille: string;
  readonly caracteres: readonly string[];
  readonly description: string;
  readonly ds: string;
  readonly pousseDe: string;
  readonly forme: readonly number[];
  readonly mesures: MesuresSon | null;
}

export type Origine = 'ds' | 'atelier' | 'miens';
export const ORIGINES: readonly Origine[] = ['ds', 'atelier', 'miens'];

export interface Entree {
  readonly son: Sorte;
  /** Sa version poussée, s'il en a une. */
  readonly pousse: Sorte | null;
  readonly origine: Origine;
}

const origineDe = (s: Sorte): Origine => (s.ds === '' ? 'atelier' : 'ds');

const RANGEMENT = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

export const ranger = (l: readonly Entree[]): Entree[] =>
  l.toSorted((a, b) => RANGEMENT.compare(a.son.nom, b.son.nom) || (a.son.id < b.son.id ? -1 : 1));

/** Les entrées : d'usine (chaque poussé rejoint le son dont il vient) puis les miens, par nom. */
export function entreesDe(usine: readonly SonIndexe[], miens: readonly Sorte[]): Entree[] {
  const ids = new Set(usine.map((s) => s.id));
  const pousses = new Map(usine.filter((s) => s.pousseDe !== '' && ids.has(s.pousseDe)).map((s) => [s.pousseDe, s]));
  const entrees: Entree[] = usine
    // Un poussé dont le son manque se montre seul : il ne doit pas disparaître.
    .filter((s) => s.pousseDe === '' || !ids.has(s.pousseDe))
    .map((s) => ({ son: s, pousse: pousses.get(s.id) ?? null, origine: origineDe(s) }));
  return ranger([...entrees, ...miens.map((s) => ({ son: s, pousse: null, origine: 'miens' as const }))]);
}

/** Comparer sans majuscules, sans accents, « œ » comme « oe ». */
export const simplifier = (t: string): string =>
  t.toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae').normalize('NFD').replace(/\p{M}/gu, '');

const nomDeFamille = (f: string): string => (T.familles.noms as Readonly<Record<string, string>>)[f] ?? f;
const nomDeCaractere = (c: string): string => (T.caractere.noms as Readonly<Record<string, string>>)[c] ?? c;

/** Ce qu'on cherche dans un son : son nom, ce qu'on en dit, ses caractères, sa famille. */
function texteDe(s: Sorte): string {
  return simplifier([s.nom, s.description, ...s.caracteres.map(nomDeCaractere), nomDeFamille(s.famille)].join(' '));
}

export interface Filtre {
  /** null : toutes. */
  readonly famille: Famille | null;
  readonly origines: readonly Origine[];
  /** Un son doit les avoir tous. */
  readonly caracteres: readonly Caractere[];
  /** Chaque mot doit s'y trouver. */
  readonly recherche: string;
  /** La batterie ne prend que les kits ; les autres pistes, tout le reste. */
  readonly kits: boolean;
}

export const convient = (e: Entree, kits: boolean): boolean => (e.son.famille === 'kits') === kits;

export function filtrer(entrees: readonly Entree[], f: Filtre): Entree[] {
  const mots = simplifier(f.recherche).split(/\s+/).filter(Boolean);
  return entrees.filter(
    (e) =>
      convient(e, f.kits) &&
      (f.famille === null || e.son.famille === f.famille) &&
      f.origines.includes(e.origine) &&
      f.caracteres.every((c) => e.son.caracteres.includes(c)) &&
      (mots.length === 0 || mots.every((m) => texteDe(e.son).includes(m))),
  );
}

export interface Comptes {
  readonly tous: number;
  readonly familles: Readonly<Record<string, number>>;
  readonly origines: Readonly<Record<Origine, number>>;
}

/** Les familles comptent ce que les origines allumées laissent voir ; les origines, tout ce qu'il y a. */
export function compter(entrees: readonly Entree[], origines: readonly Origine[], kits: boolean): Comptes {
  const familles: Record<string, number> = Object.fromEntries(FAMILLES.map((f) => [f, 0]));
  const par: Record<Origine, number> = { ds: 0, atelier: 0, miens: 0 };
  let tous = 0;
  for (const e of entrees) {
    if (!convient(e, kits)) continue;
    par[e.origine]++;
    if (!origines.includes(e.origine)) continue;
    tous++;
    familles[e.son.famille] = (familles[e.son.famille] ?? 0) + 1;
  }
  return { tous, familles, origines: par };
}

/** La place de chaque son d'usine sur la carte (les miens n'ont pas été mesurés, les poussés suivent leur son). */
export function places(entrees: readonly Entree[]): ReadonlyMap<string, Place> {
  return placesSurLaCarte(
    entrees.flatMap((e) =>
      e.son.mesures === null ? [] : [{ ...e.son, mesures: e.son.mesures, auteur: '', note: 60, empreinte: '' }],
    ),
  );
}

/** Ces entrées dans l'ordre de ces identifiants ; les autres n'y sont pas. */
export function dansLOrdre(l: readonly Entree[], ids: readonly string[]): Entree[] {
  const rang = new Map(ids.map((id, i) => [id, i]));
  return l.filter((e) => rang.has(e.son.id)).toSorted((a, b) => (rang.get(a.son.id) ?? 0) - (rang.get(b.son.id) ?? 0));
}

/** Les identifiants à mettre aux coins libres : les voisins d'abord, puis les autres, sans ceux qu'on a déjà. */
export function aMettreAuxCoins(
  proches: readonly string[],
  reste: readonly string[],
  pris: readonly (string | null | undefined)[],
): string[] {
  return [...new Set([...proches, ...reste])].filter((id) => !pris.includes(id));
}

/** L'entrée de ce son, ou de sa version poussée. */
export const entreeDe = (entrees: readonly Entree[], id: string): Entree | null =>
  entrees.find((e) => e.son.id === id || e.pousse?.id === id) ?? null;

/** L'entrée d'usine qui vient de ce son de la DS. */
export const entreeDeLaDs = (entrees: readonly Entree[], nom: string): Entree | null =>
  entrees.find((e) => e.origine === 'ds' && e.son.ds === nom) ?? null;

/**
 * Le voisin dans la liste, en tournant. Celui qui n'y est pas prend le premier en avançant, le dernier en reculant.
 */
export function voisinDansLaListe(l: readonly Entree[], id: string | null, sens: -1 | 1): Entree | null {
  if (l.length === 0) return null;
  const i = id === null ? -1 : l.findIndex((e) => e.son.id === id || e.pousse?.id === id);
  if (i < 0) return (sens > 0 ? l[0] : l.at(-1)) ?? null;
  return l[(i + sens + l.length) % l.length] ?? null;
}

/** Ce que le tri dit d'un son : gardé, jeté, ou rien encore (tri.svelte.ts). */
export type EtatDuTri = 'garde' | 'jete';
export type Trie = (e: Entree) => EtatDuTri | null;

/**
 * Le son d'à côté dans cette famille, dans l'ordre de la liste, en tournant. Un son jeté n'y sort pas ; dès qu'un son de
 * la famille est gardé, il n'y a plus que les gardés. On part de la place de « id », même s'il n'est pas de ceux-là ;
 * s'il n'est pas de la famille, du premier en avançant, du dernier en reculant. null : aucun autre son.
 */
export function voisinDeFamille(
  entrees: readonly Entree[],
  famille: string,
  id: string | null,
  sens: -1 | 1,
  etat: Trie,
): Entree | null {
  const siens = entrees.filter((e) => e.son.famille === famille);
  const desGardes = siens.some((e) => etat(e) === 'garde');
  const sort = (e: Entree): boolean => (desGardes ? etat(e) === 'garde' : etat(e) !== 'jete');
  const ici = id === null ? -1 : siens.findIndex((e) => e.son.id === id || e.pousse?.id === id);
  if (ici < 0) return voisinDansLaListe(siens.filter(sort), null, sens);
  const autour = [...siens.slice(ici + 1), ...siens.slice(0, ici)];
  return (sens > 0 ? autour.find(sort) : autour.findLast(sort)) ?? null;
}

/** Les sons de ces familles, une famille après l'autre ; dans chacune, l'ordre de la liste. Une famille que l'app ne
 * connaît pas (un son à moi, d'une version plus neuve) vient à la fin, si elle va à la piste. */
export function parFamilles(entrees: readonly Entree[], familles: readonly string[]): Entree[] {
  const kits = familles.includes('kits');
  const rang = (e: Entree): number => {
    const i = familles.indexOf(e.son.famille);
    return i < 0 ? familles.length : i;
  };
  return entrees.filter((e) => convient(e, kits)).toSorted((a, b) => rang(a) - rang(b));
}

/** Les gardés en tête de chaque famille ; le reste ne bouge pas. */
export function gardesEnTete(l: readonly Entree[], etat: Trie): Entree[] {
  const familles = [...new Set(l.map((e) => e.son.famille))];
  const devant = (e: Entree): number => (etat(e) === 'garde' ? 0 : 1);
  return l.toSorted(
    (a, b) => familles.indexOf(a.son.famille) - familles.indexOf(b.son.famille) || devant(a) - devant(b),
  );
}
