// Ce que mesurent les tranches, sans écran : la chaîne la plus longue, la course des faders, la place du spectre. Ce
// sont les calculs de tranche2(), tranche_large() et tranche_etroite2() d'outils/maquettes_compo.py, à une différence
// près : leurs chaînes ont toujours deux effets, les nôtres en ont ce que le projet en porte. Elle prend donc sa
// hauteur, au plus long des tranches, pour que faders et spectres restent à la même hauteur d'une tranche à l'autre.
import type { Projet } from '../../../../modele';
import { busDe, placeLibre, posees } from './pieces/chaine';

/** Une pastille d'effet, et l'écart sous elle. */
const PASTILLE = 24;
const ENTRE = 4;
/** La tranche du général : le limiteur est une de ses pastilles. */
const GENERAL = 7;
/** Ce que les planches laissent à la chaîne : deux effets et de quoi en ajouter un. */
const CHAINE = 3 * PASTILLE + 2 * ENTRE;

/** La hauteur de la chaîne la plus longue de ces tranches, son « + » compris quand il reste une place. */
export function laPlusLongue(p: Projet, tranches: readonly number[]): number {
  const n = Math.max(
    0,
    ...tranches.map((t) => {
      const effets = busDe(p, t)?.effets ?? [];
      return posees(effets).length + (placeLibre(effets) === null ? 0 : 1);
    }),
  );
  return n === 0 ? 0 : n * (PASTILLE + ENTRE) - ENTRE;
}

/** Combien de lignes d'une chaîne (une pastille, ou le « + ») tiennent dans cette hauteur. */
export const lignesDans = (hauteur: number): number => Math.floor((hauteur + ENTRE) / (PASTILLE + ENTRE));

/** La hauteur gardée à chaque chaîne : celle de la plus longue, en lignes entières de ce qu'elle peut prendre. */
export const reserver = (chaine: number, max: number): number =>
  Math.min(chaine, Math.max(lignesDans(max), 0) * (PASTILLE + ENTRE) - ENTRE);

/** Sous cette largeur, une tranche n'a pas la place de deux colonnes (le motif, le spectre et les molettes à gauche, le
 * fader à droite) : elle prend la forme du tiroir, en une colonne. La bande le fait dans une fenêtre étroite et haute. */
export const DEUX_COLONNES = 178;

/** Une tranche en une colonne : celle du tiroir. */
export interface TrancheEnColonne {
  readonly course: number;
  readonly lignes: number;
  readonly reserve: number;
}

/** Ce que la chaîne et le fader d'une tranche en colonne se partagent : sa hauteur, moins la marge, le nom, les trois
 * molettes, le pied et les écarts. */
const SANS_LA_CHAINE_NI_LE_FADER = 244;
/** La course du fader : celle de la planche (190), moins ce que la chaîne prend en plus, sans descendre sous 134, ou
 * sous ce qui laisse à la chaîne une ligne dans une tranche basse. */
const [AU_PLUS, AU_MOINS] = [190, 134];

/** « chaine » : la plus longue ; null : les chaînes ne se montrent pas (hors Expert, S214). Le fader prend alors leur
 * place, et l'écart qui les suivait. */
export function mesurerEnColonne(hauteur: number, chaine: number | null): TrancheEnColonne {
  const libre = hauteur - SANS_LA_CHAINE_NI_LE_FADER;
  if (chaine === null) return { course: libre + ECART_DE_LA_CHAINE, lignes: 0, reserve: 0 };
  const course = Math.max(Math.min(AU_MOINS, libre - PASTILLE), Math.min(AU_PLUS, libre - chaine));
  const max = lignesDans(libre - course) * (PASTILLE + ENTRE) - ENTRE;
  return { course, lignes: lignesDans(max), reserve: reserver(chaine, max) };
}

/** L'écart sous la chaîne d'une tranche en colonne (.tranche de Piste.svelte). */
const ECART_DE_LA_CHAINE = 10;

/** Ce qu'un retour ou le général du tiroir porte en plus de sa chaîne et de son fader : la marge, le nom, M et S, la
 * valeur et les écarts. */
