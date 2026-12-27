// TakoTakt Atelier, la batterie : les textes du Live des fûts (S323). En anglais ; Energy et Fill se disent avec ceux de
// textes/futs-energie.ts, les scènes avec ceux de textes/jouer.ts.
export const FUTS_LIVE = {
  pistes: 'Tracks',
  pistesDit: 'Back to the tracks, scene by scene',
  sousTitre: 'who plays in each scene, and how hard',
  grille: 'Scenes, drum by drum',
  joue: (fut: string, scene: string): string => `${fut} in ${scene}`,
  couper: (fut: string): string => `Mute ${fut}`,
  energieDe: (scene: string): string => `Energy of ${scene}`,
  sansBatterie: 'Drums don’t play in this scene. Turn them on in Tracks.',
  /** À la tête de la batterie, dans les scènes des pistes. */
  ouvrir: 'Drums: scenes, drum by drum',

  lequel: 'Live panel',
  panneaux: ['Song', 'Drums'],
  main: 'Energy, by hand',
  tenir: 'hold it',
  roulement: 'Roll',
  commentRouler: 'hold a drum, slide right for faster',
  rouler: (fut: string): string => `Roll ${fut}`,
  molettes: 'Four knobs of the kit',
} as const;

export const AIDE = {
  'futs-live-pistes': 'Tracks · click: back to the scenes, track by track',
  'futs-live-ouvrir': 'Drums · click: the scenes, drum by drum',
  'futs-live-case': 'Drum in a scene · click: it plays, or not · arrows: move around',
  'futs-live-tete': 'Drum · click: mute it everywhere',
  'futs-live-scene': 'Energy of a scene · drag: lighter or busier · double-click: type',
  'futs-live-main': 'Energy, by hand · drag: lighter or busier · double-click: as written',
  'futs-live-rouler': 'Roll · hold: it rolls in time · slide right: faster',
  'futs-live-lequel': 'Live panel · click: the whole song, or the drums',
} as const satisfies Record<string, string>;
