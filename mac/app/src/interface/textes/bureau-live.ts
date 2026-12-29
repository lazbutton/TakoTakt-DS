// TakoTakt sur Mac : les mots de LIVE (S630, S631). En anglais ; ce sont les dessins qui les mettent en capitales.
export const LIVE = {
  mesures: 'BARS',
  ajouter: 'SCENE',
  garder: 'KEEP',
  actes: { nommer: 'RENAME', copier: 'COPY', monter: 'UP', descendre: 'DOWN', oter: 'REMOVE' },
  part: 'STARTS NEXT',
  /** Au rang du choix de « morceau.depart ». */
  departs: ['BAR', '4 BARS', 'SCENE END', '8 BARS'],
  tout: 'ALL',
} as const;
