// TakoTakt Atelier : les textes de la fenêtre à deux modes (S100) : les deux modes, les zones et les tiroirs dont
// la place est encore vide, les lettres de M et S. Le reste de la barre (le projet,
// annuler, lire, la tonalité, les contrôleurs) reste dans cadre.ts et fenetre.ts.
import type { Mode } from '../etat/modes.svelte';
import type { NomDeZone } from '../modes/taille';

export const MODES_TEXTES = {
  /** Compo | Live, dans la barre. */
  modes: {
    nom: 'Mode: Compo or Live',
    noms: { compo: 'Compo', live: 'Live' } satisfies Record<Mode, string>,
  },
  /** Ce que dit chaque zone à un lecteur d'écran. */
  zones: {
    grille: 'Grid',
    son: 'Sound',
    pistes: 'Tracks',
    scenes: 'Scenes',
    live: 'Live',
    futs: 'Drum hits',
    fut: 'Drum sound',
    'scenes-futs': 'Drum scenes',
    'live-futs': 'Drums live',
  } satisfies Record<NomDeZone, string>,
  /** Le mot d'une zone dont la place est encore vide. */
  vides: {
    grille: 'The track grid will go here',
    son: 'The sound and its eight macros will go here',
    pistes: 'Tracks will go here',
    scenes: 'Scenes will go here',
    live: 'Live will go here',
    futs: 'The eight drums will go here',
    fut: 'The sound of a drum will go here',
    'scenes-futs': 'Scenes, drum by drum, will go here',
    'live-futs': 'The live drums will go here',
  } satisfies Record<NomDeZone, string>,
  tiroirs: {
    nom: (nom: string) => `${{ son: 'Shape', mixage: 'Mixer', accords: 'Chords' }[nom] ?? nom} drawer`,
    vide: (nom: string) => `${{ son: 'Shape', mixage: 'Mixer', accords: 'Chords' }[nom] ?? nom} drawer will go here`,
    fermer: 'Close',
  },
  /** Couper, écouter seule : la lettre du bouton. */
  couper: 'M',
  seule: 'S',
} as const;
