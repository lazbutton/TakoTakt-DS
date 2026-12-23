// TakoTakt Atelier : les textes de la nouvelle fenêtre (S60) : la barre, la boucle, le dock, les places vides. Un
// réglage, une piste, un choix portent déjà leur nom dans le registre ; ce que l'ancien cadre disait pareil est
// repris de cadre.ts.
import type { NomDeLieu } from '../etat/lieux.svelte';

const s = (n: number): string => (n > 1 ? 's' : '');

export const FENETRE = {
  app: 'TakoTakt Atelier',
  lieux: {
    nom: 'Les lieux',
    noms: { composer: 'Composer', jouer: 'Jouer', sculpter: 'Sculpter', mixer: 'Mixer' },
  },
  modes: { nom: 'Le mode : simple ou complet', noms: ['Simple', 'Complet'] },
  /** Une note jouée sur une piste qu'on n'entend pas. */
  silences: {
    coupee: (piste: string) => `La piste ${piste} est coupée : on ne l’entend pas`,
    parLaScene: (piste: string) => `La scène coupe la piste ${piste} : on ne l’entend pas`,
    unRetourSeul: (piste: string) => `Un retour s’écoute seul : de ${piste}, on n’entend que ce qu’elle lui envoie`,
    uneAutreSeule: (piste: string) => `Une autre piste s’écoute seule : on n’entend pas ${piste}`,
  },
  barre: {
    depart: 'Revenir au départ',
    garder: 'Garder ce que je joue',
    rienAGarder: 'Rien à garder : joue pendant la lecture',
    tonalite: (nom: string) => `Tonalité : ${nom}`,
    tonaliteMenu: 'La tonique, puis le mode',
    manettes: 'Contrôleurs',
    apc: 'APC',
    minilab: 'MiniLab',
    bcr: 'BCR32',
    branche: (nom: string) => `${nom} : branché`,
    absent: (nom: string) => `${nom} : absent`,
    lies: 'Liés : choisir une piste sur l’un la choisit sur l’autre',
    libres: 'Indépendants : chacun garde sa piste',
    /** Ce que l'ancienne barre montrait toujours, et qui ne se dit ici que quand ça va mal. */
    alerte: {
      charge: (pour100: number) => `Le calcul du son prend ${pour100} % du temps : il peut décrocher`,
      decrochages: (n: number) => `Le son a décroché ${n} fois`,
    },
  },
  boucle: {
    nom: 'La boucle',
    titre: 'La boucle',
    mesures: (n: number) => `${n} mesure${s(n)}`,
    regarder: (n: number) => `Regarder la mesure ${n}`,
    progression: 'Progression',
    choisirProgression: 'Choisir la progression',
    accord: (nom: string, degre: string) => `Accord ${nom}, ${degre}`,
    dureeMesures: (n: number) => `${n} mes.`,
    dureeTemps: (n: number) => `${n} t.`,
    choisir: (piste: string) => `Choisir ${piste}`,
    motif: (piste: string) => `Le motif de ${piste}`,
  },
  dock: {
    nom: (piste: string) => `Le son de ${piste}`,
    changer: 'Changer',
    varier: 'Varier ce son',
    macros: 'Les huit macros',
    macro: (n: number, nom: string) => `Macro ${n}, ${nom}`,
    tranche: 'La tranche',
    /** Un panoramique au centre. */
    centre: 'C',
    isoler: (piste: string) => `${piste} : écoute seule`,
    molette: 'MiniLab · la molette',
    molettes: 'MiniLab · les 8 molettes',
    sansFiche: ['son neuf', 'son de la DS', 'kit neuf'],
  },
  feuilles: { fermer: 'Fermer' },
  /** Le mot d'un lieu ou d'une feuille dont la place est encore vide. */
  vides: {
    lieux: {
      composer: 'La grille de la piste viendra ici',
      accords: 'Les accords de la tonalité viendront ici',
      jouer: 'Les scènes et les faders viendront ici',
      'composer-complet': 'Le rouleau viendra ici',
      'jouer-complet': 'Le déroulé viendra ici',
      sculpter: 'Le fil du son viendra ici',
      mixer: 'Les tranches viendront ici',
    } satisfies Record<NomDeLieu, string>,
    feuille: (nom: string) => `La feuille « ${nom} » viendra ici`,
  },
} as const;
