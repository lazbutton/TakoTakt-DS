// Une pièce de COMPOSE : la pieuvre, la console, la carte, les accords, la ligne, l'éditeur, le son, la banque, les mesures,
// le fil. Elle se pose seule, dans son dossier, et la page la trouve à la construction ; rien à inscrire nulle part :
//
//   bureau/compose/<nom>/piece.ts
//     export const piece: Piece = {
//       zones: (C) => [{ nom: 'la carte', ...C.carte, dessiner(X, l, h) { … } }],
//     };
//
// Où elle va est dans C (place.ts) ; ce qui n'a pas sa place en ce moment y vaut null, et elle rend alors []. Ce qu'on montre
// est dans `compose` (etat.svelte.ts), ce qui joue dans `lecture` (lecture.svelte.ts). Une zone se découpe, se dessine et se
// touche comme partout (../page.ts). Une pièce qui manque laisse sa place vide.
import type { Zone } from '../page';
import type { PlaceDeCompose } from './place';

export interface Piece {
  /** Ne lit que ce qui change les places : ce qu'elle lit d'autre la rangerait à chaque fois. */
  zones(C: PlaceDeCompose): readonly Zone[];
  /** Une touche du clavier, avant la page ; vrai : elle est prise. */
  touche?(e: KeyboardEvent): boolean;
}

/** Dans cet ordre : pour le clavier aussi, la première qui la prend l'a. */
export const PIECES = [
  'banque',
  'son',
  'accords',
  'editeur',
  'ligne',
  'carte',
  'console',
  'poulpe',
  'mesures',
  'fil',
] as const;
export type NomDePiece = (typeof PIECES)[number];
