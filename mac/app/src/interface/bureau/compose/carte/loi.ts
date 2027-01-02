// Les lois de la carte, sans écran : où sont ses colonnes, ce qu'une case montre d'un motif, où l'on coupe une section, où
// tombe celle qu'on range.
import { reglage, type IdReglage } from '../../../../gen/registre';
import {
  BATTERIE,
  aUnKit,
  auMorceau,
  caseDuBras,
  dupliquerLaSection,
  lesSections,
  longueurDuFut,
  longueurDuMotif,
  pasEcrit,
  tourDe,
  valeurDe,
  valeurParmi,
  type Operation,
  type Piste,
  type Projet,
} from '../../../../modele';
import { Partition } from '../../../ecrans/pas/partition';
import { colonnes } from '../place';
import { justement, type DOu, type Juste } from './entendu';

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

// --- Les colonnes -----------------------------------------------------------------------------------------------------

/** Après la dernière section : le « + », puis ARRANGE ; ou KEEP et BACK. */
export const APRES = 72;
/** Une section, au plus étroit (place.ts) ; l'air à droite de chacune. */
const [ETROITE, AIR] = [22, 8] as const;

export interface Colonne {
  readonly x: number;
  /** Jusqu'à la suivante. */
  readonly l: number;
  /** Ce qui s'y dessine : l'air en moins. */
  readonly w: number;
}
/** Les colonnes de la carte, de ses noms et de la ligne HARMONY, dans « l » unités. Elles laissent au bout de quoi ajouter une
 * section et en proposer ; seize prennent tout, il n'y a plus rien à ajouter. « propose » : KEEP et BACK, eux, y sont
 * toujours. */
export function colonnesDeLaCarte(mesures: readonly number[], l: number, propose = false): readonly Colonne[] {
  const apres = propose ? APRES : borne(l - ETROITE * mesures.length, 0, APRES);
  return colonnes(mesures, l - apres).map((c) => ({ ...c, w: c.l - Math.min(AIR, c.l / 6) }));
}

// --- Ce que montre une case -------------------------------------------------------------------------------------------

/** La phrase d'un bras est dite en seize temps, quelle que soit sa longueur. */
export const COUPS = 16;
const LES_FUTS = Array.from({ length: 8 }, (_, f) => `scene.fut${f + 1}` as IdReglage);
const [PAS, FRAPPE, MUET] = [reglage('pas.actif'), reglage('frappe.actif'), reglage('fut_jeu.muet')];

/** Ce que joue ce motif, lu depuis cette lettre : un bit par seizième de la phrase. « futs » : ceux que la section laisse
 * jouer, un bit chacun. */
export function coupsDuMotif(piste: Piste, depart: number, futs = 255): number {
  const n = longueurDuMotif(piste);
  const lit = (pas: readonly Piste['pas'][number][], longueur: number, tour: number, quoi: typeof PAS): number => {
    let m = 0;
    for (let k = 0; k < n; k++) {
      const x = pas[pasEcrit(depart, k % longueur, tour)];
      if (x !== undefined && valeurParmi(x.reglages, quoi) !== 0) m |= 1 << Math.floor((k * COUPS) / n);
    }
    return m;
  };
  if (piste.futs.length === 0) return lit(piste.pas, n, tourDe(piste), PAS);
  return piste.futs.reduce(
    (m, f, i) =>
      (futs & (1 << i)) === 0 || valeurParmi(f.reglages, MUET) !== 0
        ? m
        : m | lit(f.frappes, longueurDuFut(piste, i), tourDe(piste, i), FRAPPE),
    0,
  );
}
/** Les mêmes, deux par deux : une case trop étroite pour seize. */
export const parDeux = (m: number): number => {
  let d = 0;
  for (let i = 0; i < COUPS / 2; i++) if ((m >> (2 * i)) & 3) d |= 1 << i;
  return d;
};

export interface CaseVue {
  /** Sa première lettre ; −1 : il s'y tait. */
  readonly depart: number;
  readonly coups: number;
  /** Le même motif qu'à gauche : le trait continue. */
  readonly suite: boolean;
}
export interface LigneVue {
  readonly tranche: number;
  /** Ce que dure sa phrase, en doubles croches. */
  readonly phrase: number;
  readonly cases: readonly CaseVue[];
}
export interface VueDeLaCarte {
  readonly sections: readonly { readonly nom: string; readonly mesures: number }[];
  readonly lignes: readonly LigneVue[];
}

// Un motif se relit quand on y touche, pas à chaque cran d'un fader : ses pas, eux, restent le même objet.
const lus = new WeakMap<object, WeakMap<object, Map<number, number>>>();
function coupsGardes(piste: Piste, depart: number, futs: number): number {
  const pas = piste.futs.length === 0 ? piste.pas : piste.futs;
  let m = lus.get(pas);
  if (m === undefined) lus.set(pas, (m = new WeakMap()));
  let l = m.get(piste.motif);
  if (l === undefined) m.set(piste.motif, (l = new Map()));
  const cle = depart * 256 + futs;
  let c = l.get(cle);
  if (c === undefined) l.set(cle, (c = coupsDuMotif(piste, depart, futs)));
  return c;
}
/** Une double croche, en impulsions. */
export const DOUBLE = 6;

