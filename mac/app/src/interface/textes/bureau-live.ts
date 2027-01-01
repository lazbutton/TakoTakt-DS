// TakoTakt sur Mac : les mots de LIVE (S630, S631). En anglais ; ce sont les dessins qui les mettent en capitales.
export const LIVE = {
  mesures: 'BARS',
  ajouter: 'SCENE',
  garder: 'KEEP',
  actes: { nommer: 'RENAME', copier: 'COPY', monter: 'UP', descendre: 'DOWN', oter: 'REMOVE', son: 'SOUND' },
  /** L'énergie de la batterie : ce que la scène y ajoute, ce que la main y ajoute. */
  deLaScene: 'SCENE ENERGY',
  alaMain: 'ENERGY NOW',
  part: 'STARTS NEXT',
  /** Au rang du choix de « morceau.depart ». */
  departs: ['BAR', '4 BARS', 'SCENE END', '8 BARS'],
  tout: 'ALL',
  /** Le pavé : les bras qu'il prend. */
  touche: 'IT TOUCHES',
  /** Les huit effets qu'on tient : le mot, et ce qu'il fait. */
  tenus: {
    break: ['BREAK', 'NO LOW END'],
    roulement: ['ROLL', 'THE SNARE'],
    gel: ['FREEZE', 'THIS INSTANT'],
    hachoir: ['CHOP', 'IN TIME'],
    bits: ['BITS', 'CRUSHED'],
    flanger: ['FLANGER', 'A JET'],
    grains: ['GRAINS', 'DUST'],
    infini: ['INFINITE', 'THE ECHO'],
  },
} as const;
