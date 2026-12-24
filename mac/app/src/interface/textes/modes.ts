// TakoTakt Atelier : les textes de la fenêtre à deux modes (S100) : les deux modes, les zones et les tiroirs dont
// la place est encore vide, les lettres de M et S. Ce que la barre dit comme celle d'aujourd'hui (le projet,
// annuler, lire, la tonalité, les contrôleurs) reste dans cadre.ts et fenetre.ts.
import type { Mode } from '../etat/modes.svelte';
import type { NomDeZone } from '../modes/taille';

export const MODES_TEXTES = {
  /** Compo | Live, dans la barre. */
  modes: {
    nom: 'Le mode : Compo ou Live',
    noms: { compo: 'Compo', live: 'Live' } satisfies Record<Mode, string>,
  },
  /** Ce que dit chaque zone à un lecteur d'écran. */
  zones: {
    grille: 'La grille',
    son: 'Le son',
    pistes: 'Les pistes',
    scenes: 'Les scènes',
    live: 'Le live',
  } satisfies Record<NomDeZone, string>,
  /** Le mot d'une zone dont la place est encore vide. */
  vides: {
    grille: 'La grille de la piste viendra ici',
    son: 'Le son et ses huit macros viendront ici',
    pistes: 'Les pistes viendront ici',
    scenes: 'Les scènes viendront ici',
    live: 'Le live viendra ici',
  } satisfies Record<NomDeZone, string>,
  tiroirs: {
    nom: (nom: string) => `Le tiroir « ${nom} »`,
    vide: (nom: string) => `Le tiroir « ${nom} » viendra ici`,
    fermer: 'Replier',
  },
  /** Couper, écouter seule : la lettre du bouton. */
  couper: 'M',
  seule: 'S',
} as const;