/** Tout ce que montre la carte de ce morceau, et rien d'autre. */
export function vueDeLaCarte(p: Projet): VueDeLaCarte {
  const sections = lesSections(p).map(({ nom, mesures }) => ({ nom, mesures }));
  const lignes = p.places.flatMap((tranche): LigneVue[] => {
    const piste = p.pistes[tranche];
    if (piste === undefined) return [];
    let avant = -1;
    const cases = sections.map((_, s): CaseVue => {
      const c = caseDuBras(p, s, tranche);
      const depart = c?.joue === true ? c.depart : -1;
      const suite = depart >= 0 && depart === avant;
      avant = depart;
      if (depart < 0) return { depart, coups: 0, suite };
      const futs =
        tranche === BATTERIE && aUnKit(p, tranche)
          ? LES_FUTS.reduce((m, f, i) => (valeurDe(p, auMorceau(f, s)) === 0 ? m : m | (1 << i)), 0)
          : 255;
      return { depart, coups: coupsGardes(piste, depart, futs), suite };
    });
    const phrase = (longueurDuMotif(piste) * new Partition(p.morceau, piste, tranche).d) / DOUBLE;
    return [{ tranche, phrase, cases }];
  });
  return { sections, lignes };
}
/** Le seizième de sa phrase où l'on en est, à cette double croche. */
export const coupA = (pas: number, phrase: number): number =>
  Math.min(Math.floor(((((pas % phrase) + phrase) % phrase) * COUPS) / phrase), COUPS - 1);

// --- Les gestes -------------------------------------------------------------------------------------------------------

/** Ce qu'il faut à la souris pour tomber sur une mesure : sous cela, on coupe de quatre en quatre. */
const FINE = 5;
/** Où couper une section de « n » mesures, là (de 0 à 1) : combien en garde la première ; null : elle n'en a qu'une. */
export function couperLa(n: number, u: number, parMesure: number): number | null {
  if (n < 2) return null;
  const cran = parMesure >= FINE || n <= 4 ? 1 : 4;
  return borne(Math.round((u * n) / cran) * cran, Math.min(cran, n - 1), n - 1);
}
/** Ses mesures, quand on tire son bord de « dx » : une par mesure de la carte, et jamais moins de cinq unités chacune. */
export const mesuresTirees = (v0: number, dx: number, parMesure: number): number =>
  borne(Math.round(v0 + dx / Math.max(parMesure, FINE)), 1, 64);

/** Entre quelles sections tombe ce point : avant celle de ce rang ; au bout, leur nombre. */
export const entreLesquelles = (cols: readonly Colonne[], x: number): number =>
  cols.filter((c) => x > c.x + c.w / 2).length;
/** Où va une section qu'on lâche là ; son rang à elle : elle ne bouge pas. */
export const rangApres = (de: number, entre: number): number => (entre > de ? entre - 1 : entre);
/** Où se retrouve la section « s » quand celle de « de » est allée à « vers ». */
export const suivreLeRang = (s: number, de: number, vers: number): number =>
  s === de ? vers : de < s && s <= vers ? s - 1 : vers <= s && s < de ? s + 1 : s;

/** Les sections d'un morceau, chacune à sa place : d'où elles viennent, avant le geste. */
const chacune = (p: Projet): readonly DOu[] => lesSections(p).map(({ rang }) => ({ section: rang, de: 0 }));
const durer = (section: number, mesures: number): Operation => ({
  op: 'regler',
  adresse: auMorceau('scene.cycle', section),
  valeur: mesures,
});

/** La section en deux, la première de tant de mesures : elles jouent les mêmes motifs. null : pas la place. */
export function couperLaSection(p: Projet, section: number, garde: number): Juste | null {
  const n = valeurDe(p, auMorceau('scene.cycle', section));
  const copie = dupliquerLaSection(p, section);
  if (copie === null || garde < 1 || garde >= n) return null;
  const operations = [copie, durer(section, garde), durer(section + 1, n - garde)];
  return justement(p, 'couper', operations, chacune(p).toSpliced(section + 1, 0, { section, de: garde }), { neuve: true }); // prettier-ignore
}
/** Où la couper, au plus près de là, pour qu'elle joue toujours pareil : quand les sections repartent, à la reprise de ses
 * boucles. Nulle part : là où l'on a demandé, et ce qui suit la coupe changera. */
export function couperJuste(p: Projet, section: number, garde: number): number {
  const n = valeurDe(p, auMorceau('scene.cycle', section));
  for (let loin = 0; loin < n; loin++)
    for (const g of loin === 0 ? [garde] : [garde - loin, garde + loin])
      if (couperLaSection(p, section, g)?.changent.length === 0) return g;
  return garde;
}
/** Sa copie, à cette place. */
export function dupliquerVers(p: Projet, section: number, rang: number): Juste | null {
  const o = dupliquerLaSection(p, section);
  if (o?.op !== 'inserer_scene') return null;
  return justement(p, 'dupliquer', [{ ...o, rang }], chacune(p).toSpliced(rang, 0, { section, de: 0 }), { neuve: true }); // prettier-ignore
}
export function deplacerLaSection(p: Projet, de: number, vers: number): Juste {
  const sections = chacune(p);
  const dOu = sections.toSpliced(de, 1).toSpliced(vers, 0, ...sections.slice(de, de + 1));
  return justement(p, 'ranger', [{ op: 'deplacer_scene', de, vers }], dOu);
}
export const retirerLaSection = (p: Projet, rang: number): Juste =>
  justement(p, 'retirer', [{ op: 'retirer_scene', rang }], chacune(p).toSpliced(rang, 1));
/** Elle dure tant de mesures. « depuis » : le morceau d'avant le geste, quand il dure. */
export const allongerLaSection = (p: Projet, section: number, mesures: number, depuis = p): Juste =>
  justement(p, 'duree', [durer(section, mesures)], chacune(p), { depuis });
