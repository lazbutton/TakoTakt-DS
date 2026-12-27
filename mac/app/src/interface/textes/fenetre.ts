// TakoTakt Atelier : les textes de la nouvelle fenêtre (S60) : la barre, la boucle, le dock, les places vides. Un
// réglage, une piste, un choix portent déjà leur nom dans le registre ; ce que l'ancien cadre disait pareil est
// repris de cadre.ts.
const s = (n: number): string => (n > 1 ? 's' : '');

export const FENETRE = {
  app: 'TakoTakt Atelier',
  /** Une note jouée sur une piste qu'on n'entend pas. */
  silences: {
    coupee: (piste: string) => `Track ${piste} is muted: you can’t hear it`,
    parLaScene: (piste: string) => `The scene mutes track ${piste}: you can’t hear it`,
    unRetourSeul: (piste: string) => `A return is soloed: of ${piste}, you only hear what it sends there`,
    uneAutreSeule: (piste: string) => `Another track is soloed: you can’t hear ${piste}`,
  },
  barre: {
    mini: 'Mini screen',
    depart: 'Back to the start',
    garder: 'Capture',
    rienAGarder: 'Nothing to capture: play while the song plays',
    tonalite: (nom: string) => `Key: ${nom}`,
    tonaliteMenu: 'Root, then mode',
    manettes: 'Controllers',
    apc: 'APC',
    minilab: 'MiniLab',
    bcr: 'BCR32',
    branche: (nom: string) => `${nom}: connected`,
    absent: (nom: string) => `${nom}: not found`,
    lies: 'Linked: choosing a track on one chooses it on the other',
    libres: 'Independent: each keeps its own track',
    /** Ce que l'ancienne barre montrait toujours, et qui ne se dit ici que quand ça va mal. */
    alerte: {
      charge: (pour100: number) => `Audio uses ${pour100}% of its time: it may drop out`,
      decrochages: (n: number) => `Sound dropped out ${n} time${s(n)}`,
    },
  },
  boucle: {
    nom: 'Loop',
    titre: 'Loop',
    mesures: (n: number) => `${n} bar${s(n)}`,
    regarder: (n: number) => `Show bar ${n}`,
    progression: 'Progression',
    choisirProgression: 'Choose the progression',
    accord: (nom: string, degre: string) => `Chord ${nom}, ${degre}`,
    dureeMesures: (n: number) => `${n} bar${s(n)}`,
    dureeTemps: (n: number) => `${n} beat${s(n)}`,
    choisir: (piste: string) => `Choose ${piste}`,
    motif: (piste: string) => `${piste} pattern`,
  },
  dock: {
    nom: (piste: string) => `${piste} sound`,
    changer: 'Change',
    varier: 'Vary this sound',
    macros: 'The eight macros',
    macro: (n: number, nom: string) => `Macro ${n}, ${nom}`,
    tranche: 'Channel',
    /** Un panoramique au centre. */
    centre: 'C',
    isoler: (piste: string) => `Solo ${piste}`,
    molette: 'MiniLab · the knob',
    molettes: 'MiniLab · the 8 knobs',
    sansFiche: ['new sound', 'DS sound', 'new kit'],
  },
  feuilles: { fermer: 'Close' },
  /** Le mot d'un lieu ou d'une feuille dont la place est encore vide. */
  vides: {
    feuille: (nom: string) => `The “${nom}” sheet will go here`,
  },
} as const;
