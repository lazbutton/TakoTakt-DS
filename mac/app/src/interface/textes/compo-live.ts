// TakoTakt Atelier : les textes du Live de la fenêtre à deux modes (S110) : ce que ses deux zones ajoutent à Jouer. Le
// reste vient de textes/jouer.ts, des textes de Jouer complet et du registre.

export const COMPO_LIVE = {
  garder: {
    /** Le bouton à droite d'une scène. */
    ici: (rang: number, nom: string) => `Garder dans la scène ${rang}, ${nom}, ce qui joue`,
    titre: 'Garder ici ce qui joue',
    arret: 'À l’arrêt, rien ne joue',
  },
  /** Sous « Les scènes » : ce que durent ses scènes à la suite. */
  duree: (duree: string) => `le morceau : ${duree}`,
  /** La colonne des huit places quand le projet n'a aucune piste. */
  aucunePiste: 'Aucune piste',
} as const;
