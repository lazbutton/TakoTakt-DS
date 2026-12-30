// Le passage entre une piste du projet et les lois, dans les deux sens.
//
// À l'aller, une piste devient une ligne : des degrés de la gamme pour une mélodie, comptés depuis la tonique du C3 ;
// pour une basse qui suit les accords, ses degrés dans l'accord (R, 3, 5, 7, 8, 5b), qui se comptent pareil deux
// octaves plus bas ; aucun pour les accords et l'arpège, dont l'accord décide les notes. Au retour, seuls les pas qu'une
// loi a changés s'écrivent : les autres restent le même objet, avec leurs verrous, leur chance et leur note, même hors
// de la gamme. Une note qui change de place ou qu'on redit emporte ce qu'elle portait.
//
// Les lois lisent la variation que joue la piste (motif.depart), et comptent ses pas depuis le premier de sa boucle ; ce
// qui sort d'ici (les opérations, « notes », « ote ») nomme les pas écrits, de 0 à 63.
import { borner, reglage, type IdReglage } from '../../gen/registre';
import { longueurDuFut, longueurDuMotif } from '../futs/longueur';
import type { Operation } from '../operations';
import { sorteDe } from '../pistes';
import {
  estUnKit,
  PAS_VIDE,
  rangDeFrappe,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
  type Sorte,
} from '../projet';
import { enTour, pasEcrit, tourDe, variationDeLaPiste } from '../variations';
import { degreDeLaNote, gammeDuMorceau, mod, noteDuDegre, type Gamme } from './gamme';
import { calmeParmi, GRAVE, lesCalmes, poidsPour, type Monde, type Note } from './lois';

/** Ce que dure un pas de chaque motif.division, en impulsions (24 par noire). */
const DIVISIONS = [24, 12, 8, 6, 3] as const;
export const DOUBLE_CROCHE = 3;
export const NOIRE = 24;
export const MESURE = 4 * NOIRE;
/** La force des lois est de 1 pour « fort », 100 dans le projet. */
const FORT = 100;
/** Une mélodie écrite sous cette note est une basse. */
const SOUS = 52;

/** Les degrés de « pas.degre » (R, 3, 5, 7, 8, 5b) dans ceux de la gamme, depuis la fondamentale de l'accord. */
const DEGRES_DE_BASSE = [0, 2, 4, 6, 7, -3] as const;

/** Ce qui donne sa hauteur à un pas : sa note, son degré dans l'accord, ou l'accord seul. */
export type Hauteur = 'note' | 'degre' | 'accord';

/** Une piste d'instrument, lue pour les lois. */
export interface Ligne {
  readonly tranche: number;
  readonly piste: Piste;
  readonly role: Sorte;
  readonly hauteur: Hauteur;
  readonly gamme: Gamme;
  /** Ses soixante-quatre pas, dans l'ordre où sa boucle les lit, et la variation d'où elle part. */
  readonly pas: readonly Pas[];
  readonly variation: number;
  /** La longueur de son motif, en pas, et ce que dure un pas, en impulsions. */
  readonly n: number;
  readonly parPas: number;
  /** Dans l'ordre. Une durée s'arrête à la note d'après : c'est la place que les lois ont. */
  readonly notes: readonly Note[];
  readonly monde: Monde;
}

const lire = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
export const joue = (p: Pas): boolean => lire(p, 'pas.actif') !== 0;
const estVerrouille = (p: Pas): boolean => Object.keys(p.verrous).length > 0;

/** Ce qui s'ajoute à la note écrite pour faire celle qu'on entend. */
const plusDe = (piste: Piste): number =>
  12 * valeurParmi(piste.motif, reglage('motif.octave')) + valeurParmi(piste.motif, reglage('motif.transposition'));

export const parPasDe = (piste: Piste): number => DIVISIONS[valeurParmi(piste.motif, reglage('motif.division'))] ?? 6;

/** La note qu'on entend à ce pas d'une piste qui écrit ses notes. */
export const noteEntendue = ({ piste, pas }: Ligne, rang: number): number =>
  lire(pas[rang] ?? PAS_VIDE, 'pas.note') + plusDe(piste);

/** Le degré de basse le plus proche. */
function calmeDeBasse(d: number): number {
  const degres = DEGRES_DE_BASSE.map((x) => GRAVE + x);
  return degres.reduce((m, x) => {
    const [ecart, mieux] = [Math.abs(x - d), Math.abs(m - d)];
    return ecart < mieux || (ecart === mieux && x > m) ? x : m;
  });
}

