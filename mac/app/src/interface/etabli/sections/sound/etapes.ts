// Les étapes du son, dans l'ordre où il les traverse, et ce que le fil en montre : l'image d'un onglet (son écran, avec
// ses vraies valeurs) et ce qu'elle porte du son, pour dire qu'on y a touché. Aucun écran ici.
//
// Une étape se pose seule : etapes/<nom>/Etape.svelte. Celle qui manque dit son nom.
import type { Component, Snippet } from 'svelte';

import type { IdReglage } from '../../../../gen/registre';
import type { Adresse, Fut, Json, Piste, Projet, Reglages } from '../../../../modele';
import { etabli, type Sorte } from '../../../etat/etabli.svelte';
import { futs } from '../../../etat/futs.svelte';
import {
  pageDe,
  pageDeLaChaine,
  pageDesFuts,
  pageDuCiel,
  pageDuJeu,
  pageDUnFut,
  type Page,
} from '../../../pupitre/pages';
import { ETAPES_DU_SON } from '../../../textes/etabli-sound';
import { auCiel } from './ciel';

export type IdEtape = keyof typeof ETAPES_DU_SON;
/** Les six d'un instrument, les cinq d'un kit. L'état garde la première de chacun sous le nom « pick » : pour un kit,
 * une étape qu'il n'a pas vaut sa première. */
export const ETAPES: Readonly<Record<Sorte, readonly IdEtape[]>> = {
  inst: ['pick', 'source', 'tone', 'shape', 'motion', 'effects'],
  kit: ['kit', 'hit', 'sample', 'feel', 'effects'],
};
export const etapeDe = (sorte: Sorte, id: string): IdEtape =>
  ETAPES[sorte].find((e) => e === id) ?? ETAPES[sorte][0] ?? 'pick';

/** Ce que la section donne à une étape, et que l'étape passe tel quel à son lieu : <Lieu page="inst:tone" {places} {...fil} />. */
export interface Fil {
  readonly gauche: Snippet<[{ serre: boolean }]>;
  readonly onglets: Snippet<[{ largeur: number; hauteur: number }]>;
  readonly droite: Snippet;
  readonly etapes: number;
  /** Ce que prendrait « gauche » avec ses deux flèches. */
  readonly pleine: number;
}

/** Ce qu'exporte le fichier d'une étape. */
export interface ModuleDEtape {
  readonly default: Component<Record<keyof Fil, unknown>>;
  /** L'écran de son onglet, s'il n'est pas celui d'ici. */
  readonly image?: (p: Projet, tranche: number) => Page | null;
}
const posees = import.meta.glob<ModuleDEtape>('./etapes/*/Etape.svelte', { eager: true });
export const moduleDe = (id: IdEtape): ModuleDEtape | null => posees[`./etapes/${id}/Etape.svelte`] ?? null;

/** L'écran que montre l'onglet : le premier de l'étape, sur l'oscillateur, le filtre ou le fût qu'on y règle. */
const IMAGES: Readonly<Record<IdEtape, (p: Projet, tranche: number) => Page | null>> = {
  pick: (_, tranche) => pageDuCiel(tranche, (p) => auCiel(p, tranche)),
  source: (p, tranche) => pageDe(p, a(tranche, `osc${lequel('spirographe', 3)}.onde` as IdReglage)),
  tone: (p, tranche) => pageDe(p, a(tranche, `filtre${lequel('iris', 2)}.coupure` as IdReglage)),
  shape: (p, tranche) => pageDe(p, a(tranche, ENVELOPPES[etabli.quelDe('montagnes')] ?? 'env_ampli.attaque')),
  motion: (p, tranche) => pageDe(p, a(tranche, `lfo${lequel('bateau', 4)}.forme` as IdReglage)),
  effects: (_, tranche) => pageDeLaChaine(tranche, Math.min(etabli.quelDe('lampions'), 7), -1),
  kit: (_, tranche) => pageDesFuts(tranche, futs.choisi, -1),
  hit: (_, tranche) => pageDUnFut(tranche, futs.choisi, -1),
  sample: (p, tranche) => pageDe(p, a(tranche, 'fut_echantillon.debut', futs.choisi)),
  feel: (_, tranche) => pageDuJeu(tranche, -1),
};
const ENVELOPPES: readonly IdReglage[] = ['env_ampli.attaque', 'env_filtre.attaque', 'env_mod.attaque'];
const a = (tranche: number, id: IdReglage, rang = 0): Adresse => ({ tranche, rang, id });
const lequel = (ecran: string, combien: number): number => Math.min(etabli.quelDe(ecran), combien - 1) + 1;
export const imageDe = (id: IdEtape, p: Projet, tranche: number): Page | null =>
  (moduleDe(id)?.image ?? IMAGES[id])(p, tranche);