const AUTOUR_D_UN_BUS = 122;
/** Les lignes que leur chaîne peut prendre sans passer sur le fader : une chaîne en a huit emplacements. */
export const lignesDuBus = (hauteur: number, course: number): number => lignesDans(hauteur - AUTOUR_D_UN_BUS - course);

/** Une tranche d'une piste dans la bande d'une grande fenêtre. */
export interface TrancheDeBande {
  /** Le motif en petit : sa largeur et sa hauteur. */
  readonly motif: readonly [number, number];
  /** Ce qui reste sous le motif. */
  readonly corps: number;
  /** La course du fader, à droite. */
  readonly fader: number;
  /** La colonne de gauche : ses effets, ses molettes, son spectre. */
  readonly gauche: number;
  /** Les trois molettes côte à côte ; sinon Écho et Réverbe, puis Pano dessous. */
  readonly enLigne: boolean;
  /** La hauteur du spectre ; 0 : il n'a pas la place (70 au moins), et le moteur ne le calcule pas. */
  readonly spectre: number;
  /** La hauteur que la chaîne ne dépasse pas, et celle qu'on lui garde sur toutes les tranches : au plus long des
   * chaînes, pour que les molettes restent à la même hauteur d'une tranche à l'autre. */
  readonly chaine: number;
  readonly reserve: number;
}

/** « chaine » : la plus longue ; null : hors Expert (S214), ni chaîne ni spectre : la tranche n'a que ses commandes. */
export function mesurer(largeur: number, hauteur: number, chaine: number | null): TrancheDeBande {
  const motif = [largeur - 20, hauteur >= 440 ? 56 : 40] as const;
  const corps = hauteur - 24 - 34 - 10 - motif[1] - 12;
  const gauche = largeur - 20 - 58 - 10;
  const enLigne = gauche >= 162;
  const molettes = enLigne ? 66 : 140;
  // Deux écarts de 10 : sous le spectre et sous la chaîne.
  const longue = chaine ?? 0;
  const libre = corps - longue - molettes - 20;
  const spectre = chaine !== null && libre >= 70 ? Math.min(libre, 150) : 0;
  // Sans spectre, les deux effets de la planche se voient toujours en entier, quitte à pousser les molettes de quelques
  // points, comme sur compo/CompoMoyen ; au-delà, ses derniers effets se rangent derrière « +2 ».
  const max = spectre > 0 ? longue : Math.max(CHAINE, corps - molettes - 20);
  return { motif, corps, fader: corps - 26, gauche, enLigne, spectre, chaine: max, reserve: reserver(longue, max) };
}

/** Dans la bande, les retours et le général descendent un peu plus bas que les pistes, comme sur les planches. */
export const BUS_PLUS_HAUTS = 10;
/** Un retour ou le général, dans la bande : ses pastilles (le limiteur et ses effets, trois au plus) et la course de
 * son fader (hf de bande_tranches() pour une pastille), qui donne une ligne à chaque pastille de plus. */
export function mesurerBus(
  p: Projet,
  tranche: number,
  hauteur: number,
  chaine = true,
): { lignes: number; course: number } {
  const pastilles = chaine ? posees(busDe(p, tranche)?.effets ?? []).length + (tranche === GENERAL ? 1 : 0) : 0;
  const lignes = Math.max(1, Math.min(pastilles, 3));
  return { lignes, course: hauteur - BUS_PLUS_HAUTS - 132 - (lignes - 1) * (PASTILLE + ENTRE) };
}

/** Le moteur dit ses niveaux trente fois par seconde : une case de la dernière minute en tient une demie. */
export const NIVEAUX_PAR_CASE = 15;
/** La dernière minute d'intensité : elle se remplit de gauche à droite, puis glisse. « combien » : déjà rangées. */
export const ajouterALaMinute = (
  mesures: readonly (number | null)[],
  combien: number,
  v: number | null,
): readonly (number | null)[] =>
  combien < mesures.length ? mesures.map((x, i) => (i === combien ? v : x)) : [...mesures.slice(1), v];
