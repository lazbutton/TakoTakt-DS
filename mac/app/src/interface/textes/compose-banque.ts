// La banque de COMPOSE (S809) : ce qui s'ajoute aux mots de la banque (bureau-banque.ts). En capitales.
import type { Caractere } from '../../modele';

export const COMPOSE_BANQUE = {
  favoris: 'FAVORITES',
  recents: 'RECENT',
  aucunFavori: 'CLICK A STAR TO FIND IT HERE',
  aucunRecent: 'SOUNDS YOU TAKE SHOW UP HERE',
  /** Les huit mots qu'on allume, dans leur ordre à l'écran. */
  caracteres: {
    sombre: 'DARK',
    brillant: 'BRIGHT',
    doux: 'SOFT',
    sale: 'DIRTY',
    bois: 'WOOD',
    metal: 'METAL',
    large: 'WIDE',
    souffle: 'BREATH',
  } satisfies Record<Caractere, string>,
  /** Ce que dure une note d'une seconde, jusqu'à ce qu'elle se taise. */
  duree: (ms: number): string => `${(ms / 1000).toFixed(1)} S`,
} as const;
