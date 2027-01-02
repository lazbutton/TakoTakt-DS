// Les mots du tour en six gestes (S829). Les cartes les écrivent en capitales.
export const TOUR = {
  rang: (n: number, de: number) => `${n} OF ${de}`,
  etapes: {
    lire: { titre: 'Play', dit: 'Press play, or the space bar, to hear the example.' },
    ecrire: { titre: 'Write a step', dit: 'Click in the grid to add a note.' },
    son: { titre: 'Change a sound', dit: 'Click the arrow next to the name of the sound.' },
    reglage: { titre: 'Turn a knob', dit: 'Drag one of these up or down.' },
    section: { titre: 'Launch a section', dit: 'Open LIVE and click the second scene. It changes on the next bar.' },
    exporter: { titre: 'Export', dit: 'Open MIX and turn the song into an audio file.' },
  },
  /** Le même geste sur la carte de COMPOSE, où les scènes sont des sections. */
  surLaCarte: 'Click the second section. It changes on the next bar.',
  surMix: 'Click ALL, then export the song.',
  surLaFeuille: 'Click the button to make the audio file.',
  fin: { titre: 'That’s the tour', dit: 'Your song is as you left it. The tour stays in the Help menu.' },
  exemple: 'Example, not saved',
  passer: 'Skip',
  revenir: 'Back to my song',
  exporte: 'Exporting…',
  pasEnregistre: 'The example of the tour is not saved.',
  /** Le morceau d'exemple : son nom, ses deux sections. */
  morceau: 'Tour example',
  sections: ['GROOVE', 'BREAK'],
} as const;
