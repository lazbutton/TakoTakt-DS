// TakoTakt sur iPhone, debout : les mots de CHORDS (S522). En anglais ; ce sont les dessins qui les mettent en capitales.
export const CHORDS = {
  /** Combien de notes : les trente et une qualités sous cinq mots. */
  couleurs: ['TRIAD', '7TH', '9TH', 'SUS', 'POWER'],
  temps: 'Beats',
  renversement: 'Invert',
  tonique: 'Key',
  gamme: 'Scale',
  /** Les gammes, au rang de « morceau.mode ». */
  gammes: ['MAJOR', 'MINOR', 'DORIAN', 'PHRYG', 'LYDIAN', 'MIXO', 'HARMIN', 'PHRDOM'],
  lier: 'LINK',
  gauche: 'MOVE LEFT',
  droite: 'MOVE RIGHT',
  oter: 'REMOVE',
  accord: 'CHORD',
} as const;
