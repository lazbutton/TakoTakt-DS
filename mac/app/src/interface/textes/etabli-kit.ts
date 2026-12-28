// La batterie de l'établi (S425, S426) : les étapes KIT, HIT, SAMPLE et FEEL d'un kit, en anglais.
export const ETABLI_KIT = {
  /** Les noms des écrans, et ceux de leurs pages au plan. */
  kit: 'Kit',
  tako: 'Tako',
  frappe: 'Hit',
  queue: 'Tail',
  tout: 'All drums',
  jeu: 'Feel',
  motif: 'Pattern',
  /** La rangée des kits, et ce qu'en dit un lecteur d'écran. */
  kits: 'Kits',
  prendre: (nom: string): string => `Play the ${nom} kit`,
} as const;
