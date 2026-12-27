// TakoTakt Atelier : les textes des macros de la fenêtre à deux modes (S120) : le volet qui dit ce que mène chacune, et
// de quoi l'assigner à autre chose.
export const COMPO_MACROS = {
  titre: 'Macros',
  ouvrir: (n: number) => `What macro ${n} drives, and assign it`,
  ouvrirToutes: 'The eight macros: what they drive, assign them',
  fermer: 'Close macros',
  laquelle: 'Which macro',
  numeros: ['1', '2', '3', '4', '5', '6', '7', '8'],
  nom: (n: number) => `Macro ${n} name`,
  mene: 'It drives',
  /** La bulle d'une molette : ce qu'elle mène, sans l'ouvrir. */
  vers: (nom: string, buts: string) => `${nom}: ${buts}`,
  rien: 'Drives nothing',
  /** Une piste d'un projet d'avant, dont les huit sont vides. */
  toutesVides: 'Drives nothing yet: turning it sets all eight default macros',
  plusieurs: (nom: string, combien: number) => `${nom} × ${combien}`,
  parLe: (source: string, but: string) => `${source} · ${but}`,
  course: (but: string) => `Range: ${but}`,
  retirer: (but: string) => `Stop driving ${but}`,
  assigner: 'Assign',
  assignerDit: 'Assign to another setting instead',
  ajouter: 'Add',
  ajouterDit: 'Drive one more setting',
  vider: 'Clear',
  viderDit: 'Drive nothing, and lose its name',
  dOffice: 'Default',
  dOfficeDit: 'Restore the default, from the sound',
  toutesDOffice: 'Set all eight to default',
  attend: (n: number) => `Macro ${n}: touch a setting`,
  attendAussi: (minilab: boolean) =>
    minilab ? 'Turning a knob picks its macro. Esc cancels.' : 'Touching a macro picks it. Esc cancels.',
  proposes: 'Most useful settings',
  sonEnGrand: 'All settings',
  renoncer: 'Cancel',
  annonces: {
    posees: (piste: string) => `${piste}: the eight macros are set, from its sound`,
    deja: (macro: string, but: string) => `${macro} already drives ${but}`,
    pas: (reglage: string) => `A macro can’t drive this setting: ${reglage}`,
    pleine: 'The routing table is full',
    aLAtelier: (piste: string) => `${piste} moves to Atelier: the DS console has no macros`,
  },
} as const;
