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

  // SAMPLE (S426).
  sample: 'Sample',
  couper: 'Cut',
  charger: 'Load',
  chargerUn: 'Load a sample',
  /** Le nom du sample du fût, et ce qu'on en entend. */
  joue: (nom: string, ms: number): string => `${nom} ${(ms / 1000).toFixed(1)}s`,
  /** Le fichier choisi ne s'est pas posé. */
  pasLu: 'Not a sound',
  plein: 'No room left',
} as const;
