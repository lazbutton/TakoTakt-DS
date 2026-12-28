// Ce qui ne se voit que dans la main (S450) : le nom tapé au clavier du téléphone, la vibration. En anglais.
export const ETABLI_IPHONE = {
  /** Le mot qui ouvre le clavier, sous SONG · NAME. */
  taper: 'Type',
  /** Ce que la plume nomme, dans l'ordre de sa quatrième molette (SONG, SCENE, TRACK, SOUND). */
  noms: ['Song name', 'Scene name', 'Track name', 'Sound name'],
  fini: 'Done',
  annuler: 'Cancel',
  /** La vibration sous le doigt, sous SONG · SCREEN. */
  vibreOui: 'Buzz on',
  vibreNon: 'Buzz off',
  dire: {
    taper: 'Type the name with the keyboard',
    vibrer: 'Vibration under the finger',
  },
} as const;
