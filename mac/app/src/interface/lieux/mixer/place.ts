// Les mesures de Mixer selon la place : à 1440 × 900 (un lieu de 1408 × 818), celles de la planche. Plus bas, le fader,
// puis le spectre, puis la chaîne se tassent ; plus haut, le fader et la chaîne s'allongent. Des fonctions pures.

/** Ce qu'une tranche a de fixe : ses marges (22), son nom (32), ses molettes (134), son pied (24), ses écarts (48). */
export const FIXE = 260;
export const FADER = 316;
export const SPECTRE = 76;
export const CHAINE = 132;

export interface Tranche {
  readonly fader: number;
  readonly spectre: number;
  readonly chaine: number;
}

/** « hauteur » : celle d'une tranche (794 sur la planche). */
export function placerLaTranche(hauteur: number): Tranche {
  let deficit = Math.max(FIXE + FADER + SPECTRE + CHAINE - hauteur, 0);
  const prendre = (de: number, jusqu: number): number => {
    const p = Math.min(deficit, de - jusqu);
    deficit -= p;
    return de - p;
  };
  let fader = prendre(FADER, 200);
  const spectre = prendre(SPECTRE, 52);
  const chaine = prendre(CHAINE, 92);
  fader = prendre(fader, 120);
  // À la hauteur de la planche, il reste dix pixels de jeu ; au-delà, la moitié va au fader (80 au plus), le reste à la
  // chaîne.
  const plus = Math.max(hauteur - (FIXE + FADER + SPECTRE + CHAINE + 10), 0);
  const auFader = Math.min(Math.floor(plus / 2), 80);
  return { fader: fader + auFader, spectre, chaine: chaine + (plus - auFader) };
}

/** La colonne de droite : le live et la sortie. */
export const largeurDroite = (lieu: number): number => Math.min(Math.max(lieu - 1136 - 12, 250), 300);
/** La hauteur des faders du live : 100 sur la planche ; moins quand le lieu est bas, pour laisser la sortie. */
export const faderDuLive = (hauteur: number): number => (hauteur < 760 ? 72 : 100);
