// TakoTakt Atelier : les textes des accords (S66), ce que montre Composer quand la progression est choisie. Les noms
// des accords, des notes et des voicings viennent du registre.
const s = (n: number): string => (n > 1 ? 's' : '');

export const ACCORDS = {
  titre: (n: number, combien: number) => `Chord ${n} of ${combien}`,
  /** Ce qu'il occupe, compté de 1. */
  mesures: (premiere: number, derniere: number) =>
    premiere === derniere ? `bar ${premiere}` : `bars ${premiere} to ${derniere}`,

  dure: 'Lasts',
  duree: 'Chord length',
  /** En temps, et leur nom. */
  durees: [
    { temps: 2, nom: '2 beats' },
    { temps: 4, nom: '1 bar' },
    { temps: 8, nom: '2 bars' },
    { temps: 16, nom: '4 bars' },
  ],
  ecouter: 'Preview',
  avancer: 'Move chord earlier',
  reculer: 'Move chord later',
  retirer: 'Remove chord',

  palette: {
    dans: (gamme: string) => `In ${gamme}`,
    dansQuoi: 'the seven chords of the key: they always sound right',
    empruntes: (gamme: string) => `Borrowed from ${gamme}`,
    sombres: 'darker, to surprise',
    clairs: 'brighter, to surprise',
    tuile: (nom: string, degre: string, notes: string) => `${nom}, ${degre}: ${notes}`,
    autre: 'Other chord',
    autreChoisi: (nom: string, degre: string) => `Other chord: ${nom}, ${degre}`,
  },

  tous: {
    titre: 'All chords',
    quoi: 'the root, then the chord; in bright, those of the key',
    fondamentale: 'Root',
    retour: 'Back',
  },

  progression: {
    titre: 'Progression',
    quoi: 'drag to move, pull an edge to lengthen',
    accord: (n: number, nom: string, duree: string) => `Chord ${n}: ${nom}, ${duree}`,
    mesures: (n: number) => `${n} bar${s(n)}`,
    temps: (n: number) => `${n} beat${s(n)}`,
    ajouter: 'Chord',
    ajouterQuoi: (nom: string) => `Add a chord: ${nom}`,
    pleine: (n: number) => `${n} chord${s(n)} max`,
  },

  couleur: {
    titre: 'Its color',
    notes: { nom: 'Notes', etiquette: 'How many notes', choix: ['3', '7th', '9th', 'sus'] },
    renversement: { nom: 'Inversion', etiquette: 'The inversion' },
    voicing: { nom: 'Spread', etiquette: 'How its notes spread' },
    octave: { nom: 'Octave', etiquette: 'The octave' },
    clavier: (notes: string) => `Its notes: ${notes}`,
    clic: 'click',
    ecouterEtPoser: 'preview and set',
    option: '⌥',
    ecouterSeulement: 'preview only',
  },
} as const;
