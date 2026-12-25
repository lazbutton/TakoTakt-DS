// TakoTakt Atelier, « au plus simple » (mac/PLAN-SIMPLE.md, S214) : la bande et le mixage. Le bouton « ··· » d'une
// piste et d'une scène, et ce que dit la tête de la bande quand l'APC a changé la banque de ses faders. En anglais.

export const SIMPLE_BANDE = {
  /** Le dessin du bouton qui ouvre le menu d'une piste. (La scène a le même.) */
  points: '···',
  /** Son nom pour un lecteur d'écran : la piste dont il ouvre le menu. */
  menuDe: (piste: string) => `${piste} options`,
  /** Revenir aux volumes, quand un contrôleur a mis les faders sur autre chose. */
  volumes: 'Back to volumes',
  volumesDit: 'The track faders set the volumes again',
} as const;

export const AIDE = {
  'bande-menu': 'Track options · click: rename, color, duplicate, move, clear, remove',
  'bande-scene': 'Scene options · click: rename, duplicate, move, remove',
  'bande-volumes': 'APC fader bank · click: back to volumes',
} as const satisfies Record<string, string>;
