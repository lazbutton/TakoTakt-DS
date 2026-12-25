// TakoTakt Atelier : les textes de la grille de Compo (S104). Ce qu'elle dit comme celle de Composer (une case, un
// accord, une octave, Idées, Doubler, les pads de l'APC) reste dans composer.ts ; le nom d'une piste, d'un son, d'un
// fût, d'une note vient du projet et du registre.
export const COMPO_GRILLE = {
  aide:
    'Arrows: another step, or the note higher or lower. Shift and arrows: length. Option and arrows: ' +
    'move. Enter: add or remove. Delete: remove. Command A: select all. Command C, X, V, D: copy, ' +
    'cut, paste, duplicate after.',
  aucune: 'No track to write',
  /** Le son de la piste, dans l'en-tête. */
  son: (nom: string) => `Change sound: ${nom}`,
  vider: 'Clear pattern',
  /** Une case, quand la grille montre plusieurs mesures : « Kick, mesure 2, pas 5 ». */
  case: (rangee: string, mesure: number, pas: number) => `${rangee}, bar ${mesure}, step ${pas}`,
  /** Le nom d'un fût, à gauche de sa rangée. */
  couperFut: (nom: string) => `Mute ${nom}`,
  couperDit: 'Mute this drum; with Option, solo it',
  mesure: (n: number) => `Bar ${n}`,
  ajouter: (n: number) => `Add bar ${n}`,
  ajouterDit: 'Extend the pattern to there: it repeats what you heard',
  retirer: (n: number) => `Remove bar ${n}`,
  notes: 'Notes',
  lesquelles: ['Scale', 'All'],
  voir: 'Show',
  mesures: 'bars',
  combien: ['1', '2', '4'],
  force: 'Velocity',
  /** Sous « Force » : une barre par note, ou par frappe du fût. */
  chaqueNote: 'each note',
  voie: (quoi: string) => `Velocity: ${quoi}`,
} as const;
