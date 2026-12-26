// Les icônes de la nouvelle interface : celles d'ICONES dans outils/maquettes_grille_base.py, forme pour forme (un
// essai compare les deux). Les anciennes (../icones.ts) restent à l'ancienne interface.
import type { Forme } from '../icones';

export const ICONES = {
  lecture: [{ d: 'M4.5 2.6v10.8L13 8z', plein: 'pleine' }],
  arret: [{ rect: [3.5, 3.5, 9, 9, 1.5], plein: 'pleine' }],
  rec: [{ rond: [8, 8, 4.5], plein: 'pleine' }],
  gauche: [{ d: 'M10 3.5 5.5 8l4.5 4.5' }],
  droite: [{ d: 'M6 3.5 10.5 8 6 12.5' }],
  bas: [{ d: 'M4 6.25 8 10.25l4-4' }],
  haut: [{ d: 'M4 9.75 8 5.75l4 4' }],
  plus: [{ d: 'M8 3.5v9M3.5 8h9' }],
  moins: [{ d: 'M3.5 8h9' }],
  croix: [{ d: 'M4.5 4.5l7 7M11.5 4.5l-7 7' }],
  annuler: [{ d: 'M5.5 3 2.8 5.8l2.7 2.7M3 5.8h6.2a3.6 3.6 0 0 1 0 7.2H6.5' }],
  refaire: [{ d: 'M10.5 3l2.7 2.8-2.7 2.7M13 5.8H6.8a3.6 3.6 0 0 0 0 7.2h2.7' }],
  de: [
    { rect: [2.5, 2.5, 11, 11, 2.5] },
    { rond: [5.7, 5.7, 1], plein: 'pleine' },
    { rond: [10.3, 10.3, 1], plein: 'pleine' },
    { rond: [10.3, 5.7, 1], plein: 'pleine' },
    { rond: [5.7, 10.3, 1], plein: 'pleine' },
  ],
  sortir: [{ d: 'M8 9.5v-7M5 5.2 8 2.2l3 3M2.8 10.5v2.7h10.4v-2.7' }],
  entrer: [{ d: 'M8 2.5v7M5 6.8 8 9.8l3-3M2.8 10.5v2.7h10.4v-2.7' }],
  casque: [
    { d: 'M2.8 10.5V8.2a5.2 5.2 0 0 1 10.4 0v2.3' },
    { rect: [2, 9, 3, 4.5, 1.2], plein: 'pleine' },
    { rect: [11, 9, 3, 4.5, 1.2], plein: 'pleine' },
  ],
  son: [
    { d: 'M2.5 6.2v3.6h2.3L8 12.6V3.4L4.8 6.2z', plein: 'remplie' },
    { d: 'M10.5 5.8a3.2 3.2 0 0 1 0 4.4M12.3 4a5.7 5.7 0 0 1 0 8' },
  ],
  coupe: [{ d: 'M2.5 6.2v3.6h2.3L8 12.6V3.4L4.8 6.2z', plein: 'remplie' }, { d: 'M10.7 6l3.6 4M14.3 6l-3.6 4' }],
  chercher: [{ rond: [7, 7, 4.2] }, { d: 'M10.2 10.2l3.3 3.3' }],
  etoile: [{ d: 'M8 2.3l1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9L2.4 6.4l3.9-.5z' }],
  carte: [{ d: 'M4 2.5h5.5L13 6v7.5H4z' }, { d: 'M6.5 2.7v2.5M8.7 2.7v2.5' }],
  console: [
    { rect: [2.5, 1.8, 11, 5.7, 1.4] },
    { rect: [2.5, 8.7, 11, 5.5, 1.4] },
    { d: 'M5.5 4.6h5M5.5 11.4h5', trait: 1.2 },
  ],
  dossier: [{ d: 'M2.3 4.2c0-.6.4-1 1-1h3l1.4 1.5h5c.6 0 1 .4 1 1v6.1c0 .6-.4 1-1 1H3.3c-.6 0-1-.4-1-1z' }],
  cadenas: [{ rect: [3.5, 7, 9, 6.5, 1.5], plein: 'remplie' }, { d: 'M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7' }],
  coche: [{ d: 'M3.5 8.5l3 3 6-7' }],
  crayon: [{ d: 'M3 13l.7-3L10.5 3.2l2.3 2.3L6 12.3z' }],
  corbeille: [{ d: 'M3.5 4.5h9M6.5 4.5V3h3v1.5M4.7 4.5l.6 8.5h5.4l.6-8.5' }],
  copier: [
    { rect: [5.5, 5.5, 8, 8, 1.6] },
    { d: 'M10.5 5.5V3.8c0-.7-.6-1.3-1.3-1.3H3.8c-.7 0-1.3.6-1.3 1.3v5.400c0 .7.6 1.3 1.3 1.3h1.7' },
  ],
  grille: [
    { rect: [2.5, 2.5, 4.6, 4.6, 1.1] },
    { rect: [8.9, 2.5, 4.6, 4.6, 1.1] },
    { rect: [2.5, 8.9, 4.6, 4.6, 1.1] },
    { rect: [8.9, 8.9, 4.6, 4.6, 1.1] },
  ],
  molette: [{ rond: [8, 8, 5.3] }, { d: 'M8 8V4.2' }],
  reglages: [
    { d: 'M3 4.5h10M3 11.5h10' },
    { rond: [6, 4.5, 1.7], plein: 'remplie' },
    { rond: [10, 11.5, 1.7], plein: 'remplie' },
  ],
  fleche: [{ d: 'M3 8h9.5M9 4.500 12.500 8 9 11.500' }],
  boucle: [
    { d: 'M3 8a5 5 0 0 1 8.600-3.500M13 8a5 5 0 0 1-8.600 3.500' },
    { d: 'M11.400 2v2.800H8.600M4.600 14v-2.800h2.800' },
  ],
  usb: [
    { d: 'M8 13.500V3M5.800 5.200 8 3l2.200 2.200M8 9.500 4.800 7.800V6.300M8 11l3.200-1.700V7.800' },
    { rond: [8, 13.5, 1], plein: 'remplie' },
  ],
  wifi: [{ d: 'M2.3 6.4a8.2 8.2 0 0 1 11.4 0M4.6 9a4.9 4.9 0 0 1 6.8 0' }, { rond: [8, 11.8, 1.2], plein: 'pleine' }],
  lien: [
    { d: 'M6.700 9.300a2.800 2.800 0 0 0 4 0l2-2a2.800 2.800 0 0 0-4-4l-.7.7' },
    { d: 'M9.300 6.700a2.800 2.800 0 0 0-4 0l-2 2a2.800 2.800 0 0 0 4 4l.7-.7' },
  ],
  main: [
    {
      d: 'M5.500 8V3.700a1 1 0 0 1 2 0V7M7.500 7V2.900a1 1 0 0 1 2 0V7M9.500 7V3.700a1 1 0 0 1 2 0v5.800c0 2.500-1.500 4-3.800 4-1.700 0-2.700-.8-3.500-2.200L2.500 8.600a1 1 0 0 1 1.700-1L5.500 9',
    },
  ],
  note: [
    { d: 'M6 11.500V3.500l6-1.200v7.700' },
    { rond: [4.5, 11.5, 1.7], plein: 'remplie' },
    { rond: [10.5, 10, 1.7], plein: 'remplie' },
  ],
  vague: [{ d: 'M1.800 8c1.300-4.500 2.900-4.500 4.200 0s2.900 4.500 4.200 0 2.700-4.500 4 0' }],
  clavier: [{ rect: [2, 3.5, 12, 9, 1.5] }, { d: 'M6 3.500v9M10 3.500v9' }],
} as const satisfies Record<string, readonly Forme[]>;

export type NomIcone = keyof typeof ICONES;