function degreEcrit(g: Gamme, hauteur: Hauteur, piste: Piste, pas: Pas): Pick<Note, 'd' | 'dehors'> {
  if (hauteur === 'accord') return { d: 0 };
  if (hauteur === 'degre') return { d: GRAVE + (DEGRES_DE_BASSE[lire(pas, 'pas.degre')] ?? 0) };
  const { d, dehors } = degreDeLaNote(g, lire(pas, 'pas.note') + plusDe(piste));
  return dehors ? { d, dehors } : { d };
}

/** Une piste qui écrit ses notes en bas du clavier est une basse, même si elle ne suit pas les accords ; sans notes,
 * c'est son son qui le dit. */
function estUneBasse(piste: Piste, notes: readonly number[]): boolean {
  if (notes.length === 0) return piste.son.origine.startsWith('basses/');
  return ([...notes].sort((a, b) => a - b)[Math.floor(notes.length / 2)] ?? 0) < SOUS;
}

/** null : il n'y a pas de piste à cette tranche, ou c'est un kit. */
export function lireLaPiste(p: Projet, tranche: number): Ligne | null {
  const piste = p.pistes[tranche];
  const sorte = sorteDe(p, tranche);
  if (piste === undefined || sorte === null || sorte === 'batterie') return null;
  const gamme = gammeDuMorceau(p);
  const hauteur: Hauteur = sorte === 'melodie' ? 'note' : sorte === 'basse' ? 'degre' : 'accord';
  const n = longueurDuMotif(piste);
  const parPas = parPasDe(piste);
  const variation = variationDeLaPiste(piste);
  const pas = enTour(piste.pas, variation, tourDe(piste));
  const rangs = pas.slice(0, n).flatMap((x, i) => (joue(x) ? [i] : []));
  const notes = rangs.map((rang, i): Note => {
    const x = pas[rang] ?? PAS_VIDE;
    return {
      p: rang,
      ...degreEcrit(gamme, hauteur, piste, x),
      l: Math.min(lire(x, 'pas.duree'), (rangs[i + 1] ?? n) - rang),
      f: lire(x, 'pas.velocite') / FORT,
      de: rang,
    };
  });
  const enBas = rangs.map((r) => lire(pas[r] ?? PAS_VIDE, 'pas.note') + plusDe(piste));
  const role = sorte === 'melodie' && estUneBasse(piste, enBas) ? 'basse' : sorte;
  const monde: Monde = {
    calme: hauteur === 'degre' ? calmeDeBasse : calmeParmi(lesCalmes(gamme.demiTons)),
    poids: poidsPour(parPas),
    depart: role === 'basse' ? GRAVE : 0,
  };
  return { tranche, piste, role, hauteur, gamme, pas, variation, n, parPas, notes, monde };
}

// --- Le retour -----------------------------------------------------------------------------------------------------

/** Une note qu'une proposition poserait, pour la dessiner en pointillé. */
export interface NoteProposee {
  /** Son pas dans le motif, tel qu'il est écrit : de 0 à 63. */
  readonly pas: number;
  /** En pas. */
  readonly duree: number;
  readonly velocite: number;
  /** Celle qu'on entendrait (60 : C3) ; null : c'est l'accord qui en décide, ou c'est un fût. */
  readonly note: number | null;
  /** Le rang de « pas.degre » ; null : la piste n'écrit pas de degrés. */
  readonly degre: number | null;
  /** Le fût, sur un kit ; null ailleurs. */
  readonly fut: number | null;
}

/** Ce que devient une piste : ses pas après, et ce qui l'en sépare. */
export interface Ecriture {
  readonly operations: readonly Operation[];
  readonly longueur: number;
  /** Les notes neuves, ou qui changent. */
  readonly notes: readonly NoteProposee[];
  /** Les pas écrits dont la note s'en va ou change ; sur un kit, fût × 64 + pas. */
  readonly ote: readonly number[];
}

/** Par octaves, dans le clavier : la note qu'on entend, et celle qu'on écrit. */
function dansLeClavier(note: number, plus: number): number {
  const [bas, haut] = [Math.max(0, plus), Math.min(127, 127 + plus)];
  let x = note;
  while (x > haut) x -= 12;
  while (x < bas) x += 12;
  return x;
}

