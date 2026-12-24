// La hauteur du panneau : la carte du son ne défile pas et ne doit rien couper, alors que la zone va de 486 (une
// fenêtre basse) à 761 (le 27 pouces) et que ce qu'il montre va de trois rangées (la batterie) à huit (l'arpège
// sous un pas). Il se resserre en quatre degrés : le premier est celui des planches, le dernier celui d'un pas à
// trois verrous dans la plus petite fenêtre. Des nombres seulement : la largeur
// vient de modes.taille.panneauDuSon, la hauteur de la zone de modes.taille.zones.son.

/** Ce qu'un degré donne à chaque chose, en pixels. */
export interface Degre {
  /** La marge du haut et du bas de la carte. */
  readonly marge: number;
  /** L'écart entre deux blocs. */
  readonly ecart: number;
  /** La rangée du titre « Le son ». */
  readonly entete: number;
  /** Le carré du dessin du son, et l'écart sous lui. */
  readonly tuile: number;
  readonly interieur: number;
  readonly bouton: number;
  /** Le diamètre d'une macro. */
  readonly molette: number;
  /** La marge du haut et du bas des macros, et l'écart entre les deux rangées. */
  readonly haut: number;
  readonly bas: number;
  readonly rangees: number;
  /** Une rangée de réglage, et le choix qu'elle porte. */
  readonly ligne: number;
  readonly choix: number;
}

/** La taille des molettes sur les planches : 52, 56 à partir de 348 de large, 62 dans une grande fenêtre. */
export const moletteDesPlanches = (largeur: number, grande: boolean): number => (grande ? 62 : largeur > 320 ? 56 : 52);

export function degres(largeur: number, grande: boolean): readonly Degre[] {
  const tuile = grande ? 64 : 56;
  const molette = moletteDesPlanches(largeur, grande);
  const planche: Degre = {
    marge: 16,
    ecart: 14,
    entete: 24,
    tuile,
    interieur: 10,
    bouton: 28,
    molette,
    haut: 10,
    bas: 8,
    rangees: 12,
    ligne: 34,
    choix: 30,
  };
  return [
    planche,
    { ...planche, marge: 12, ecart: 10, haut: 6, bas: 6, rangees: 8, ligne: 30, choix: 28 },
    {
      marge: 10,
      ecart: 8,
      entete: 20,
      tuile: 44,
      interieur: 8,
      bouton: 26,
      molette: 44,
      haut: 4,
      bas: 4,
      rangees: 6,
      ligne: 28,
      choix: 26,
    },
    {
      marge: 8,
      ecart: 6,
      entete: 20,
      tuile: 40,
      interieur: 6,
      bouton: 24,
      molette: 40,
      haut: 4,
      bas: 4,
      rangees: 4,
      ligne: 26,
      choix: 24,
    },
  ];
}

/** Le titre d'un bloc (« Le pas »), et ce qui le sépare de sa première rangée. */
const TITRE = 15;
const SOUS_LE_TITRE = 6;
/** Au-dessus des macros, ce que demande l'étiquette posée sur leur bord. */
const SOUS_L_ETIQUETTE = 10;
/** Une molette : son diamètre, son nom, sa valeur. */
const DIT = 32;

/** La hauteur d'un bloc de « n » rangées, à 2 l'une de l'autre. */
const bloc = (d: Degre, n: number): number => TITRE + SOUS_LE_TITRE + n * d.ligne + (n - 1) * 2;

/** Ce que prend le panneau à ce degré avec ces blocs sous les macros (le nombre de rangées de chacun). */
export function hauteur(d: Degre, blocs: readonly number[]): number {
  const son = d.tuile + d.interieur + d.bouton;
  const macros = d.haut + d.bas + 2 * (d.molette + DIT) + d.rangees;
  // Sous les macros, chaque bloc a son filet.
  const dessous = blocs.reduce((h, n) => h + d.ecart + 1 + d.ecart + bloc(d, n), 0);
  return 2 * d.marge + d.entete + d.ecart + son + d.ecart + macros + dessous;
}

export interface Disposition {
  readonly degre: Degre;
  /** Le pas tenu et le motif tiennent ensemble. */
  readonly lesDeux: boolean;
}

/**
 * Ce que le panneau montre et de quel degré. « pas » : les rangées du pas tenu (null : aucun), « motif » celles du
 * motif. Une grande fenêtre montre le pas au-dessus du motif tant qu'ils tiennent tous deux ; sinon, et dans les
 * autres, le pas prend la place du motif. Quand rien ne tient, le degré le plus serré : les verrous défilent.
 * « repere » : les macros portent l'étiquette du MiniLab, qui ne doit pas couvrir leurs numéros.
 */
export function disposer(
  place: number,
  largeur: number,
  grande: boolean,
  pas: number | null,
  motif: number,
  repere = false,
): Disposition {
  const l = degres(largeur, grande).map((d) => (repere ? { ...d, haut: Math.max(d.haut, SOUS_L_ETIQUETTE) } : d));
  const tient = (blocs: readonly number[]): Degre | undefined => l.find((d) => hauteur(d, blocs) <= place);
  if (pas !== null && grande) {
    const d = tient([pas, motif]);
    if (d !== undefined) return { degre: d, lesDeux: true };
  }
  return { degre: tient([pas ?? motif]) ?? (l[l.length - 1] as Degre), lesDeux: false };
}
