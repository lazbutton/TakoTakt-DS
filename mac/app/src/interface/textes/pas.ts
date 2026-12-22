// TakoTakt Atelier : les textes de l'écran Pas (S21). Un réglage, une piste, un choix portent déjà leur nom
// dans le registre.
const s = (n: number): string => (n > 1 ? 's' : '');

export const PAS = {
  rouleau: (piste: string) => `${piste} : les notes`,
  comment:
    'Flèches de côté : un autre pas. Option et flèches : déplacer. Maj et flèches : choisir plusieurs pas. ' +
    'Entrée : poser ou effacer. Plus et moins : la durée.',
  clavier: 'Clavier : écouter une note, double clic pour recentrer',
  derriere: 'Derrière',
  mesures: (de: number, a: number) => (de === a ? `${de}` : `${de}–${a}`),
  mesuresAvant: 'Mesures d’avant',
  mesuresApres: 'Mesures d’après',
  voie: (nom: string) => `${nom} : changer ce que montre cette voie`,
  /** Le titre du module : le pas choisi, et combien d'autres avec lui. */
  pas: (nom: string, autres: number) => (autres === 0 ? `Pas ${nom}` : `Pas ${nom} + ${autres}`),
  /** Ce que dit un lecteur d'écran du pas choisi. */
  dit: (nom: string, notes: string, autres: number) =>
    `Pas ${nom}, ${notes === '' ? 'vide' : notes}${autres === 0 ? '' : `, et ${autres} autre${s(autres)}`}`,
  note: 'Note',
  notes: 'Notes',
  auHasard: 'Au hasard',
  ms: 'ms',
  /** Un pas qui glisse, quand le son n'a pas de temps de glissé : les deux notes sont liées, la hauteur saute. */
  liee: 'Liée',
  coteDs: 'Côté DS, les verrous ne s’entendent pas',
  velocite: 'Vélocité',
  elan: 'Élan',
  verrouiller: 'Verrouiller',
  verrou: 'Ce que ce pas verrouille',
  liberer: (nom: string) => `Libérer ${nom}`,
  toutLiberer: 'Tout libérer',
  retour: '‹ Retour',
  sous: (nom: string) => `${nom} ›`,
  motif: 'Motif',
  leMotif: 'Les pas du motif',
  scenes: 'Scènes',
  enMesures: 'en mesures',
  scene: (n: number) => `Scène ${n}`,
  lancer: (n: number, nom: string) => `Scène ${n} : ${nom}`,
  joueDansLaScene: (piste: string, scene: string) => `${piste} dans ${scene}`,
  dureeDeLaScene: (scene: string) => `${scene} : sa durée`,
  ajouterUneScene: 'Ajouter une scène',
  menuDeLaScene: (scene: string) => `${scene} : renommer, déplacer, supprimer`,
  nomDeLaScene: 'Le nom de la scène',
  menu: {
    renommer: 'Renommer',
    dupliquer: 'Dupliquer',
    avancer: 'Vers la gauche',
    reculer: 'Vers la droite',
    supprimer: 'Supprimer',
  },
  batterie: 'Les frappes se posent dans Son',
  allerALaBatterie: 'Ouvrir Son',
} as const;
