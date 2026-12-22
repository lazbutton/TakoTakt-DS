// TakoTakt Atelier : les textes de l'écran Mixage (S25). Les noms des tranches, des réglages et des effets
// viennent du registre (mac/contrats/) ; ils ne se répètent pas ici.

export const MIXAGE = {
  titre: 'Mixage',
  cote: 'Le son de tout le morceau : DS ou Atelier',
  cotes: ['DS', 'ATELIER'],
  exporter: 'Exporter les pistes',
  exporterDit: 'Un WAV par piste et par retour, avant le général : ni ses effets, ni son volume',
  ds: 'Côté DS : seuls Muet et Écoute seule s’entendent',
  morceau: {
    titre: 'Le morceau',
    dessin: 'Ce que chaque piste pèse dans le morceau, calculé d’après ses pas',
  },
  tranche: {
    couper: (nom: string) => `Couper la tranche ${nom}`,
    seule: (nom: string) => `Tranche ${nom} : écoute seule`,
    intensite: 'Intensité',
    crete: 'Crête',
    limiteur: 'Limiteur : de combien il baisse le son',
    lufs: 'LUFS',
    db: 'dB',
    rien: '—',
    temps: 'Temps',
    retour: 'Retour',
    lieu: 'Lieu',
    duree: 'Durée',
    vide: 'Vide',
    poser: { echo: 'Poser l’écho sur ce retour', reverbe: 'Poser la réverbe sur ce retour' },
  },
  chaine: {
    ajouter: (nom: string) => `Ajouter un effet à ${nom}`,
    effet: 'Effet',
    nom: (effet: string, tranche: string) => `${effet}, ${tranche}`,
    menu: (effet: string) => `${effet} : couper, déplacer ou retirer`,
    bibliotheque: 'Les effets',
    couper: 'Couper',
    allumer: 'Allumer',
    monter: 'Monter',
    descendre: 'Descendre',
    retirer: 'Retirer',
    ouvrir: 'Ouvrir dans Effets',
  },
} as const;
