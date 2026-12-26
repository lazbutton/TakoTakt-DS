// La hauteur du panneau d'un kit : rien n'y défile, et la zone va de 496 (une fenêtre basse) à 761 et plus (le 27 pouces).
// Les mesures sont celles d'outils/maquettes_batterie/ecrans.js (panneauDuSon) ; la carte prend ce qui reste.
export interface Disposition {
  readonly haut: number;
  readonly bas: number;
  readonly ecart: number;
  /** Une molette, et l'écart entre leurs deux rangées. */
  readonly molette: number;
  readonly rangees: number;
  /** Une rangée de réglage, et le choix qu'elle porte. */
  readonly ligne: number;
  readonly choix: number;
  /** Une épingle. */
  readonly epingle: number;
}

export function disposer(hauteur: number, grande: boolean): Disposition {
  if (hauteur < 560) return { haut: 10, bas: 8, ecart: 7, molette: 44, rangees: 5, ligne: 27, choix: 24, epingle: 27 };
  if (hauteur < 680)
    return { haut: 14, bas: 10, ecart: hauteur < 625 ? 8 : 11, molette: hauteur < 625 ? 48 : 52, rangees: 9, ligne: 30, choix: 26, epingle: 32 }; // prettier-ignore
  const molette = grande ? 62 : 52;
  return { haut: 14, bas: 12, ecart: 16, molette, rangees: grande ? 16 : 10, ligne: 32, choix: 28, epingle: 34 };
}