const rangDeBasse = (d: number): number => Math.max(DEGRES_DE_BASSE.indexOf((calmeDeBasse(d) - GRAVE) as 0), 0);

function hauteurPour({ hauteur, gamme, piste }: Ligne, d: number): Partial<Record<IdReglage, number>> {
  if (hauteur === 'accord') return {};
  if (hauteur === 'degre') return { 'pas.degre': rangDeBasse(d) };
  const plus = plusDe(piste);
  return { 'pas.note': dansLeClavier(noteDuDegre(gamme, d), plus) - plus };
}

const enPas = (l: number): number => borner(reglage('pas.duree'), Math.max(1, Math.round(l)));
const enVelocite = (f: number): number => borner(reglage('pas.velocite'), Math.round(f * FORT));

/** Les changements d'une suite de pas, en opérations : une par suite de pas changés, rien pour les autres. « rang » : l'adresse
 * de chaque pas de la boucle, que suivent « avant » et « apres ». */
function poser(
  tranche: number,
  rang: (k: number) => number,
  avant: readonly Pas[],
  apres: readonly Pas[],
): Operation[] {
  const operations: Operation[] = [];
  for (let i = 0; i < apres.length; i++) {
    if (apres[i] === avant[i]) continue;
    const la = rang(i);
    let fin = i + 1;
    // Une boucle qui passe le dernier pas reprend au premier : deux suites.
    while (fin < apres.length && apres[fin] !== avant[fin] && rang(fin) === la + fin - i) fin++;
    operations.push({ op: 'poser_pas', tranche, rang: la, pas: apres.slice(i, fin) });
    i = fin - 1;
  }
  return operations;
}

export const reglerLeMotif = (tranche: number, id: IdReglage, valeur: number): Operation => ({
  op: 'regler',
  adresse: { tranche, rang: 0, id },
  valeur,
});

/**
 * Écrit cette ligne à la place de celle de la piste.
 * @param vers toutes ses notes après, celles qui restent comprises
 * @param longueur celle du motif après ; ce qui dort au-delà y reste
 * @param neuve tout est neuf : ce que portaient les pas d'avant s'en va avec eux
 */
export function ecrireLaLigne(
  l: Ligne,
  vers: readonly Note[],
  { longueur = l.n, neuve = false }: { readonly longueur?: number; readonly neuve?: boolean } = {},
): Ecriture {
  const { tranche, variation, n } = l;
  const tour = tourDe(l.piste);
  const avant = l.pas;
  const lues = new Map(l.notes.map((q) => [q.p, q]));
  // Un pas ne porte qu'une note.
  const parPas = new Map(vers.filter((q) => q.p >= 0 && q.p < longueur).map((q) => [q.p, q]));

  const avecNote = (q: Note): Pas => {
    const [source, lue] = [avant[q.de ?? -1], lues.get(q.de ?? -1)];
    if (source === undefined || lue === undefined) {
      const porte = neuve ? {} : (avant[q.p]?.verrous ?? {});
      const reglages = {
        'pas.actif': 1,
        ...hauteurPour(l, q.d),
        'pas.velocite': enVelocite(q.f),
        'pas.duree': enPas(q.l),
      };
      return { reglages, verrous: porte };
    }
    const surPlace = q.p === q.de;
    // Hors de la gamme : elle reste où elle est ; redite ailleurs, elle y entre.
    const change = surPlace ? q.d !== lue.d && lue.dehors !== true : q.d !== lue.d || lue.dehors === true;
    const duree = Math.min(
      q.l === lue.l ? lire(source, 'pas.duree') : enPas(q.l),
      surPlace ? Infinity : longueur - q.p,
    );
    const plus = {
      ...(change ? hauteurPour(l, q.d) : {}),
      ...(q.f === lue.f ? {} : { 'pas.velocite': enVelocite(q.f) }),
      ...(duree === lire(source, 'pas.duree') ? {} : { 'pas.duree': duree }),
    };
    if (Object.keys(plus).length === 0) return source;
    return { ...source, reglages: { ...source.reglages, ...plus } };
  };

  const apres = avant.slice(0, Math.max(longueur, 0)).map((la, k): Pas => {
    const q = parPas.get(k);
    if (q !== undefined) return avecNote(q);
    if (neuve) return PAS_VIDE;
    // Un pas qui n'avait pas de note garde ses verrous ; un pas qui s'ouvre redit ceux de la première fois.
    if (k < n) return joue(la) ? PAS_VIDE : la;
    const premier = avant[mod(k, n)] ?? PAS_VIDE;
    return !joue(premier) && estVerrouille(premier) ? premier : PAS_VIDE;
  });

  const changes = apres.flatMap((x, k) => (x === avant[k] && k < n ? [] : [k]));
  return {
    operations: [
      ...(longueur === n ? [] : [reglerLeMotif(tranche, 'motif.longueur', longueur)]),
      ...poser(tranche, (k) => pasEcrit(variation, k, tour), avant.slice(0, apres.length), apres),
    ],
    longueur,
    notes: changes.flatMap((k) => (joue(apres[k] ?? PAS_VIDE) ? [montrer(l, k, apres[k] ?? PAS_VIDE)] : [])),
    ote: changes.filter((k) => k < n && lues.has(k)).map((k) => pasEcrit(variation, k, tour)),
  };
}

