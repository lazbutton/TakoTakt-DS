// Les morceaux en fiches (S811) : ce qui s'ajoute aux textes de la feuille SONGS (textes/bureau-morceaux.ts).
export const COMPOSE_MORCEAUX = {
  chercher: 'SEARCH',
  tapez: 'TYPE A NAME, A KEY, A TEMPO',
  efface: 'CLEAR',
  trier: 'SORT',
  tris: { recent: 'RECENT', nom: 'NAME', tempo: 'TEMPO', duree: 'LENGTH' },
  rien: 'NO SONG MATCHES',
  compte: (vus: number, tous: number): string =>
    vus === tous ? `${tous} ${tous === 1 ? 'SONG' : 'SONGS'}` : `${vus} OF ${tous} SONGS`,
  ouvert: (quand: string): string => `OPENED ${quand}`,
  change: (quand: string): string => `CHANGED ${quand}`,
  fiche: (tempo: number, ton: string, duree: string): string => `${tempo} BPM   ${ton}   ${duree}`,
} as const;
