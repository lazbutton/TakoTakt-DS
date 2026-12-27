// La loupe, sans écran (S311) : ce que règle chaque voie, où tombe chaque coup dans le temps, et ce que cela donne à
// l'écran. Des fonctions pures. L'onde elle-même vient du moteur (etat/ondes.svelte.ts).
import { borner, NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
import {
  aUnCorps,
  ecrireCible,
  lireCible,
  menerLesHuit,
  valeurDesHuit,
  valeurParmi,
  type Pas,
  type Piste,
  type Reglages,
} from '../../../../../modele';
import type { VoieDesFuts } from '../../../../etat/futs.svelte';
import { avec } from '../../../../ecrans/pas/motifs';
import type { GrilleDePiste } from '../../grille/lois/grille';

const NOIRE = 24;
const TRIOLET = 2;
/** L'accord du fût, celui que mène la voie Tune : des demi-tons autour de son son. */
export const ACCORD = 'fut_huit.accord';
/** La voie Tune va d'une octave sous le fût à une octave au-dessus. */
const DEMI_TONS = 12;
/** Tirée sous cette force, une frappe s'en va. */
export const RIEN = 7;
const V_MAX = reglage('frappe.velocite').max;
const AVANCE = reglage('frappe.decalage').max;

const v = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
export const forceDuPas = (p: Pas): number => v(p, 'frappe.velocite');

// --- Le son d'une frappe -----------------------------------------------------------------------------------------

/** Ce que joue cette frappe : les réglages du fût, ses verrous par-dessus. Les mêmes objets rendent le même objet. */
const faits = new WeakMap<Pas, { fut: number; de: Reglages; r: Reglages }>();
export function reglagesDeLaFrappe(p: Pas, fut: number, de: Reglages): Reglages {
  const fait = faits.get(p);
  if (fait?.fut === fut && fait.de === de) return fait.r;
  const siens = Object.entries(p.verrous).flatMap(([texte, x]) => {
    const c = lireCible(texte);
    return c.rang === fut && c.id.startsWith('fut') ? [[c.id, x] as const] : [];
  });
  const r = siens.length === 0 ? de : { ...de, ...Object.fromEntries(siens) };
  faits.set(p, { fut, de, r });
  return r;
}

/** L'écart de cette frappe à l'accord de son fût, en demi-tons ; 0 : elle le suit. */
function ecartDeNote(p: Pas, fut: number, de: Reglages): number {
  const x = p.verrous[ecrireCible(ACCORD, fut)];
  return typeof x === 'number' ? x - valeurParmi(de, reglage(ACCORD)) : 0;
}

// --- Les voies ---------------------------------------------------------------------------------------------------

/** De quoi régler une frappe : son fût, et les réglages de celui-ci. */
export interface Ou {
  readonly fut: number;
  readonly de: Reglages;
}
/** Ce que règle une voie. Une valeur est dans son unité : vélocité, coups, %, ms, demi-tons. */
export interface Loi {
  readonly min: number;
  readonly max: number;
  /** Ce que vaut une flèche du clavier. */
  readonly cran: number;
  readonly lire: (p: Pas, ou: Ou) => number;
  readonly ecrire: (p: Pas, valeur: number, ou: Ou) => Pas;
  readonly dire: (p: Pas, ou: Ou) => string;
}

const deLaFrappe = (id: IdReglage): Pick<Loi, 'lire' | 'ecrire'> => ({
  lire: (p) => v(p, id),
  ecrire: (p, x) => {
    const y = borner(reglage(id), Math.round(x));
    return y === v(p, id) ? p : avec(p, { [id]: y });
  },
});
const signe = (x: number): string => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '0');

