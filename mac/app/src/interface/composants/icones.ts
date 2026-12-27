// Les icônes : 16 × 16, au trait de 1,6, dessinées pour le projet. Ce sont celles d'ICONES dans
// outils/maquettes_mac_base.py (un essai compare les deux) ; aucune bibliothèque d'icônes.

/** Une forme : un tracé, un rond (x, y, rayon) ou un rectangle (x, y, largeur, hauteur, arrondi). */
export type Forme = (
  | { readonly d: string }
  | { readonly rond: readonly [number, number, number] }
  | { readonly rect: readonly [number, number, number, number, number] }
) & {
  /** pleine : remplie, sans trait ; remplie : remplie, avec son trait. */
  readonly plein?: 'pleine' | 'remplie';
  readonly trait?: number;
};

export const ICONES = {
  lecture: [{ d: 'M4.5 2.6v10.8L13 8z', plein: 'pleine' }],
  arret: [{ rect: [3.5, 3.5, 9, 9, 1.5], plein: 'pleine' }],
  rec: [{ rond: [8, 8, 4.5], plein: 'pleine' }],
  gauche: [{ d: 'M10 3.5 5.5 8l4.5 4.5' }],
  droite: [{ d: 'M6 3.5 10.500 8 6 12.500' }],
  bas: [{ d: 'M4 6.250 8 10.250l4-4' }],
  plus: [{ d: 'M8 3.500v9M3.500 8h9' }],
  croix: [{ d: 'M4.500 4.500l7 7M11.500 4.500l-7 7' }],
  annuler: [{ d: 'M5.500 3 2.800 5.800l2.700 2.700M3 5.800h6.200a3.600 3.600 0 0 1 0 7.200H6.500' }],
  refaire: [{ d: 'M10.500 3l2.700 2.800-2.700 2.700M13 5.800H6.800a3.600 3.600 0 0 0 0 7.200h2.700' }],
  de: [
    { rect: [2.5, 2.5, 11, 11, 2.5] },
    { rond: [5.7, 5.7, 1], plein: 'pleine' },
    { rond: [10.3, 10.3, 1], plein: 'pleine' },
    { rond: [10.3, 5.7, 1], plein: 'pleine' },
    { rond: [5.7, 10.3, 1], plein: 'pleine' },
  ],
  garder: [{ d: 'M8 2.500v7M5 6.800 8 9.800l3-3M2.800 10.500v2.700h10.400v-2.700' }],
  sortir: [{ d: 'M8 9.500v-7M5 5.200 8 2.200l3 3M2.800 10.500v2.700h10.400v-2.700' }],
  casque: [
    { d: 'M2.800 10.500V8.200a5.200 5.200 0 0 1 10.400 0v2.300' },
    { rect: [2, 9, 3, 4.5, 1.2], plein: 'pleine' },
    { rect: [11, 9, 3, 4.5, 1.2], plein: 'pleine' },
  ],
  son: [
    { d: 'M2.500 6.200v3.600h2.300L8 12.600V3.400L4.800 6.200z', plein: 'remplie' },
    { d: 'M10.500 5.800a3.200 3.200 0 0 1 0 4.400M12.300 4a5.700 5.700 0 0 1 0 8' },
  ],
  coupe: [
    { d: 'M2.500 6.200v3.600h2.300L8 12.600V3.400L4.800 6.200z', plein: 'remplie' },
    { d: 'M10.700 6l3.600 4M14.300 6l-3.600 4' },
  ],
  chercher: [{ rond: [7, 7, 4.2] }, { d: 'M10.200 10.200l3.300 3.300' }],
  etoile: [{ d: 'M8 2.300l1.700 3.600 3.900.5-2.900 2.700.8 3.900L8 11.100 4.500 13l.8-3.900L2.400 6.400l3.900-.5z' }],
  etoile_pleine: [
    {
      d: 'M8 2.300l1.700 3.600 3.900.5-2.900 2.700.8 3.900L8 11.100 4.500 13l.8-3.900L2.400 6.400l3.900-.5z',
      plein: 'remplie',
    },
  ],
  poignee: [
    { rond: [6, 4, 1.1], plein: 'pleine' },
    { rond: [10, 4, 1.1], plein: 'pleine' },
    { rond: [6, 8, 1.1], plein: 'pleine' },
    { rond: [10, 8, 1.1], plein: 'pleine' },
    { rond: [6, 12, 1.1], plein: 'pleine' },
    { rond: [10, 12, 1.1], plein: 'pleine' },
  ],
  carte: [{ d: 'M4 2.500h5.500L13 6v7.500H4z' }, { d: 'M6.500 2.700v2.500M8.700 2.700v2.500' }],
  console: [
    { rect: [2.5, 1.8, 11, 5.7, 1.4] },
    { rect: [2.5, 8.7, 11, 5.5, 1.4] },
    { d: 'M5.500 4.600h5M5.500 11.400h5', trait: 1.2 },
  ],
  dossier: [
    { d: 'M2.300 4.200c0-.6.400-1 1-1h3l1.400 1.500h5c.600 0 1 .4 1 1v6.100c0 .6-.4 1-1 1H3.300c-.6 0-1-.4-1-1z' },
  ],
  cadenas: [{ rect: [3.5, 7, 9, 6.5, 1.5], plein: 'remplie' }, { d: 'M5.500 7V5.200a2.500 2.500 0 0 1 5 0V7' }],
  coche: [{ d: 'M3.500 8.500l3 3 6-7' }],
  curseurs: [
    { d: 'M3 4.500h10M3 11.500h10' },
    { rond: [6, 4.5, 1.7], plein: 'remplie' },
    { rond: [10, 11.5, 1.7], plein: 'remplie' },
  ],
  crayon: [{ d: 'M3 13l.7-3L10.500 3.200l2.300 2.300L6 12.300z' }],
  aimant: [{ d: 'M4 2.500v5.700a4 4 0 0 0 8 0V2.500M4 5h2.600M9.400 5H12' }],
} as const satisfies Readonly<Record<string, readonly Forme[]>>;

export type NomIcone = keyof typeof ICONES;
