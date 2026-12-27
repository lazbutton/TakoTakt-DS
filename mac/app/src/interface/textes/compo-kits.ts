// TakoTakt Atelier : ce que l'écran dit des kits quand un morceau peut en avoir plusieurs (S119). Un kit porte le nom de
// sa piste ; « la batterie » est celui de la tranche 4, le seul dont on nomme les fûts à part.
export const COMPO_KITS = {
  /** Ce qu'écoute un suiveur ou une Pompe : « Kick · Batterie ». */
  futDe: (fut: string, kit: string) => `${fut} · ${kit}`,
  /** Le Roulement du live fait rouler la caisse de la batterie : sans elle, il n'y a rien à rouler. */
  sansBatterie: 'Roll rolls the Drums snare: this song has no Drums',
} as const;
