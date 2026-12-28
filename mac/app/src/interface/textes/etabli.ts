// TakoTakt Atelier : les textes du socle de l'établi (S410). En anglais, comme tout l'écran ; ce sont les dessins qui
// les mettent en capitales. Un texte d'une section ou d'une pièce va dans textes/etabli-<fiche>.ts.
import type { Section } from '../etat/etabli.svelte';

export const ETABLI = {
  /** Les cinq sections, sur la ligne du haut. */
  sections: { song: 'Song', compose: 'Compose', sound: 'Sound', mix: 'Mix', live: 'Live' } satisfies Record<
    Section,
    string
  >,
  /** Ce que disent les boutons qui n'ont pas de mot. */
  dire: {
    sections: 'Sections',
    pistes: 'Tracks',
    plan: 'Every page',
    annuler: 'Undo',
    refaire: 'Redo',
    lire: 'Play',
    arreter: 'Stop',
    tempo: 'Tempo',
    plus: 'Add or remove a track',
    ecrans: 'Screens',
    bande: 'Play',
    etagere: 'Shelf',
  },
  fermer: 'Close',
  /** Une feuille que personne n'a encore posée dit son nom. */
  feuilles: { pistes: 'Tracks', plan: 'Every page' } as Readonly<Record<string, string>>,
  /** Ce que porte la bande, tant qu'elle manque. */
  bande: { touches: 'Keys', futs: 'Drums', scenes: 'Scenes', pistes: 'Tracks' },
  /** Le morceau n'a pas de piste. */
  sansPiste: 'No track',
  /** La piste et son son, pour un lecteur d'écran. */
  piste: (nom: string, son: string): string => (son === '' ? nom : `${nom}, ${son}`),
} as const;

/** Les sections d'essai du socle (interface/etabli/essai/) : elles partent quand les vraies arrivent, et ceci avec. */
export const ETABLI_ESSAI = {
  instrument: ['Pick', 'Source', 'Tone', 'Shape', 'Motion', 'Effects'],
  kit: ['Kit', 'Hit', 'Sample', 'Feel', 'Effects'],
  ici: { instrument: 'Tone', kit: 'Hit' },
  filtres: ['Filter 1', 'Filter 2'],
  corps: 'Body',
  frappe: 'Hit',
  queue: 'Tail',
  pistes: ['Tracks 1-4', 'Tracks 5-8'],
  espace: 'Space',
  toutes: 'All tracks',
  general: 'Master',
  echo: 'Echo',
  reverbe: 'Reverb',
} as const;
