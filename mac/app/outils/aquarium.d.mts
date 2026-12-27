import type { Plugin } from 'vite';

/** Les dessins du Pupitre lisent « ../morceau » : hors de l'app, ce qu'on leur a donné (lecture.ts). */
export const lecture: Plugin;
/** La page de l'iPad, en un seul fichier ; « demo » : elle joue toute seule. */
export function aquarium(options?: { readonly demo?: boolean }): Promise<string>;
