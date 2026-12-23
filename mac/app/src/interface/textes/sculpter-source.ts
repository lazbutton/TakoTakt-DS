// TakoTakt Atelier : les textes des pages « La source » et « Les filtres » de Sculpter (S77).

const NOMBRES_EN_MOTS = ['une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept'] as const;

export const SOURCE = {
  source: 'La source',
  filtres: 'Les filtres et leurs enveloppes',
  /** La seconde face d'une rangée : ce qui n'y tient pas. */
  face: {
    plus: (n: number) => `⋯ ${n} de plus`,
    retour: 'Retour',
    ouvrir: (nom: string) => `${nom} : les autres réglages`,
    revenir: (nom: string) => `${nom} : revenir`,
  },

  osc: {
    titre: (n: number) => `Osc ${n}`,
    dessin: (n: number) => `L’onde de l’oscillateur ${n}`,
    table: (n: number) => `La table de l’oscillateur ${n}, en relief`,
    /** Dans le note d'une rangée. */
    coupe: 'coupé',
    porteur: 'le porteur de la FM',
    ondes: ['Scie', 'Carré', 'Triangle', 'Sinus', 'Bruit', 'Table'],
    /** Les huit tables, avec leur article : « Une table : les voyelles ». */
    tables: [
      'les voyelles',
      'le verre',
      'les formes',
      'les harmoniques',
      'la résonance',
      'l’orgue',
      'l’impulsion',
      'la cloche',
    ],
    uneTable: (nom: string) => `Une table : ${nom}`,
    voix: (onde: string, n: number) => `${onde}, ${NOMBRES_EN_MOTS[n - 1] ?? n} voix`,
    octave: (onde: string, octaves: number) =>
      `${onde}, ${NOMBRES_EN_MOTS[Math.abs(octaves) - 1] ?? Math.abs(octaves)} octave${Math.abs(octaves) > 1 ? 's' : ''} ${
        octaves > 0 ? 'au-dessus' : 'en dessous'
      }`,
    demiTons: (onde: string, n: number) =>
      `${onde}, ${Math.abs(n)} demi-ton${Math.abs(n) > 1 ? 's' : ''} ${n > 0 ? 'au-dessus' : 'en dessous'}`,
    /** Les noms qui s'écrivent autrement que dans le registre. */
    noms: { demi_tons: 'Demi-tons' },
    eteint: (n: number) => `L’oscillateur ${n} est coupé`,
    seul: (n: number) => `Une seule voix : l’unisson de l’oscillateur ${n} est à « Non »`,
    enVoix: 'En unisson « Voix », la stéréo est celle de l’oscillateur 1',
    enFm: 'En FM, le premier oscillateur est un sinus, à moins d’être une table',
  },

  melange: {
    titre: 'Mélange',
    note: 'ce que chacun pèse',
    dessin: 'Les harmoniques du mélange',
    noms: {
      bruit_sorte: 'Bruit : sorte',
      bruit_frequence: 'Bruit : bande',
      sub_octave: 'Sub : octave',
      sub_onde: 'Sub : onde',
      unisson: 'Unisson',
      glisse_loi: 'Glisse : loi',
      fm: 'FM',
    } as Readonly<Record<string, string>>,
    /** Ce que l'unisson empile, en un mot : « Oscillateurs » ne tient pas dans une cellule. */
    unissons: ['Osc.', 'Voix'],
    sansBruit: 'Aucun bruit : son niveau est à 0 et aucun oscillateur n’est en onde Bruit',
    pasEnBande: 'Il faut du bruit, et de la sorte « Bande »',
    sansSub: 'Le sous-oscillateur est à 0',
    seul: 'Il n’y a rien à empiler : l’unisson de l’oscillateur 1 est à « Non »',
    sansGlisse: 'Aucune glisse : sa durée est à « Non »',
  },

  filtre: {
    titre: (n: number) => `Filtre ${n}`,
    /** Ce que fait chaque type, dans l'ordre du registre. */
    types: [
      'passe-bas, 12 dB',
      'passe-bas, 24 dB',
      'passe-haut',
      'passe-bande',
      'coupe-bande',
      'un peigne',
      'un formant : une voyelle',
      'passe-bas de la DS',
      'passe-bande de la DS',
      'passe-haut de la DS',
    ],
    coupe: 'coupé',
    eteint: (n: number) => `Le filtre ${n} est coupé`,
    env: 'Env.',
    vers: 'Vers',
    /** Le routage : le filtre 1 va dans le 2 (en série), ou chacun à la sortie (en parallèle). */
    routage: ['Filtre 2', 'Sortie'],
  },

  enveloppe: {
    titre: 'Enveloppe',
    volume: 'du volume',
    filtre: 'du filtre',
    maintien: 'Maintien',
    courbeAttaque: 'Courbe att.',
    ampli: { volume: 'Volume', pano: 'Pano', velocite: 'Vélo.', molette: 'Molette' } as Readonly<
      Record<string, string>
    >,
    sansSuite: 'Rien ne suit cette enveloppe : « Env. » est à 0 sur les deux filtres, et aucun fil ne part d’elle',
  },
} as const;