export const LOIS: Readonly<Record<VoieDesFuts, Loi>> = {
  force: { min: 1, max: V_MAX, cran: 5, ...deLaFrappe('frappe.velocite'), dire: (p) => String(forceDuPas(p)) },
  coups: { min: 1, max: 4, cran: 1, ...deLaFrappe('frappe.roulement'), dire: (p) => `×${v(p, 'frappe.roulement')}` },
  chance: {
    min: 5,
    max: 100,
    cran: 5,
    ...deLaFrappe('frappe.chance'),
    dire: (p) => `${Math.round(v(p, 'frappe.chance'))} %`,
  },
  avance: {
    min: -AVANCE,
    max: AVANCE,
    cran: 5,
    ...deLaFrappe('frappe.decalage'),
    dire: (p) => {
      const ms = Math.round(v(p, 'frappe.decalage'));
      return ms === 0 ? '0' : `${signe(ms)} ms`;
    },
  },
  note: {
    min: -DEMI_TONS,
    max: DEMI_TONS,
    cran: 1,
    lire: (p, { fut, de }) => ecartDeNote(p, fut, de),
    // Un verrou dit la valeur entière : celle du fût, et l'écart. Revenue à l'accord du fût, la frappe le suit de nouveau.
    ecrire: (p, x, { fut, de }) => {
      const cible = ecrireCible(ACCORD, fut);
      const n = Math.round(x);
      const verrous = Object.fromEntries(Object.entries(p.verrous).filter(([c]) => c !== cible));
      if (n !== 0) verrous[cible] = borner(reglage(ACCORD), valeurParmi(de, reglage(ACCORD)) + n);
      return p.verrous[cible] === verrous[cible] ? p : { ...p, verrous };
    },
    dire: (p, { fut, de }) => {
      const r = reglagesDeLaFrappe(p, fut, de);
      return aUnCorps(menerLesHuit(r)) ? valeurDesHuit(r, 0).texte : signe(ecartDeNote(p, fut, de));
    },
  },
};

// --- La hauteur --------------------------------------------------------------------------------------------------

/** Les hauteurs de la loupe : le milieu de l'onde, sa demi-hauteur ; les nombres prennent le bas. */
export interface Hauteurs {
  readonly h: number;
  readonly milieu: number;
  readonly demi: number;
}
const NOMBRE = 14;
export const hauteursDe = (h: number): Hauteurs => ({ h, milieu: (h - NOMBRE) / 2 + 1, demi: (h - NOMBRE) / 2 - 4 });

const [HAUT, BAS] = [5, NOMBRE + 5];
/** Où est la barre de cette valeur. La force est la hauteur de l'onde ; les autres vont de haut en bas. */
export function yDe(voie: VoieDesFuts, valeur: number, { h, milieu, demi }: Hauteurs): number {
  if (voie === 'force') return milieu - (valeur / V_MAX) * demi;
  const { min, max } = LOIS[voie];
  const q = Math.min(Math.max((valeur - min) / (max - min), 0), 1);
  return HAUT + (1 - q) * (h - HAUT - BAS);
}
/** La valeur à cette hauteur. « fin » : au point près ; sinon la chance va de 5 en 5, et l'avance s'arrête à l'heure. */
export function valeurA(voie: VoieDesFuts, y: number, { h, milieu, demi }: Hauteurs, fin: boolean): number {
  // Au-dessus du milieu comme au-dessous : on tire le bord de l'onde.
  if (voie === 'force') return Math.min(Math.round((Math.abs(milieu - y) / demi) * V_MAX), V_MAX);
  const { min, max } = LOIS[voie];
  const q = Math.min(Math.max(1 - (y - HAUT) / (h - HAUT - BAS), 0), 1);
  const x = min + q * (max - min);
  if (voie === 'chance') return fin ? Math.round(x) : Math.max(Math.round(x / 5) * 5, min);
  if (voie === 'avance' && !fin && Math.abs(q - 0.5) < 0.05) return 0;
  return Math.round(x);
}

