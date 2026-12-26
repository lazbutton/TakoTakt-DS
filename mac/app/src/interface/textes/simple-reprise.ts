// TakoTakt Atelier, « au plus simple » (mac/PLAN-SIMPLE.md) : les textes de la reprise d'un morceau de la DS (S217). Le
// reste de la feuille garde les siens (depart.ts, REPRENDRE).
export const REPRISE = {
  /** Sous « Its sounds come along » : ce que valent les deux choix, maintenant que l'Atelier joue le morceau repris,
   * et où retrouver la console. Une ligne à 1440 de large : une de plus tasse les sons de la carte. */
  explication:
    'As is: the DS sounds, through Atelier. Pushed: wider, cleaner. The console: DS original, in the song menu.',
  /** Un sample du Lab que nomme le morceau, quand son fichier n'est pas là, ou quand la console le garde. */
  sample: {
    manque: 'no sample',
    manqueBulle: (fichiers: string) =>
      `Not on this card: ${fichiers}. The track plays the sound under it, as the DS does`,
    console: 'DS',
    consoleBulle: 'It plays in grains or as a wavetable: the DS console plays this track',
  },
  /** Le menu du morceau : la console joue à la place de l'Atelier. */
  original: {
    nom: 'DS original',
    /** La marque à côté du nom du morceau, tant que c'est coché, et sa bulle. */
    marque: 'DS',
    bulle: 'DS original is on: the console plays this song. Turn it off in the song menu.',
    /** Ce que l'app annonce quand il change. */
    allume: 'DS original: the console plays this song',
    eteint: 'Back to Atelier: it plays this song again',
  },
} as const;