function montrer({ hauteur, piste, variation }: Ligne, k: number, x: Pas): NoteProposee {
  return {
    pas: pasEcrit(variation, k, tourDe(piste)),
    duree: lire(x, 'pas.duree'),
    velocite: lire(x, 'pas.velocite'),
    note: hauteur === 'note' ? lire(x, 'pas.note') + plusDe(piste) : null,
    degre: hauteur === 'degre' ? lire(x, 'pas.degre') : null,
    fut: null,
  };
}

// --- Un kit --------------------------------------------------------------------------------------------------------

const [FRAPPE, FORCE] = ['frappe.actif', 'frappe.velocite'] as const;
const FORCE_MAX = 9;

/** Un kit, lu comme la maquette l'écrit : une ligne par fût, aussi longue que lui, un point ou sa force de 1 à 9. */
export interface Rythme {
  readonly tranche: number;
  readonly piste: Piste;
  readonly parPas: number;
  /** La variation d'où partent ses boucles. */
  readonly variation: number;
  readonly coups: readonly string[];
}

export function lireLeKit(p: Projet, tranche: number): Rythme | null {
  const piste = p.pistes[tranche];
  if (piste === undefined || !estUnKit(tranche, piste)) return null;
  const signe = (x: Pas): string => {
    const force = Math.round((lire(x, FORCE) / FORT) * FORCE_MAX);
    return lire(x, FRAPPE) === 0 ? '.' : String(Math.min(Math.max(force, 1), FORCE_MAX));
  };
  const variation = variationDeLaPiste(piste);
  const coups = piste.futs.map((f, rang) =>
    enTour(f.frappes, variation, tourDe(piste, rang)).slice(0, longueurDuFut(piste, rang)).map(signe).join(''),
  );
  return { tranche, piste, parPas: parPasDe(piste), variation, coups };
}

/** Écrit ces lignes à la place de celles du kit : seules changent les frappes dont le signe change ; « neuve » : toutes,
 * et ce qu'elles portaient s'en va. */
export function ecrireLesCoups(
  { tranche, piste, variation, coups }: Rythme,
  vers: readonly string[],
  neuve = false,
): Ecriture {
  const operations: Operation[] = [];
  const notes: NoteProposee[] = [];
  const ote: number[] = [];
  piste.futs.forEach((sien, fut) => {
    const tour = tourDe(piste, fut);
    const frappes = enTour(sien.frappes, variation, tour);
    const [la, ligne] = [coups[fut] ?? '', vers[fut] ?? ''];
    const apres = frappes.slice(0, ligne.length).map((x, k): Pas => {
      const signe = ligne[k] ?? '.';
      if (!neuve && signe === la[k]) return x;
      const [avant, velocite] = [la[k] ?? '.', Math.round((Number(signe) / FORCE_MAX) * FORT)];
      if (avant !== '.') ote.push(rangDeFrappe(fut, pasEcrit(variation, k, tour)));
      if (signe === '.') return PAS_VIDE;
      notes.push({ pas: pasEcrit(variation, k, tour), duree: 1, velocite, note: null, degre: null, fut });
      const verrous = neuve || avant !== '.' ? {} : x.verrous;
      return { reglages: { [FRAPPE]: 1, [FORCE]: velocite }, verrous };
    });
    operations.push(
      ...poser(tranche, (k) => rangDeFrappe(fut, pasEcrit(variation, k, tour)), frappes.slice(0, apres.length), apres),
    );
  });
  return { operations, longueur: longueurDuMotif(piste), notes, ote };
}
