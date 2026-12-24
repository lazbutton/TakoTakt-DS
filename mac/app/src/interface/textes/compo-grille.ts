// TakoTakt Atelier : les textes de la grille de Compo (S104). Ce qu'elle dit comme celle de Composer (une case, un
// accord, une octave, Idées, Doubler, les pads de l'APC) reste dans composer.ts ; le nom d'une piste, d'un son, d'un
// fût, d'une note vient du projet et du registre.
export const COMPO_GRILLE = {
  aide:
    'Flèches : un autre pas, ou la note plus haut ou plus bas. Maj et flèches : la durée. Option et flèches : ' +
    'déplacer. Entrée : poser ou retirer. Suppr : retirer. Commande A : tout choisir. Commande C, X, V, D : copier, ' +
    'couper, coller, redire à la suite.',
  aucune: 'Aucune piste à écrire',
  /** Le son de la piste, dans l'en-tête. */
  son: (nom: string) => `Changer le son : ${nom}`,
  vider: 'Vider le motif',
  /** Une case, quand la grille montre plusieurs mesures : « Kick, mesure 2, pas 5 ». */
  case: (rangee: string, mesure: number, pas: number) => `${rangee}, mesure ${mesure}, pas ${pas}`,
  /** Le nom d'un fût, à gauche de sa rangée. */
  couperFut: (nom: string) => `Couper ${nom}`,
  couperDit: 'Couper ce fût ; avec Option, l’écouter seul',
  mesure: (n: number) => `Mesure ${n}`,
  ajouter: (n: number) => `Ajouter la mesure ${n}`,
  ajouterDit: 'Allonger le motif jusque-là : il y redit ce qu’on y entendait',
  retirer: (n: number) => `Retirer la mesure ${n}`,
  notes: 'Notes',
  lesquelles: ['La gamme', 'Toutes'],
  voir: 'Voir',
  mesures: 'mes.',
  combien: ['1', '2', '4'],
  force: 'Force',
  /** Sous « Force » : une barre par note, ou par frappe du fût. */
  chaqueNote: 'chaque note',
  voie: (quoi: string) => `La force : ${quoi}`,
} as const;
