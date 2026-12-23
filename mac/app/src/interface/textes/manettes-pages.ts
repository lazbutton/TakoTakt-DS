// TakoTakt Atelier : les mots des pages Contrôleurs (feuilles/manettes/, grille/Duo, Apc, Minilab, Bcr, Manettes).
// Ce que l'app dit des contrôleurs hors de ces pages est dans manettes.ts.
import { nomDeNote } from '../composants/touches';

export const MANETTES_PAGES = {
  titre: 'Contrôleurs',
  terminer: 'Terminé',
  onglets: ['Le duo', 'APC mini', 'MiniLab 3', 'BCR32', 'Réglages'] as const,
  ongletsDit: 'Les pages Contrôleurs',

  /** Les noms imprimés sur les appareils. */
  appareils: { apc: 'APC mini', minilab: 'MiniLab 3' },
  dessins: {
    apc: 'Dessin de l’APC mini',
    minilab: 'Dessin du MiniLab 3',
    bcr: 'Dessin de la BCR32',
    boutons: ['Shift', 'Hold', 'Oct −', 'Oct +'],
    sousLesPads: ['Arp', 'Pad', 'Prog', 'Boucle', 'Stop', 'Lecture', 'Enreg.', 'Tap'],
    banque: 'PADS A',
  },

  duo: {
    titre: 'L’APC écrit. Le MiniLab joue.',
    sous: 'Une seule piste est choisie, la même partout : à l’écran, sur les pads, sous les doigts.',
    choisie: 'La piste choisie',
    apc: [
      ['Les pads : la grille', 'En Composer, les pas de la piste choisie. En Jouer, les scènes.'],
      ['À droite', 'La page de huit pas. En Jouer : lancer la scène.'],
      ['En bas', 'Choisir une des huit colonnes.'],
      ['Shift', 'Tenu : ce qui est écrit sur les boutons, et l’écran le rappelle.'],
      ['Les neuf faders', 'Les volumes des huit colonnes, puis le général.'],
    ],
    minilab: [
      ['Le clavier', 'Joue la piste choisie.'],
      ['Les huit pads', 'A : huit effets à tenir. B : les scènes.'],
      ['Les huit molettes', 'Les huit macros du son.'],
      ['Les quatre faders', 'Filtre, écho, réverbe, distorsion.'],
      ['La molette et l’écran', 'Tourner : un autre son.'],
      ['Shift + un pad', 'Stop, lecture, ●, tap.'],
    ],
    ensemble: 'Ensemble',
    gestes: [
      ['Tenir un pas, jouer une note', 'Le pas prend la note, et sa force.'],
      ['Tenir un pas, tourner une molette', 'Le réglage ne vaut que pour ce pas.'],
      ['Choisir une piste sur l’un', 'L’autre suit. Détaché, le clavier garde la sienne.'],
    ],
  },

  apc: {
    titre: 'L’APC mini : la grille',
    sous: 'Sans Shift, on choisit, on écrit, on lance. Avec Shift, on fait ce qui est écrit sur le bouton.',
    shift: 'Shift tenu',
    shiftDit: 'ce que devient chaque bouton, sous son nom imprimé',
    droite: ['Scènes', 'Isoler', 'Couper', 'Garder ●', 'libre', 'Pas', 'Notes', 'Lire, arrêter'],
    bas: ['Volumes', 'Panos', 'Envois', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +'],
    vuesTitre: 'Trois vues pour les pads',
    vuesDit: 'les deux premières suivent l’écran',
    vues: [
      ['Scènes', 'Une rangée par scène, une colonne par piste. Un pad : la piste joue, ou non.'],
      ['Pas', 'Huit pas de la piste choisie. Un pad : poser ou retirer la note.'],
      ['Notes', 'Sans clavier : la gamme sur les pads, une octave par rangée.'],
    ],
    seule: 'Seule, sans MiniLab',
    astuces: [
      ['Jouer des notes', 'Shift + NOTE : les pads deviennent un clavier, dans la gamme du morceau.'],
      [
        'Régler le son',
        'Shift + DEVICE : les huit faders deviennent les huit macros. Shift + VOLUME : ils redeviennent les volumes.',
      ],
      ['Lire, garder', 'Shift + STOP ALL lit et arrête. Shift + REC ARM garde dans les pas ce qui est joué.'],
    ],
  },

  minilab: {
    titre: 'Le MiniLab 3 : l’instrument',
    sous: 'Il joue la piste choisie, règle son son, et tient le live : les effets, les scènes.',
    points: {
      clavier: [
        'Le clavier joue la piste choisie',
        'Avec ●, ce qui est joué s’écrit dans les pas. Batterie choisie : huit touches blanches, huit fûts.',
      ],
      pads: [
        'Les huit pads : le live',
        'Banque A : huit effets, tant qu’on tient ; plus on appuie, plus c’est fort. Banque B : les huit scènes.',
      ],
      molettes: (noms: readonly string[]) =>
        [
          'Les huit molettes : les macros',
          `${noms.join(', ')}… Elles tournent sans fin : aucune valeur ne saute quand on change de piste.`,
        ] as const,
      faders: [
        'Les quatre faders : le live aussi',
        'Filtre, Écho, Réverbe, Distorsion, sur tout le morceau. En bas, ils ne font rien.',
      ],
      molette: [
        'La molette et son écran',
        'Tourner : écouter le son suivant dans la boucle. Appuyer : le garder. Avec Shift : changer de piste.',
      ],
      shift: ['Shift + un pad', 'Ce qui est écrit dessous. Le pad « boucle » passe de Composer à Jouer.'],
    },
    rangees: {
      a: 'Pads A : huit effets à tenir',
      b: 'Pads B : les scènes',
      shift: 'Shift + un pad',
    },
    effets: ['Break', 'Roulement', 'Gel', 'Hachoir', 'Bits', 'Flanger', 'Grains', 'Infini'],
    avecShift: ['Arp', 'Pads A, B', 'Programme', 'Boucle', 'Stop', 'Lecture', 'Garder ●', 'Tap'],
    pasDeScene: '—',
    /** Le programme Arturia : ni la molette centrale ni Shift ne disent rien à l'app. */
    programme: 'MiniLab en programme Arturia : Shift et le pad 3, jusqu’au programme DAW.',
    apprendre: 'Ses molettes sont aux macros : « Apprendre » ne les voit pas.',
  },

  bcr: {
    titre: 'La BCR32 : le son en entier',
    sous: 'Huit macros, c’est le MiniLab. Trente-deux molettes, c’est tout le son, rangée par rangée.',
    prevu: 'Ce qui est prévu',
    points: [
      ['En haut : choisir', 'Les huit colonnes : cinq pistes, puis Kick, Caisse, Charley.'],
      ['Dessous : couper', 'La même colonne, coupée ou rendue.'],
      ['T1 à T4 : quatre pages', 'L’essentiel, la source, les filtres et les enveloppes, le mouvement.'],
      [
        '32 molettes : le son en entier',
        'Quatre rangées de huit, comme à l’écran dans Sculpter. Les couronnes montrent les valeurs.',
      ],
      ['Inst, Mixer, Play', 'Le son, le mixage (volume, pano, écho, réverbe des huit colonnes), la lecture.'],
    ],
    /** Elle n'a aucun profil : rien de tout cela ne marche encore. */
    pas: 'Pas encore prise en charge',
    pasDit: 'L’app n’a pas de profil pour la BCR32 : branchée, c’est un appareil MIDI comme un autre.',
    rangees: ['Macros', 'Source', 'Filtre', 'Enveloppe'],
    pages: ['T1', 'T2', 'T3', 'T4'],
    ecran: 'SON',
    boutons: ['Edit', 'Exit', 'Store', 'Learn', '◄', '►', 'Inst', 'Mixer', 'Reset', 'Play'],
    source: ['Onde 1', 'Onde 2', 'Demi-t.', 'Écart', 'Mélange', 'Sub', 'Bruit', 'Glisse'],
    filtre: ['Type', 'Coupure', 'Réso', 'Env.', 'Suivi', 'Satur.', 'Filtre 2', 'Mél. 1-2'],
    enveloppe: ['Attaque', 'Déclin', 'Maintien', 'Relâche', 'Volume', 'Pano', 'Écho', 'Réverbe'],
  },

  reglages: {
    titre: 'Ce qui est branché',
    sous: 'Un contrôleur garde toujours le même rôle, qu’il soit seul ou non. Brancher, débrancher : rien ne change de place.',
    cas: [
      ['Sans contrôleur', 'Tout se fait à la souris et au clavier du Mac. Rien ne manque.'],
      ['Un seul', 'Il garde son rôle. Le reste se fait à l’écran.'],
      ['Les deux', 'Chacun garde son rôle, et trois gestes s’ajoutent.'],
    ],
    autre: ['Un autre appareil MIDI', 'Apprendre un bouton : Réglages › Claviers.'],
    branche: { apc: 'branchée', minilab: 'branché', bcr: 'branchée' },
    absent: { apc: 'pas branchée', minilab: 'pas branché', bcr: 'pas branchée' },
    apc: { nom: 'APC mini mk2', role: 'La grille : les pas, les scènes, les volumes.' },
    minilab: { nom: 'MiniLab 3', role: 'L’instrument : le clavier, les macros, et le live.' },
    bcr: {
      nom: 'BCR32',
      role: 'Le son en entier : trente-deux molettes.',
      dit: 'Pas encore de profil : rien à régler.',
    },
    utiliser: (nom: string) => `Utiliser ${nom}`,
    padsSuivent: 'Les pads suivent l’écran',
    ouiNon: ['Oui', 'Non'],
    lumiere: 'Lumière des pads',
    clavier: 'Le clavier joue',
    claviers: ['la piste choisie', 'toujours la Mélodie'],
    gamme: 'Hors de la gamme',
    gammes: ['Libre', 'Ramené'],
    ensemble: { nom: 'Ensemble', dit: 'Quand plusieurs contrôleurs sont branchés.' },
    liens: ['Liés', 'Indépendants'],
    liensDit:
      'Liés : une piste choisie pour tous. Indépendants : chacun garde la sienne, le clavier peut jouer la basse pendant que l’APC écrit la batterie.',
    reperes: { nom: 'Repères', dit: 'Entourer et nommer à l’écran ce que tient chaque contrôleur.' },
  },

  /** Le dernier message d'un appareil, en clair. */
  dernier: {
    titre: 'Dernier message',
    aucun: 'Aucun message reçu',
    enfonce: 'enfoncé',
    relache: 'relâché',
    valeur: (v: number) => `à ${v}`,
    pression: (v: number) => `pression ${v}`,
    pads: (rangee: number, colonne: number) => `pad, rangée ${rangee}, colonne ${colonne}`,
    padMinilab: (banque: 'A' | 'B', n: number) => `pad ${banque}${n}`,
    bas: (n: number) => `bouton du bas ${n}`,
    droite: (n: number) => `bouton de droite ${n}`,
    shift: 'Shift',
    fader: (n: number) => `fader ${n}`,
    general: 'fader du général',
    molette: (n: number) => `molette ${n}`,
    centrale: (shift: boolean) => (shift ? 'molette centrale (Shift)' : 'molette centrale'),
    pousser: (shift: boolean) => (shift ? 'molette centrale appuyée (Shift)' : 'molette centrale appuyée'),
    shiftPad: (n: number) => `Shift + pad ${n}`,
    note: (n: number) => `note ${nomDeNote(n)}`,
    inconnu: 'bouton que l’app ne connaît pas',
    systeme: 'message de l’appareil',
  },
} as const;
