// TakoTakt Atelier : les mots des pages Contrôleurs de la fenêtre à deux modes (feuilles/manettes/compo/, planches
// compo/CompoDuo, CompoApc et CompoMinilab). Chaque phrase dit un rôle de modele/manettes/compo/ : là où une planche
// dit autre chose que le rôle, c'est le rôle qu'on écrit. Ce que les deux fenêtres disent pareil (les onglets, les noms
// imprimés, les réglages, le dernier message) est dans manettes-pages.ts.

export const COMPO_MANETTES = {
  choisie: 'La piste choisie',

  /** Les commandes nommées dans une phrase. Celles qui sont imprimées sur l'APC viennent de son profil. */
  touches: {
    unPas: 'un pas',
    uneTouche: 'une touche',
    uneMolette: 'une molette',
    laMolette: 'la molette',
    placeLibre: 'place libre',
    unePiste: 'une piste',
    piste: 'piste',
    pad: 'pad',
    padTenu: 'pad tenu',
    pads: 'pads',
    touche: 'touche',
    molette: 'molette',
    leClavier: 'le clavier',
    huitMolettes: '8 molettes',
    padsA: 'pads A',
    padsB: 'pads B',
    quatreFaders: '4 faders',
    shift: 'Shift',
    pad7: 'pad 7 ●',
    aDroite: 'à droite',
    /** Les flèches, pour qui ne les voit pas. */
    gauche: 'Flèche gauche',
    droite: 'Flèche droite',
    haut: 'Flèche haut',
    bas: 'Flèche bas',
  },

  duo: {
    titre: 'L’APC écrit et mène les pistes. Le MiniLab joue et règle le son.',
    sous: 'Une seule piste est choisie, la même partout : à l’écran, sur les pads, sous les doigts.',
    apc: {
      pas: ['Les pads : la grille', 'Huit pas de la piste choisie, ses rangées. Un pad pose ou retire.'],
      notes: ['Les pads : les notes', 'La gamme, une octave par rangée. La batterie : une colonne par fût.'],
      scenes: ['Les pads : les scènes', 'Une rangée par scène, une colonne par piste. Un pad : elle y joue, ou non.'],
      bas: ['En bas : les pistes', 'Un bouton choisit sa piste. Une place libre : une piste de plus.'],
      basLive: ['En bas : couper', 'Un bouton coupe sa piste, ou la rend.'],
      droite: [
        'À droite : ce qu’on leur fait',
        'Tenu, avec une piste : couper, écouter seule, vider. Seul : annuler, ●, lire.',
      ],
      droiteLive: ['À droite : les scènes', 'Un bouton lance la scène de sa rangée. Avec Shift : ce qui est imprimé.'],
      shift: ['Shift', 'Les flèches déplacent la grille. Volume, Pan, Send, Device : ce que règlent les faders.'],
      shiftLive: ['Shift', 'Volume, Pan, Send, Device : ce que règlent les faders.'],
      faders: ['Les neuf faders', 'Les volumes des huit pistes, puis le général.'],
    },
    minilab: {
      clavier: ['Le clavier', 'Joue la piste choisie. ● garde ce qui vient d’être joué.'],
      clavierMelodie: ['Le clavier', 'Joue toujours la Mélodie. ● garde ce qui vient d’être joué.'],
      molettes: ['Les huit molettes', 'Les huit macros du son.'],
      centrale: ['La molette et l’écran', 'Tourner : un autre son. Avec Shift : une autre piste.'],
      pads: ['Les huit pads', 'A : huit effets à tenir. B : les scènes.'],
      faders: ['Les quatre faders', 'Filtre, écho, réverbe, distorsion.'],
      shift: ['Shift + un pad', 'Compo ou Live, stop, lecture, ●, tap.'],
    },
    mains: 'Les deux mains',
    /** Deux de ces gestes tiennent un pas, et une piste de plus se demande en Compo. */
    mainsLive: 'Les deux mains, en Compo',
    gestes: {
      note: ['Tenir un pas, jouer une note', 'Le pas prend la note, et sa force.'],
      verrou: ['Tenir un pas, tourner une molette', 'Le réglage ne vaut que pour ce pas.'],
      piste: ['Une piste de plus', 'Tourner choisit sa sorte, appuyer la crée, tourner encore choisit son son.'],
      couper: [
        'Couper, sans changer de mode',
        'MUTE tenu, les boutons du bas coupent et rendent ; lâché, ils choisissent.',
      ],
    },
  },

  apc: {
    titre: 'L’APC mini : la grille et les pistes',
    sous: 'Chaque bouton fait ce qui est écrit dessous. Un bouton de droite tenu, une piste pressée : rien ne change de mode.',
    sousLive:
      'En Live, les pads sont les scènes et les boutons de droite les lancent. Avec Shift : ce qui est imprimé.',
    chaque: 'Chaque bouton',
    dessous: 'son rôle, et ce qui est imprimé dessous',
    droite: ['Effacer', 'Seule', 'Couper', 'Garder ●', 'Choisir', 'Pas', 'Notes', 'Lire, arrêter'],
    sansScene: '—',
    bas: ['Volumes', 'Panos', 'Envois', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +'],
    lesPistes: 'les pistes',
    lesPistesLive: 'couper',
    avecShift: 'avec Shift',
    vues: {
      titre: 'Deux vues pour les pads',
      pas: ['Pas', 'Huit pas, les rangées de la piste.'],
      notes: ['Notes', 'Sans clavier : la gamme, une octave par rangée.'],
    },

    groupes: {
      pistes: 'Les pistes',
      faders: 'Les faders',
      ecrire: 'Écrire',
      suite: 'Tout de suite',
      scenes: 'Les scènes',
    },

    choisir: ['La choisir', 'La grille, le son, le clavier suivent.'],
    nouvelle: ['Une piste de plus', 'Sa sorte et son son : à la molette.'],
    couper: ['Couper, rendre', 'MUTE tenu : plusieurs d’un coup.'],
    seule: ['Écouter seule', ''],
    garde: ['Couper d’un seul doigt', 'Jusqu’à SELECT. Pareil avec SOLO.'],
    vider: ['Vider son motif', 'Déjà vide : retirer la piste.'],
    volumes: ['Volumes, panos', ''],
    envois: ['Envois, ou les huit macros', 'Un fader se reprend au passage.'],

    poser: ['Poser, retirer un pas', ''],
    effacer: ['Effacer un pas', 'Ses verrous partent avec.'],
    note: ['Sa note, et sa force', ''],
    verrou: ['Un verrou', 'Ne vaut que pour ce pas.'],
    plusieurs: ['Choisir plusieurs pas', 'Pour les régler ensemble.'],
    page: ['La page de huit pas', 'Au bout : doubler (64 au plus).'],
    octave: ['Changer d’octave', ''],
    fut: ['Couper un fût', 'Un pad de sa rangée.'],
    lesVues: ['Les pads : pas, ou notes', 'Les deux vues, à gauche.'],

    annuler: ['Annuler', 'Au relâché. Avec Shift : refaire.'],
    garder: ['Garder ce qu’on a joué', ''],
    lire: ['Lire, arrêter', ''],

    /** En Live, les boutons du bas coupent déjà. */
    live: {
      couper: ['Couper, rendre', 'Un bouton du bas : sa piste se tait, ou revient.'],
      seule: ['Écouter seule', 'Les boutons du bas isolent, jusqu’à Shift et SELECT.'],
      case: ['Mettre, retirer une piste', 'Une rangée par scène, une colonne par piste.'],
      lancer: ['Lancer la scène', 'Celle de sa rangée.'],
      ecrire: ['Revenir écrire', 'Repasse en Compo, sur ses pas ou ses notes.'],
      refaire: ['Refaire', ''],
    },
  },

  minilab: {
    titre: 'Le MiniLab 3 : l’instrument',
    sous: 'Il joue la piste choisie, choisit et règle son son, et tient le live.',
    rangees: { a: 'Pads A : huit effets à tenir', b: 'Pads B : les scènes', shift: 'Shift + un pad' },
    avecShift: ['Arp', 'Pads A, B', 'Programme', 'Compo, Live', 'Stop', 'Lecture', 'Garder ●', 'Tap'],
    pasDeScene: '—',
    /** Sur son écran, pendant qu'on demande une piste de plus (avec la sorte que montre la molette). */
    nouvellePiste: (place: number) => `Piste ${place}`,

    groupes: { jouer: 'Jouer', son: 'Le son', live: 'Le live, même en Compo' },
    clavier: ['Joue la piste choisie', 'Batterie choisie : huit touches blanches, huit fûts.'],
    clavierMelodie: ['Joue toujours la Mélodie', 'C’est réglé ainsi, à la page Réglages.'],
    garder: ['Garder ce qu’on vient de jouer', 'Rien à armer avant : la boucle tourne, on joue, puis on garde.'],
    note: ['La note d’un pas', 'Le pad est sur l’APC.'],
    macros: ['Les huit macros', 'Aucune valeur ne saute quand on change de piste.'],
    son: ['Tourner : écouter le son suivant', 'Dans la boucle. Appuyer : le garder.'],
    piste: ['Une autre piste', 'Son nom et son son sur l’écran.'],
    effets: ['Huit effets, tant qu’on tient', 'Plus on appuie, plus c’est fort.'],
    scenes: ['Les scènes', 'Un pad lance sa scène.'],
    faders: ['Filtre, écho, réverbe, distorsion', 'Sur tout le morceau. En bas, ils ne font rien.'],
  },
} as const;
