// Les sections d'un morceau (S801) : une section est une scène, par son rang. Ce qu'un bras y joue est un motif : une ou
// plusieurs lettres de suite (variations.ts), une phrase de deux mesures en occupe deux. Ici, les règles, sans écran.
//
// Contrat posé : tout se lit ; « chezElle » rend le motif partagé (« avec »), « allongerLeBras » dit qu'il n'y a pas la place,
// tant que leurs lois ne sont pas écrites.
import { NOMBRES, type IdReglage } from '../gen/registre';
import type { Operation } from './operations';
import { longueurDuFut, longueurDuMotif } from './futs/longueur';
import { aUnePiste, reglageDeScene } from './pistes';
import { auMorceau, BATTERIE, valeurDe, type Piste, type Projet } from './projet';
import { PAS_PAR_VARIATION, pasEcrit, tourDe, variationDeScene, variationJouee } from './variations';

export interface Section {
  readonly rang: number;
  /** Celui qu'on lui a donné ; sans nom, « SECTION 3 ». */
  readonly nom: string;
  /** Où elle commence, en mesures depuis le début du morceau. */
  readonly debut: number;
  readonly mesures: number;
}

/** Ce que joue un bras dans une section : sa première lettre, de 0 à 7 ; joue : faux, il s'y tait. */
export interface CaseDuBras {
  readonly joue: boolean;
  readonly depart: number;
}

/** Où écrire. « copie » d'abord, puis « lettre », puis les notes : trois opérations d'un même geste, jamais un ensemble (le
 * moteur apprendrait la lettre avant ses pas). */
export interface ChezElle {
  /** La première lettre où écrire. */
  readonly depart: number;
  /** Son motif, recopié là où personne ne le joue ; null : rien à y recopier. */
  readonly copie: Operation | null;
  /** La section prend cette lettre ; null : elle la joue déjà. */
  readonly lettre: Operation | null;
  /** Plus de place : ces sections changeront aussi. */
  readonly avec: readonly number[];
  /** Les lettres déjà écrites que la copie recouvre : aucune section ne les faisait entendre. */
  readonly recouvre: readonly number[];
}

/** Sous ce tempo, une scène joue à ce tempo (TEMPO_MIN, moteur/src/sequence/morceau.h). */
const TEMPO_MIN = 40;
const TEMPS_PAR_MESURE = 4;
const LES_FUTS = Array.from({ length: NOMBRES.futs }, (_, f) => `scene.fut${f + 1}` as IdReglage);

const nombre = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));
const existe = (p: Projet, section: number): boolean =>
  Number.isInteger(section) && section >= 0 && section < nombre(p);
const rangs = (p: Projet): readonly number[] => Array.from({ length: nombre(p) }, (_, s) => s);
const mesuresDe = (p: Projet, section: number): number => valeurDe(p, auMorceau('scene.cycle', section));
const regler = (id: IdReglage, section: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, section),
  valeur,
});

// --- Lire ----------------------------------------------------------------------------------------------------------

/** Les sections, dans l'ordre où le morceau les joue. */
export function lesSections(p: Projet): readonly Section[] {
  let debut = 0;
  return rangs(p).map((rang) => {
    const mesures = mesuresDe(p, rang);
    const s = { rang, nom: p.morceau.scenes[rang]?.nom || `SECTION ${rang + 1}`, debut, mesures };
    debut += mesures;
    return s;
  });
}

/** La section qui joue à cette mesure du morceau (0 : la première), et la mesure où elle en est ; null : hors du morceau. */
export function sectionA(p: Projet, mesure: number): { readonly rang: number; readonly mesure: number } | null {
  const s = lesSections(p).find((x) => mesure >= x.debut && mesure < x.debut + x.mesures);
  return s === undefined ? null : { rang: s.rang, mesure: mesure - s.debut };
}

/** null : pas de piste là, ou pas de section. La batterie dont la section coupe les huit fûts s'y tait aussi. */
export function caseDuBras(p: Projet, section: number, tranche: number): CaseDuBras | null {
  const id = reglageDeScene(tranche);
  if (id === null || !aUnePiste(p, tranche) || !existe(p, section)) return null;
  const vaut = (x: IdReglage): boolean => valeurDe(p, auMorceau(x, section)) !== 0;
  return {
    joue: vaut(id) && (tranche !== BATTERIE || LES_FUTS.some(vaut)),
    depart: variationJouee(p, tranche, section),
  };
}

/** Ce que lit une boucle : autant de pas, dans ce tour. Un kit en a une par fût. */
interface Rangee {
  readonly fut: number | null;
  readonly pas: number;
  readonly tour: number;
}
const lesRangees = (piste: Piste): readonly Rangee[] =>
  piste.futs.length === 0
    ? [{ fut: null, pas: longueurDuMotif(piste), tour: tourDe(piste) }]
    : piste.futs.map((_, fut) => ({ fut, pas: longueurDuFut(piste, fut), tour: tourDe(piste, fut) }));

/** Les lettres que lisent ces boucles depuis celle-ci : tous les fûts d'un kit ensemble. */
function lettresLues(rangees: readonly Rangee[], depart: number): ReadonlySet<number> {
  const l = new Set<number>();
  for (const { pas, tour } of rangees)
    for (let k = 0; k < pas; k += PAS_PAR_VARIATION) l.add(pasEcrit(depart, k, tour) / PAS_PAR_VARIATION);
  return l;
}

