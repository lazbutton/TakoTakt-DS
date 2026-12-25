// L'invite d'un motif sans note (S215, modes/zones/grille/Invite.svelte).
export const SIMPLE_GRILLE = {
  idees: 'Ideas for this track',
  idee: (n: number) => `Idea ${n}`,
  ideeDit: 'Hover to hear it, click to write it',
  /** Les deux autres chemins, en deux lignes. Les touches du Mac se disent par leur place : un AZERTY joue pareil. */
  pad: 'Or click a pad, or play',
  jouer: 'Mac home row · MiniLab',
  autres:
    'Click a pad to write a note, or play the Mac keyboard (home row) or the MiniLab while the loop runs, then ● Capture',
} as const;

export const AIDE = {
  'grille-idee': 'Idea · hover or ← →: hear it · click or Enter: write it',
} as const satisfies Record<string, string>;
