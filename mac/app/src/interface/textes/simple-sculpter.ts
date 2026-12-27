// TakoTakt Atelier, « au plus simple » : le son en grand sur une page (S213). Ce qu'il dit comme avant reste dans
// sculpter.ts, sculpter-mouvement.ts et mixer.ts ; ici, la rangée des effets d'« Essentials », et un nom.

export const SIMPLE_SCULPTER = {
  /** « ampli.longueur » (S202), derrière l'enveloppe du volume : son nom au registre, « Decay », y est déjà pris. */
  longueur: 'Length',
  effets: {
    nom: 'Effects',
    /** Sous le nom : combien d'emplacements sont pris. */
    combien: (n: number, sur: number) => `${n} of ${sur}`,
    aucun: 'No effect yet: + adds one',
  },
} as const;

export const AIDE = {
  'sculpter-effets': 'Effects · click: choose, turn off, move, remove · +: add · ⌥↑ ⌥↓: move · Delete: remove',
} as const satisfies Record<string, string>;
