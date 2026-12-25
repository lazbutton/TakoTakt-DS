// TakoTakt Atelier : les textes des volets du mixage (S117), ceux des deux retours et du général. Les mots des molettes et
// des mesures restent à mixer.ts : un mixage ne se dit que d'une façon.
export const COMPO_SORTIES = {
  /** Le nom d'un retour ou du général ouvre son volet. */
  ouvrir: { retour: 'Set up this return', general: 'Set up and measure the master' },
  volet: (nom: string) => `${nom}: settings`,
  fermer: 'Close',
  titres: { echo: 'Echo', reverbe: 'Reverb', general: 'Master' },
  /** Le temps de l'écho : en pas, ou en millisecondes. */
  synchro: ['Synced', 'Free'],
  synchroDit: 'Echo time: synced to tempo, or free',
  /** Ce que montre la courbe : le morceau quand il joue ; en boucle, ce qu'on vient d'entendre. */
  recent: 'last minute',
  courbeRecente: 'Loudness over the last minute',
  /** Le pano d'une piste laisse sa place à la largeur, et la reprend : la lettre du bouton, et ce qu'il fait. */
  autre: { pano: 'P', largeur: 'W' },
  montrer: (quoi: string, piste: string) => `Show ${quoi}, ${piste}`,
} as const;
