// Les huit molettes, les mêmes sur tous les sons (mac/PLAN-SIMPLE.md, S200) : leurs noms, dans l'ordre des molettes
// du MiniLab et de l'écran. Ce sont les noms qu'on lit, en anglais comme tout l'écran : ils ne se traduisent pas.
//
// Ce fichier ne dit que les noms. Ce que mène chaque molette (la règle) est à S212 : macros.ts pour les macros
// d'office, fabriquer_sons.cpp et les fichiers de mac/sons/ pour les sons d'usine. Les trois doivent écrire ces noms-ci,
// tels quels : un son « suit la règle » quand ses huit macros les portent dans cet ordre (suitLesHuit).

/** Les huit d'un instrument : la coupure, la résonance, la saturation, le bruit, le vibrato, la longueur, la largeur,
 * l'espace. */
export const HUIT_D_UN_INSTRUMENT = ['Cutoff', 'Reso', 'Drive', 'Noise', 'Vibrato', 'Decay', 'Width', 'Space'] as const;

/** Les huit d'un kit : l'accord, la couleur, la saturation, le bruit, le claquant, le déclin, la largeur, l'espace. Cinq
 * places sont celles d'un instrument (Drive, Noise, Decay, Width, Space). */
export const HUIT_D_UN_KIT = ['Tune', 'Tone', 'Drive', 'Noise', 'Snap', 'Decay', 'Width', 'Space'] as const;

export type NomDesHuit = (typeof HUIT_D_UN_INSTRUMENT)[number] | (typeof HUIT_D_UN_KIT)[number];

/** Les huit noms d'une piste, selon qu'elle joue un kit ou un instrument. */
export const lesHuit = (kit: boolean): readonly NomDesHuit[] => (kit ? HUIT_D_UN_KIT : HUIT_D_UN_INSTRUMENT);

/** Ces macros portent-elles les huit noms de leur sorte, dans l'ordre ? Un son d'avant le plan, ou réassigné en
 * Expert, ne les porte pas : il se montre alors sous ses propres noms. */
export const suitLesHuit = (noms: readonly string[], kit: boolean): boolean => {
  const huit = lesHuit(kit);
  return noms.length === huit.length && huit.every((nom, rang) => noms[rang] === nom);
};
