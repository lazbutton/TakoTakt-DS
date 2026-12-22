// TakoTakt Atelier : les textes des réglages de l'app (S27).

export const REGLAGES = {
  titre: 'Réglages',
  fermer: 'Fermer',
  onglets: ['Son', 'Claviers', 'Raccourcis', 'À propos'],
  son: {
    sortie: 'Sortie',
    systeme: 'Celle du système',
    debranchee: 'débranchée',
    frequence: 'Fréquence',
    bloc: 'Taille du bloc',
    carte: 'Au choix de la carte',
    echantillons: (n: number) => `${n} échantillons`,
    enCours: (nom: string, frequence: string, bloc: string) => `En cours : ${nom} · ${frequence} · ${bloc}`,
    refusee: 'La sortie ne s’ouvre pas : celle d’avant reste.',
    sansMoteur: 'Le moteur n’est pas là : les sorties viendront avec lui.',
  },
  claviers: {
    titre: 'Claviers MIDI',
    aVenir: 'À venir : la liste des claviers branchés.',
    mac: 'En attendant, le clavier du Mac joue.',
  },
  raccourcis: {
    commandes: 'Commandes',
    jouer: 'Jouer',
    touches: [
      ['Espace', 'Lire ou arrêter'],
      ['Rangée du milieu', 'Touches blanches, à la batterie les fûts'],
      ['Rangée du dessus', 'Touches noires'],
      ['W et X (clavier français)', 'Octave plus bas, plus haut'],
    ],
  },
  apropos: {
    app: 'TakoTakt Atelier',
    version: (v: string) => `Version ${v}`,
    travail: 'Version de travail',
    moteur: (v: string) => `Moteur ${v}`,
    sansMoteur: 'Moteur absent',
    licences: 'Ce que l’app embarque',
  },
} as const;
