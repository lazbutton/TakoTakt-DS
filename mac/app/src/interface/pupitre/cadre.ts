// La mini-fenêtre, vue des deux côtés : la page l'ouvre (mini.svelte.ts), l'app la permet et la pose (principal/mini.ts).

/** Son nom, le seul que la page ait le droit d'ouvrir. */
export const MINI = 'mini';
/** Sa largeur en points : la première fois, et au moins. Elle est toujours deux fois moins haute. */
export const LARGEUR = { depart: 448, min: 192 } as const;
/** Ce qui la sépare du bord de l'écran, la première fois. */
export const BORD = 24;
