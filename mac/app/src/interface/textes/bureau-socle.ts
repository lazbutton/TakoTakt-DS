// La nouvelle fenêtre du Mac (S601) : les mots du socle, tels qu'ils se dessinent, en capitales. Ce qui est un bras, ce
// qu'il joue et ses actes sont ceux de l'iPhone (bras-socle.ts) : le même mot partout pour la même chose.
export const BUREAU = {
  /** Ce qu'en dit un lecteur d'écran. */
  dit: 'TakoTakt',
  nom: 'Name',
  lieux: { compose: 'COMPOSE', mix: 'MIX', live: 'LIVE', compo: 'COMPO', sound: 'SOUND' },
  rec: 'REC',
  /** Écrire ce qu'on vient de jouer sans lui. */
  reprendre: 'CAPTURE',
  bpm: (tempo: string): string => `${tempo} BPM`,
  ajouter: 'ADD A TRACK',
  actes: { type: 'TYPE', nommer: 'NAME', seule: 'SOLO', copier: 'COPY', oter: 'REMOVE' },
  /** Un fichier de son au-dessus d'un bras : ce que fera le lâcher. */
  surLeBras: 'PLAY THIS',
  surLeFut: (nom: string): string => `ON ${nom}`,
  annuler: 'CANCEL',
  fini: 'DONE',
  lettres: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'],
} as const;
