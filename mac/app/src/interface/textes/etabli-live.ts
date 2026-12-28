// TakoTakt Atelier, l'établi : les textes de LIVE (S441).
export const ETABLI_LIVE = {
  effets: 'Effects',
  pistes: 'Tracks',
  scenes: 'Scenes',
  relance: 'Fill',
  tenir: 'Hold',
  tenir2: 'Hold 2',
  vue: 'View',
  /** Ce qu'en dit un lecteur d'écran : tenir, tant que le doigt reste. */
  dire: {
    relance: 'Hold for a fill',
    tenus: {
      roulement: 'Hold for a roll',
      gel: 'Hold to freeze',
      hachoir: 'Hold to chop',
      infini: 'Hold for an endless echo',
      break: 'Hold for a break',
      bits: 'Hold for bits',
      flanger: 'Hold for a flanger',
      grains: 'Hold for grains',
    },
  },
} as const;
