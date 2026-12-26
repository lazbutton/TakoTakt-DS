// TakoTakt Atelier, la batterie : les textes du Live des fûts (S323), à gauche ses scènes fût par fût, à droite ce qu'on
// tient sur eux.
import { FUTS_ENERGIE } from './futs-energie';

export const FUTS_LIVE = {
  pistes: 'Tracks',
  /** Le bouton qui ramène les pistes. */
  versLesPistes: 'Back to the tracks',
  quoi: 'who plays in each scene, and how hard',
  /** La tête d'une colonne : la couper, la rendre. */
  couper: (fut: string) => `Mute ${fut}`,
  rendre: (fut: string) => `Unmute ${fut}`,
  matrice: 'Drums in each scene',
  energie: 'Energy',
  energieDe: (rang: number, scene: string) => `Energy of scene ${rang}, ${scene}`,
  /** « Song | Drums », en tête du panneau de droite. */
  cotes: ['Song', 'Drums'],
  cotesDit: 'What the live panel holds',
  /** L'énergie d'une scène, ou celle qu'on entend. */
  dite: (energie: number) => (energie === 0 ? FUTS_ENERGIE.ecrit : FUTS_ENERGIE.signe(energie)),
  aLaMain: 'Energy by hand',
  aLaMainDit: 'Your hand adds to the energy of the pattern and of the scene; nothing is saved',
  fill: 'Fill',
  fillDit: 'hold: it starts right away',
  rouler: 'Roll',
  roulerDit: 'hold a drum, slide right for faster',
  roulerUn: (fut: string) => `Roll ${fut}`,
} as const;

export const AIDE = {
  'futs-scenes-ouvrir': 'Drums · click: its scenes, drum by drum',
  'futs-vers-les-pistes': 'Tracks · click: scenes by tracks again',
  'futs-scene-tete': 'Drum · click: mute it everywhere, or bring it back',
  'futs-scene-case': 'Drum in a scene · click: plays, or rests · arrows: next one',
  'futs-scene-energie': 'Energy of this scene · left: lighter · right: ghost hits and rolls · double-click: as written',
  'futs-live-cotes': 'Song: effects on everything · Drums: energy, fills and rolls',
  'futs-live-energie': 'Energy by hand · up: ghost hits and rolls · down: lighter · double-click: as written',
  'futs-live-fill': 'Fill · hold: a fill plays until you let go',
  'futs-live-rouler': 'Roll · hold: the drum rolls in time · slide right: faster',
} as const satisfies Record<string, string>;
