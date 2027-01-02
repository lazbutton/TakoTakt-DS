// Les variations d'une piste (S510, S730, S831). Ses deux cent cinquante-six pas en font seize, A à P, de seize pas chacune :
// une mesure à la double croche. Rien ne les sépare dans le projet : ce sont les pas d'un seul motif, et les frappes de chaque fût d'un kit.
//
// Celle que joue la piste est l'endroit où sa boucle commence à lire (motif.depart). La longueur reste celle du motif :
// seize pas depuis C jouent C, trente-deux jouent C et D. Une boucle de soixante-quatre pas au plus tourne dans les quatre
// lettres où elle commence, A à D, E à H, I à L ou M à P : trente-deux pas depuis D jouent D et A, comme avant qu'il y ait E ;
// depuis H, H et E. Plus longue, elle tourne dans les huit où elle commence, A à H ou I à P. Elle n'en a jamais plus : un bras
// garde ainsi seize motifs d'une mesure, huit de deux, quatre de quatre ou deux de huit. Une scène peut en dire une autre, et une main une autre encore (le message piste_variation,
// qui n'est pas au projet : « variations », la télémétrie, dit laquelle s'entend et laquelle attend).
//
// La même loi est dans le moteur (Sequenceur::variation_a, Morceau::tour_de et pas_ecrit, moteur/src/sequence/).
import { NOMBRES, reglage, reglageNomme, TRANCHES, type IdReglage } from '../gen/registre';
import { longueurDuFut, longueurDuMotif } from './futs/longueur';
import { auMorceau, PAS_PAR_MOITIE, PAS_PAR_TOUR, valeurDe, valeurParmi, type Piste, type Projet } from './projet';

export const PAS_PAR_VARIATION = 16;
export const VARIATIONS_PAR_PISTE = NOMBRES.pas / PAS_PAR_VARIATION;
/** « piste_variation » avec elle : la piste revient à ce que dit sa scène. */
export const VARIATION_DE_LA_SCENE = 255;

/** Ce qu'une case de scène fait d'une piste, lancée pour elle seule (piste_case) : une lettre, de 0 à 15, et elle joue ;
 * rien, et elle se tait ; null : ce que dit sa scène. */
export type Case = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 'rien' | null;
/** Les messages disaient déjà le silence, et la scène, à la suite de A à D : E à P viennent après. */
const SILENCE_DIT = 4;
const SCENE_DITE = 5;
/** Une case, telle que la porte le message « piste_case ». */
export const codeDeLaCase = (quoi: Case): number =>
  quoi === null ? VARIATION_DE_LA_SCENE : quoi === 'rien' ? SILENCE_DIT : quoi < SILENCE_DIT ? quoi : quoi + 1;
/** Celle que dit le message « cases » ; undefined : aucune n'attend. */
export function caseQuiAttend(code: number): Case | undefined {
  if (code === SILENCE_DIT) return 'rien';
  if (code === SCENE_DITE) return null;
  const lettre = code < SILENCE_DIT ? code : code - 2;
  return lettre < VARIATIONS_PAR_PISTE ? (lettre as Case) : undefined;
}

/** Celle que dit la piste elle-même, de 0 à 15 : A à P. */
export const variationDeLaPiste = (piste: Piste): number => valeurParmi(piste.motif, reglage('motif.depart'));

/** Le réglage par lequel une scène dit quelle variation joue cette piste (0 : celle de la piste ; 1 à 16 : A à P) ; null :
 * ce n'est pas une piste. */
export function variationDeScene(tranche: number): IdReglage | null {
  const id = TRANCHES.find((t) => t.n === tranche && t.sorte === 'piste')?.id;
  return id === undefined ? null : (reglageNomme(`scene.variation_${id}`)?.id ?? null);
}

/** Celle que joue la piste dans cette scène, tant qu'aucune n'est lancée à la main ; sans scène, la sienne. */
export function variationJouee(p: Projet, tranche: number, scene: number | null): number {
  const piste = p.pistes[tranche];
  if (piste === undefined) return 0;
  const id = scene === null ? null : variationDeScene(tranche);
  const dite = id === null || scene === null ? 0 : valeurDe(p, auMorceau(id, scene));
  return dite > 0 ? dite - 1 : variationDeLaPiste(piste);
}

/** Les pas dans lesquels tourne une boucle de cette longueur : quatre lettres, ou huit. */
export const tourPour = (longueur: number): number => (longueur > PAS_PAR_MOITIE ? PAS_PAR_TOUR : PAS_PAR_MOITIE);
/** Ceux où tourne la boucle d'une piste, ou celle d'un de ses fûts : la plus longue des deux, la sienne ou son motif, le dit. */
export const tourDe = (piste: Piste, fut?: number): number =>
  tourPour(Math.max(longueurDuMotif(piste), fut === undefined ? 0 : longueurDuFut(piste, fut)));

/** Le pas écrit (0 à 255) que lit la boucle à son pas k ; « tour » : tourDe. */
export function pasEcrit(variation: number, k: number, tour = PAS_PAR_MOITIE): number {
  const de = variation * PAS_PAR_VARIATION;
  return de - (de % tour) + (((de % tour) + k) % tour);
}

/** La place du pas écrit dans la boucle (l'inverse de pasEcrit) ; null : elle ne le lit pas. */
export function rangEnTour(variation: number, ecrit: number, tour = PAS_PAR_MOITIE): number | null {
  const de = variation * PAS_PAR_VARIATION;
  const debut = de - (de % tour);
  return ecrit < debut || ecrit >= debut + tour ? null : (ecrit - de + tour) % tour;
}

/** Les pas d'une rangée, dans l'ordre où la boucle les lit ; « tour » : tourDe. */
export function enTour<T>(pas: readonly T[], variation: number, tour = PAS_PAR_MOITIE): readonly T[] {
  if (variation === 0 && pas.length <= tour) return pas;
  const de = variation * PAS_PAR_VARIATION;
  const moitie = de - (de % tour);
  return [...pas.slice(de, moitie + tour), ...pas.slice(moitie, de)];
}
