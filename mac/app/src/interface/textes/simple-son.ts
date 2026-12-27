// TakoTakt Atelier, « au plus simple » (mac/PLAN-SIMPLE.md, S220) : les textes du panneau du son. En anglais, comme
// tout texte neuf de ce plan. Les flèches et le nom du son se disent avec les textes du cadre (cadre.ts), Changer et
// « Vary » à huit avec ceux du dock (fenetre.ts) : il n'y a ici que ce qui est à ce panneau.
export const SIMPLE_SON = {
  /** Une autre version du son de la piste, sur place. */
  vary: 'Vary',
  varyDit: 'Vary: another version of this sound, right here',
  /** Le ranger dans ses sons. */
  keep: 'Keep',
  keepDit: 'Keep: save this sound to My sounds',
} as const;

/** Les lignes d'aide (S216) : ce qu'est l'élément, puis ses gestes. */
export const AIDE = {
  'son-precedent': 'Previous sound · click: the one before in this family',
  'son-nom': 'Sound name · click: choose a sound',
  'son-suivant': 'Next sound · click: the one after in this family',
  'son-vary': 'Vary · click: another version of this sound',
  'son-keep': 'Keep · click: save it to My sounds',
} as const satisfies Record<string, string>;
