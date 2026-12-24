// La planche des éléments neufs (Places.svelte) : le numéro d'une piste, M et S, le motif en petit, le fader d'une
// place et son niveau, assemblés en places là où compo/Compo les dessine.
import type { VueCompo, ZoneDeVue } from '../../modes/vues';

/** La place de ce rang, de 0 à 7 : 150 × 112, à 8 l'une de l'autre, dans la bande des pistes. */
const place = (rang: number): ZoneDeVue => ({ x: 30 + rang * 158, y: 760, largeur: 150, hauteur: 112 });

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'Places',
    planche: 'compo/Compo',
    zones: {
      'la place des Accords': place(0),
      'la place de la Basse': place(1),
      'la place de l’Arpège': place(2),
      'la place de la Mélodie': place(3),
      'la place de la Batterie, choisie': place(4),
    },
  },
];