/** Entre deux hauteurs de la main, à la part « t » du chemin : un crescendo se dessine d'un trait. */
export function entre(voie: VoieDesFuts, de: number, a: number, t: number, fin: boolean): number {
  const x = de + (a - de) * Math.min(Math.max(t, 0), 1);
  return voie === 'chance' && !fin ? Math.round(x / 5) * 5 : Math.round(x);
}

// --- Le temps ----------------------------------------------------------------------------------------------------

/** Ce que le temps du motif doit au morceau. */
export interface Temps {
  readonly tempo: number;
  /** De 50 à 75 : celui du motif s'il en a un (« propre »), sinon celui du morceau. */
  readonly swing: number;
  readonly propre: boolean;
  /** Le rang de motif.division, et ce que dure un pas, en impulsions (24 par noire). */
  readonly division: number;
  readonly d: number;
}
export function tempsDe(g: GrilleDePiste): Temps {
  const motif = g.projet.pistes[g.tranche]?.motif ?? {};
  const m = (id: IdReglage): number => valeurParmi(g.projet.morceau.reglages, reglage(id));
  const sien = valeurParmi(motif, reglage('motif.swing'));
  return {
    tempo: m('morceau.tempo'),
    swing: sien > 50 ? sien : m('morceau.swing'),
    propre: sien > 50,
    division: valeurParmi(motif, reglage('motif.division')),
    d: g.partition.d,
  };
}
export const msParPas = (t: Temps): number => (60000 * t.d) / (t.tempo * NOIRE);

/** Où tombe une place (en impulsions) une fois le swing passé : Sequenceur::swinguer. */
export function swinguer(t: Temps, place: number): number {
  if (t.swing <= 50 || t.division === TRIOLET) return place;
  const paire = t.propre ? 2 * t.d : NOIRE / 2;
  const base = Math.floor(place / paire) * paire;
  const x = place - base;
  const moitie = paire / 2;
  const impair = (paire * t.swing) / 100;
  return base + (x < moitie ? (x * impair) / moitie : impair + ((x - moitie) * (paire - impair)) / moitie);
}

/** Un coup : une frappe, ou l'un de ceux de son roulement. */
export interface Coup {
  /** Le pas qui le joue, depuis le début du morceau, et son rang dans le roulement. */
  readonly k: number;
  readonly rang: number;
  readonly pas: Pas;
  readonly force: number;
  /** Où il tombe, en pas. */
  readonly place: number;
}
/** Les coups du pas k : le roulement partage le pas tel que le swing le laisse, l'élan mène leur force
 * (Sequenceur::jouer_notes). */
export function coupsDuPas(t: Temps, k: number, p: Pas): Coup[] {
  const n = Math.max(v(p, 'frappe.roulement'), 1);
  const e = v(p, 'frappe.elan') / 100;
  const de = swinguer(t, k * t.d);
  const dure = swinguer(t, (k + 1) * t.d) - de;
  const retard = v(p, 'frappe.decalage') / msParPas(t);
  return Array.from({ length: n }, (_, rang) => ({
    k,
    rang,
    pas: p,
    force: Math.min(Math.max(forceDuPas(p) * Math.max(0, e >= 0 ? 1 - e * (n - 1 - rang) : 1 + e * rang), 1), V_MAX),
    place: (de + (rang * dure) / n) / t.d + retard,
  }));
}

/** Les fûts qui font taire celui-ci : ceux de son groupe. */
export function etouffeurs(piste: Piste | undefined, fut: number): number[] {
  const groupe = (f: number): number => valeurParmi(piste?.futs[f]?.reglages ?? {}, reglage('fut.groupe'));
  const sien = groupe(fut);
  return sien === 0
    ? []
    : Array.from({ length: NOMBRES.futs }, (_, f) => f).filter((f) => f !== fut && groupe(f) === sien);
}

/** « 2.7 steps », « 27 ms » : la longueur que dit la poignée. */
export const direLaLongueur = (ms: number, parPas: number): string =>
  ms >= parPas ? `${(ms / parPas).toFixed(1)} steps` : `${Math.round(ms)} ms`;
