// TakoTakt sur iPhone, debout : les mots de SAMPLE (S712). En anglais ; ce sont les dessins qui les mettent en capitales.
export const SAMPLE = {
  /** Le groupe de SOUND, à la place de « Osc » quand un fichier joue. */
  groupe: 'Sample',
  debut: 'Start',
  bout: 'End',
  boucle: 'Loop',
  retour: 'From',
  sens: 'Way',
  hauteur: 'Pitch',
  niveau: 'Level',
  fondu: 'Smooth',
  fin: 'Fine',
  touches: 'Keys',
  unisson: 'Unison',
  ecart: 'Detune',
  uneFois: 'Once',
  /** D'une découpe : la tranche qu'on règle, où elle commence, et ce qu'on fait des coupes. */
  tranche: 'Slice',
  coupe: 'Cut',
  gestes: { ajouter: 'SPLIT', oter: 'JOIN', parts: 'EVEN', coups: 'HITS', melanger: 'SHUFFLE' },
  /** La boucle qu'un son a reçue au Lab. */
  sienne: 'Own',
} as const;
