// Les teintes des cinq fûts que la DS ne coupe pas à part (Ouvert, Clap, Tom, Perc, Ride) : TEINTES_FUTS de
// outils/maquettes_grille.py, qu'aucune feuille de teintes n'a. Ici elles se font de teintes qui existent, à quelques
// unités près : ni couleur en dur, ni feuille commune à modifier. Les trois premiers fûts et les pistes ont les leurs
// (lieux/jouer/colonnes.ts).

/** Par rang de colonne (8 à 12). */
export const TEINTES_EN_PLUS: Readonly<Partial<Record<number, string>>> = {
  8: 'color-mix(in srgb, var(--kick) 74%, var(--encre_note))',
  9: 'color-mix(in srgb, var(--charley) 54%, var(--caisse))',
  10: 'color-mix(in srgb, var(--kick) 78%, var(--encre))',
  11: 'color-mix(in srgb, var(--kick) 63%, var(--charley))',
  12: 'color-mix(in srgb, var(--charley) 88%, var(--facade))',
};
