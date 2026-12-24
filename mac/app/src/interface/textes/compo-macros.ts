// TakoTakt Atelier : les textes des macros de la fenêtre à deux modes (S120) : le volet qui dit ce que mène chacune, et
// de quoi l'assigner à autre chose.
export const COMPO_MACROS = {
  titre: 'Macros',
  ouvrir: (n: number) => `Ce que mène la macro ${n}, et l’assigner`,
  ouvrirToutes: 'Les huit macros : ce qu’elles mènent, les assigner',
  fermer: 'Fermer les macros',
  laquelle: 'Quelle macro',
  numeros: ['1', '2', '3', '4', '5', '6', '7', '8'],
  nom: (n: number) => `Nom de la macro ${n}`,
  mene: 'Elle mène',
  /** La bulle d'une molette : ce qu'elle mène, sans l'ouvrir. */
  vers: (nom: string, buts: string) => `${nom} : ${buts}`,
  rien: 'Ne mène rien',
  /** Une piste d'un projet d'avant, dont les huit sont vides. */
  toutesVides: 'Ne mène rien encore : la tourner pose les huit macros d’office',
  plusieurs: (nom: string, combien: number) => `${nom} × ${combien}`,
  parLe: (source: string, but: string) => `${source} · ${but}`,
  course: (but: string) => `Course : ${but}`,
  retirer: (but: string) => `Ne plus mener ${but}`,
  assigner: 'Assigner',
  assignerDit: 'Assigner à un autre réglage, à la place',
  ajouter: 'Ajouter',
  ajouterDit: 'Mener un réglage de plus',
  vider: 'Vider',
  viderDit: 'Ne plus rien mener, et perdre son nom',
  dOffice: 'D’office',
  dOfficeDit: 'La remettre comme d’office, d’après le son',
  toutesDOffice: 'Poser les huit d’office',
  attend: (n: number) => `Macro ${n} : touche un réglage`,
  attendAussi: (minilab: boolean) =>
    minilab ? 'Tourner une molette désigne sa macro. Échap renonce.' : 'Toucher une macro la désigne. Échap renonce.',
  proposes: 'Les réglages les plus utiles',
  sonEnGrand: 'Tous les réglages',
  renoncer: 'Renoncer',
  annonces: {
    posees: (piste: string) => `${piste} : les huit macros sont posées, d’après son son`,
    deja: (macro: string, but: string) => `${macro} mène déjà ${but}`,
    pas: (reglage: string) => `Une macro ne mène pas ce réglage : ${reglage}`,
    pleine: 'La table des fils est pleine',
    aLAtelier: (piste: string) => `${piste} passe à l’Atelier : la console DS n’a pas de macros`,
  },
} as const;
