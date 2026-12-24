// TakoTakt Atelier : les textes des volets du mixage (S117), ceux des deux retours et du général. Les mots des molettes et
// des mesures restent à mixer.ts : un mixage ne se dit que d'une façon.
export const COMPO_SORTIES = {
  /** Le nom d'un retour ou du général ouvre son volet. */
  ouvrir: { retour: 'Régler ce retour', general: 'Régler et mesurer la sortie' },
  volet: (nom: string) => `${nom} : les réglages`,
  fermer: 'Fermer',
  titres: { echo: 'L’écho', reverbe: 'La réverbe', general: 'La sortie' },
  /** Le temps de l'écho : en pas, ou en millisecondes. */
  synchro: ['Calé', 'Libre'],
  synchroDit: 'Le temps de l’écho : calé sur le tempo, ou libre',
  /** Ce que montre la courbe : le morceau quand il joue ; en boucle, ce qu'on vient d'entendre. */
  recent: 'la dernière minute',
  courbeRecente: 'L’intensité de la dernière minute',
  /** Le pano d'une piste laisse sa place à la largeur, et la reprend : la lettre du bouton, et ce qu'il fait. */
  autre: { pano: 'P', largeur: 'L' },
  montrer: (quoi: string, piste: string) => `Montrer ${quoi}, ${piste}`,
} as const;
