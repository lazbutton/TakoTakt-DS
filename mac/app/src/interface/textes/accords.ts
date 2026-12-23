// TakoTakt Atelier : les textes des accords (S66), ce que montre Composer quand la progression est choisie. Les noms
// des accords, des notes et des voicings viennent du registre.
const s = (n: number): string => (n > 1 ? 's' : '');

export const ACCORDS = {
  titre: (n: number, combien: number) => `Accord ${n} sur ${combien}`,
  /** Ce qu'il occupe, compté de 1. */
  mesures: (premiere: number, derniere: number) =>
    premiere === derniere ? `mesure ${premiere}` : `mesures ${premiere} à ${derniere}`,

  dure: 'Dure',
  duree: 'La durée de l’accord',
  /** En temps, et leur nom. */
  durees: [
    { temps: 2, nom: '2 temps' },
    { temps: 4, nom: '1 mesure' },
    { temps: 8, nom: '2 mesures' },
    { temps: 16, nom: '4 mesures' },
  ],
  ecouter: 'Écouter',
  avancer: 'Avancer l’accord',
  reculer: 'Reculer l’accord',
  retirer: 'Retirer l’accord',

  palette: {
    dans: (gamme: string) => `Dans ${gamme}`,
    dansQuoi: 'les sept accords de la tonalité : ils sonnent toujours juste',
    empruntes: (gamme: string) => `Empruntés à ${gamme}`,
    sombres: 'plus sombres, pour surprendre',
    clairs: 'plus clairs, pour surprendre',
    tuile: (nom: string, degre: string, notes: string) => `${nom}, ${degre} : ${notes}`,
    autre: 'Autre accord',
    autreChoisi: (nom: string, degre: string) => `Autre accord : ${nom}, ${degre}`,
  },

  tous: {
    titre: 'Tous les accords',
    quoi: 'la fondamentale, puis l’accord ; en clair, ceux de la tonalité',
    fondamentale: 'La fondamentale',
    retour: 'Retour',
  },

  progression: {
    titre: 'La progression',
    quoi: 'glisser pour déplacer, tirer un bord pour allonger',
    accord: (n: number, nom: string, duree: string) => `Accord ${n} : ${nom}, ${duree}`,
    mesures: (n: number) => `${n} mes.`,
    temps: (n: number) => `${n} t.`,
    ajouter: 'Accord',
    ajouterQuoi: (nom: string) => `Ajouter un accord : ${nom}`,
    pleine: (n: number) => `${n} accord${s(n)} au plus`,
  },

  couleur: {
    titre: 'Sa couleur',
    notes: { nom: 'Notes', etiquette: 'Combien de notes', choix: ['3', '7e', '9e', 'sus'] },
    renversement: { nom: 'Renvers.', etiquette: 'Le renversement' },
    voicing: { nom: 'Étalé', etiquette: 'Comment ses notes s’étalent' },
    octave: { nom: 'Octave', etiquette: 'L’octave' },
    clavier: (notes: string) => `Ses notes : ${notes}`,
    clic: 'clic',
    ecouterEtPoser: 'écouter et poser',
    option: '⌥',
    ecouterSeulement: 'écouter seulement',
  },
} as const;
