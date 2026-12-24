// La hauteur de la zone du live : quelle carte « En ce moment » y tient, et la course des faders. Les deux hauteurs
// sont celles des cartes importées, mesurées à l'écran (essais/app/compo-live.test.ts vérifie que rien ne dépasse).

/** L'écart entre les cartes, comme dans la colonne de droite de Jouer. */
export const ECART = 12;
/** La carte de Jouer, en entier. */
const CARTE = 252;
/** Le panneau du live, sans la course de ses faders. */
const PANNEAU = 222;
/** La carte courte de Jouer complet et le choix du départ sous elle. */
const COURTE = 143 + ECART + 30;
/** Sous cette course, un fader ne se dose plus ; la zone prend alors la carte courte. */
const COURSE_MINIMALE = 72;

export function placer(hauteur: number): { courte: boolean; fader: number } {
  const reste = hauteur - CARTE - ECART - PANNEAU;
  const courte = reste < COURSE_MINIMALE;
  const fader = courte ? hauteur - COURTE - ECART - PANNEAU : reste;
  return { courte, fader: Math.min(Math.max(fader, 48), 260) };
}