/** Les autres sections où ce bras joue le même motif : au moins une des lettres qu'il lit ici. */
export function quiPartagent(p: Projet, section: number, tranche: number): readonly number[] {
  const [la, piste] = [caseDuBras(p, section, tranche), p.pistes[tranche]];
  if (la === null || piste === undefined) return [];
  const rangees = lesRangees(piste);
  const siennes = lettresLues(rangees, la.depart);
  return rangs(p).filter((s) => {
    const c = s === section ? null : caseDuBras(p, s, tranche);
    return c?.joue === true && [...lettresLues(rangees, c.depart)].some((l) => siennes.has(l));
  });
}

/** Ce que dure cette section, ou tout le morceau : chacune à son tempo. */
export const secondes = (p: Projet, section?: number): number =>
  (section === undefined ? rangs(p) : existe(p, section) ? [section] : []).reduce((n, s) => {
    const sien = valeurDe(p, auMorceau('scene.tempo', s));
    const tempo = sien === 0 ? valeurDe(p, auMorceau('morceau.tempo')) : Math.max(sien, TEMPO_MIN);
    return n + (mesuresDe(p, s) * TEMPS_PAR_MESURE * 60) / tempo;
  }, 0);

// --- Écrire --------------------------------------------------------------------------------------------------------

/** Où écrire ce bras dans cette section, sans que les autres changent. null : rien à faire, son motif est déjà à elle (ou il
 * n'y a pas de piste là). */
export function chezElle(p: Projet, section: number, tranche: number): ChezElle | null {
  const [la, avec] = [caseDuBras(p, section, tranche), quiPartagent(p, section, tranche)];
  return la === null || avec.length === 0 ? null : { depart: la.depart, copie: null, lettre: null, avec, recouvre: [] };
}

/** La phrase de ce bras fait tant de pas, dans toutes ses sections, et chacune garde la sienne. null : pas la place. */
export const allongerLeBras: (p: Projet, tranche: number, pas: number) => Operation | null = () => null;

/** « VERSE », puis « VERSE 2 » ; un nom déjà pris passe au nombre d'après. */
function nomDApres(p: Projet, nom: string): string {
  if (nom === '') return '';
  const pris = new Set(rangs(p).map((s) => p.morceau.scenes[s]?.nom));
  const debut = nom.replace(/\s+\d+$/, '');
  let n = 2;
  while (pris.has(`${debut} ${n}`)) n++;
  return `${debut} ${n}`;
}

/** La même, juste après elle : elle joue les mêmes motifs, jusqu'à ce qu'on y touche. null : seize sections déjà. */
export function dupliquerLaSection(p: Projet, section: number): Operation | null {
  const scene = p.morceau.scenes[section];
  if (scene === undefined || !existe(p, section) || nombre(p) >= NOMBRES.scenes) return null;
  return { op: 'inserer_scene', rang: section + 1, scene: { ...scene, nom: nomDApres(p, scene.nom) } };
}

/** Ce bras se tait dans cette section ; son motif l'y attend. null : il s'y tait déjà. */
export function faireTaire(p: Projet, section: number, tranche: number): Operation | null {
  const id = reglageDeScene(tranche);
  return id === null || caseDuBras(p, section, tranche)?.joue !== true ? null : regler(id, section, 0);
}

/** Il y joue de nouveau ; la batterie, avec ses huit fûts si la section les coupait tous. null : il y joue déjà. */
export function faireJouer(p: Projet, section: number, tranche: number): Operation | null {
  const id = reglageDeScene(tranche);
  if (id === null || caseDuBras(p, section, tranche)?.joue !== false) return null;
  const futs = tranche === BATTERIE && LES_FUTS.every((f) => valeurDe(p, auMorceau(f, section)) === 0);
  const operations = [regler(id, section, 1), ...(futs ? LES_FUTS.map((f) => regler(f, section, 1)) : [])];
  return { op: 'ensemble', nom: 'case', operations };
}

/** Ce bras joue dans « vers » ce qu'il joue dans « de » : la même lettre, les mêmes fûts, ou le silence. Rien ne se recopie :
 * les deux partagent le motif jusqu'à ce qu'on y touche. null : c'est déjà ainsi. */
export function copierLaCase(p: Projet, tranche: number, de: number, vers: number): Operation | null {
  const [ici, la] = [caseDuBras(p, de, tranche), caseDuBras(p, vers, tranche)];
  const [joue, variation] = [reglageDeScene(tranche), variationDeScene(tranche)];
  if (ici === null || la === null || joue === null || variation === null || de === vers) return null;
  if (!ici.joue) return faireTaire(p, vers, tranche);
  const voulus: [IdReglage, number][] = [
    [joue, 1],
    ...(tranche === BATTERIE ? LES_FUTS.map((f): [IdReglage, number] => [f, valeurDe(p, auMorceau(f, de))]) : []),
  ];
  const operations = voulus
    .filter(([id, v]) => valeurDe(p, auMorceau(id, vers)) !== v)
    .map(([id, v]) => regler(id, vers, v));
  if (ici.depart !== la.depart) operations.push(regler(variation, vers, ici.depart + 1));
  return operations.length === 0 ? null : { op: 'ensemble', nom: 'case', operations };
}
