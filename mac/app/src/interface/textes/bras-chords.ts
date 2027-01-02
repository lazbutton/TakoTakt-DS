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
  /** La section dont on écrit les accords : avec qui elle les partage, et le geste qui lui donne les siens. */
  aussi: (noms: string): string => `ALSO IN ${noms}`,
  autres: (n: number): string => (n === 1 ? '1 OTHER' : `${n} OTHERS`),
  /** Le même, là où la place manque : l'arc de l'iPad. */
  plus: (qui: string): string => `+ ${qui}`,
  seule: 'ONLY HERE',
  lesSiens: 'OWN CHORDS',
} as const;
