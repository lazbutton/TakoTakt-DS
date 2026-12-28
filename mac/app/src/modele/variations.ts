// Les variations d'une piste (S510). Ses soixante-quatre pas en font quatre, A à D, de seize pas chacune : une mesure à la
// double croche. Rien ne les sépare dans le projet : ce sont les pas d'un seul motif, et les frappes de chaque fût d'un kit.
//
// Celle que joue la piste est l'endroit où sa boucle commence à lire (motif.depart). La longueur reste celle du motif :
// seize pas depuis C jouent C, trente-deux jouent C et D. Passé le dernier pas, la lecture reprend au premier : trente-deux
// pas depuis D jouent D et A. Une scène peut en dire une autre, et une main une autre encore (le message piste_variation,
// qui n'est pas au projet : « variations », la télémétrie, dit laquelle s'entend et laquelle attend).
//
// La même loi est dans le moteur (Sequenceur::variation_a et pas_ecrit, moteur/src/sequence/).
import { NOMBRES, reglage, reglageNomme, TRANCHES, type IdReglage } from '../gen/registre';
import { auMorceau, valeurDe, valeurParmi, type Piste, type Projet } from './projet';

export const PAS_PAR_VARIATION = 16;
export const VARIATIONS_PAR_PISTE = NOMBRES.pas / PAS_PAR_VARIATION;
/** « piste_variation » avec elle : la piste revient à ce que dit sa scène. */
export const VARIATION_DE_LA_SCENE = 255;

/** Ce qu'une case de scène fait d'une piste, lancée pour elle seule (piste_case) : une lettre, de 0 à 3, et elle joue ;
 * rien, et elle se tait ; null : ce que dit sa scène. */
export type Case = 0 | 1 | 2 | 3 | 'rien' | null;
/** Une case, telle que la porte le message. */
export const codeDeLaCase = (quoi: Case): number => (quoi === 'rien' ? VARIATIONS_PAR_PISTE : (quoi ?? VARIATION_DE_LA_SCENE)); // prettier-ignore
/** Celle que dit le message « cases » ; undefined : aucune n'attend. */
export const caseQuiAttend = (code: number): Case | undefined =>
  code === 0 || code === 1 || code === 2 || code === 3
    ? code
    : code === VARIATIONS_PAR_PISTE
      ? 'rien'
      : code === VARIATIONS_PAR_PISTE + 1
        ? null
        : undefined;

/** Celle que dit la piste elle-même, de 0 à 3 : A à D. */
export const variationDeLaPiste = (piste: Piste): number => valeurParmi(piste.motif, reglage('motif.depart'));

/** Le réglage par lequel une scène dit quelle variation joue cette piste (0 : celle de la piste ; 1 à 4 : A à D) ; null :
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

/** Le pas écrit (0 à 63) que lit la boucle à son pas k, de 0 à 63. */
export const pasEcrit = (variation: number, k: number): number => (variation * PAS_PAR_VARIATION + k) % NOMBRES.pas;

/** Les pas d'une rangée, dans l'ordre où la boucle les lit. */
export const enTour = <T>(pas: readonly T[], variation: number): readonly T[] =>
  variation === 0 ? pas : [...pas.slice(variation * PAS_PAR_VARIATION), ...pas.slice(0, variation * PAS_PAR_VARIATION)];