// --- Ce que porte une étape -----------------------------------------------------------------------------

const parmi = (r: Reglages, garde: RegExp): Json =>
  Object.fromEntries(Object.entries(r).filter(([id]) => garde.test(id)));
const sauf = (r: Reglages, retire: RegExp): Json =>
  Object.fromEntries(Object.entries(r).filter(([id]) => !retire.test(id)));
const duSon =
  (garde: RegExp) =>
  (p: Piste): Json =>
    parmi(p.son.reglages, garde);
const macros = (p: Piste, de: number, combien: number): Json =>
  p.son.macros.slice(de, de + combien).map((m) => m.reglages);
const desFuts = (p: Piste, lire: (f: Fut) => Json): Json => p.futs.map(lire);
const DE_LA_RANGEE = /^fut\.modele$|^fut_couleur\.(volume|pano)$/;
const DU_SAMPLE = /^fut_echantillon\./;
const PAS_DE_LA_FRAPPE = /^fut\.(modele|note)$|^fut_couleur\.(volume|pano)$|^fut_echantillon\.|^fut_jeu\./;

const PORTE: Readonly<Record<IdEtape, (p: Piste) => Json>> = {
  // Prendre un autre son n'est pas toucher au sien.
  pick: () => null,
  source: duSon(/^osc\d\.|^melange\.(osc|sub|mode|fm|unisson)/),
  tone: (p) => [parmi(p.son.reglages, /^filtres?\d?\.|^melange\.bruit/), macros(p, 4, 4)],
  shape: duSon(/^env_|^ampli\.|^melange\.(jeu|glisse)/),
  motion: (p) => [parmi(p.son.reglages, /^lfo/), p.son.fils as unknown as Json, p.son.dessins],
  effects: (p) => p.effets as unknown as Json,
  kit: (p) => desFuts(p, (f) => [f.son?.nom ?? '', parmi(f.reglages, DE_LA_RANGEE)]),
  hit: (p) => desFuts(p, (f) => sauf(f.reglages, PAS_DE_LA_FRAPPE)),
  sample: (p) => desFuts(p, (f) => [f.echantillon?.nom ?? '', parmi(f.reglages, DU_SAMPLE)]),
  feel: (p) => [macros(p, 0, 8), parmi(p.motif, /^motif\.(energie|relance)$/)],
};
/** L'ordre des clés n'y compte pas : une annulation les rend dans un autre. */
const range = (_: string, v: Json): Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)))
    : v;
const memes = (x: Json, y: Json): boolean => JSON.stringify(x, range) === JSON.stringify(y, range);
/** Ce que cette étape porte du son est-il le même des deux côtés ? */
export const touchee = (id: IdEtape, avant: Piste, apres: Piste): boolean =>
  avant !== apres && !memes(PORTE[id](avant), PORTE[id](apres));

const ENVOIS = /^tranche\.envoi_/;
/** Tout le son d'une piste, sans son nom ni son volume : ce que rend COMPARE. */
const leSon = (p: Piste): Json => [
  p.son.reglages,
  p.son.fils as unknown as Json,
  p.son.dessins,
  p.son.macros.map((m) => m.reglages),
  p.effets as unknown as Json,
  parmi(p.tranche, ENVOIS),
  desFuts(p, (f) => [f.reglages, f.echantillon?.nom ?? '']),
];
export const autreSon = (avant: Piste, apres: Piste): boolean => avant !== apres && !memes(leSon(avant), leSon(apres));
