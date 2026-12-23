// TakoTakt Atelier : les textes de Jouer (S69) : la matrice, les scènes, « En ce moment », les faders, le live. Le nom
// d'une piste, d'un fût, d'un réglage vient du registre.
import { FINE } from '../../gen/registre';
import type { Banque, EffetDose, EffetTenu } from '../../modele/manettes/types';

const s = (n: number): string => (n > 1 ? 's' : '');

export const JOUER = {
  matrice: {
    nom: 'Ce qui joue dans chaque scène',
    parFut: 'la batterie, fût par fût',
    /** Une case : la colonne, dans la scène. */
    joue: (colonne: string, rang: number, scene: string) => `${colonne} dans la scène ${rang}, ${scene}`,
    choisir: (piste: string) => `Choisir ${piste}`,
  },
  scenes: {
    titre: 'Les scènes',
    compte: (n: number, max: number) => `${n} sur ${max}`,
    scene: (n: number) => `Scène ${n}`,
    lancer: (rang: number, nom: string) => `Lancer la scène ${rang}, ${nom}`,
    annuler: (rang: number, nom: string) => `Ne plus lancer la scène ${rang}, ${nom}`,
    ensuite: 'ensuite',
    mesures: (n: number) => `${n} mes.`,
    duree: (rang: number, nom: string) => `La durée de la scène ${rang}, ${nom}`,
    dureeEnMesures: (n: number) => `${n} mesure${s(n)}`,
    ajouter: 'Ajouter une scène',
    neuve: 'Scène',
    menu: (rang: number, nom: string) => `Scène ${rang}, ${nom} : la nommer, la déplacer, la retirer`,
    nomDeLaScene: 'Le nom de la scène',
    actions: {
      nommer: 'Nommer',
      doubler: 'Doubler',
      avancer: 'Monter',
      reculer: 'Descendre',
      retirer: 'Retirer',
    },
  },
  moment: {
    titre: 'En ce moment',
    mesure: 'mesure',
    sur: (n: number) => `sur ${n}`,
    reste: (n: number) => `Encore ${n} mesure${s(n)}`,
    arret: 'à l’arrêt',
    boucle: 'la boucle tourne',
    ensuite: 'Ensuite',
    fin: 'la fin',
    rien: 'rien',
    dans: (n: number) => `dans ${n} mes.`,
    suivante: 'Suivante',
    annuler: 'Annuler',
    duDebut: 'Lire du début',
    depart: 'Quand part une scène lancée',
    departs: ['à la mesure', 'aux 4 mes.', 'à la fin'],
  },
  faders: {
    titre: 'Les faders',
    banque: 'Ce que règlent les faders',
    banques: {
      volumes: 'Volumes',
      panos: 'Panos',
      echo: 'Écho',
      reverbe: 'Réverbe',
      macros: 'Macros',
    } satisfies Record<Banque, string>,
    pourTous: 'ce qu’ils règlent, pour les huit colonnes',
    macrosDe: (piste: string) => `les huit macros : ${piste}`,
    couper: (nom: string) => `Couper ${nom}`,
    isoler: (nom: string) => `N’écouter que ${nom}`,
    general: 'Général',
    crete: (db: string) => `crête ${db}`,
    /** Un panoramique au centre. */
    centre: 'C',
  },
  live: {
    titre: 'Le live',
    partout: 'sur tout le morceau',
    aTenir: 'À tenir',
    auRepos: 'au repos',
    pourCent: (n: number) => `${n}${FINE}%`,
    remettre: (nom: string) => `Remettre ${nom} au repos`,
    doses: {
      filtre: 'Filtre',
      echo: 'Écho',
      reverbe: 'Réverbe',
      distorsion: 'Distorsion',
    } satisfies Record<EffetDose, string>,
    /** Le nom du pad, et ce qu'on entend tant qu'on le tient. */
    tenus: {
      break: ['Break', 'kick et basse coupés'],
      roulement: ['Roulement', 'la caisse roule'],
      gel: ['Gel', 'le son se fige'],
      hachoir: ['Hachoir', 'haché en rythme'],
      bits: ['Bits', 'écrasé, 8 bits'],
      flanger: ['Flanger', 'le jet qui passe'],
      grains: ['Grains', 'en éclats'],
      infini: ['Infini', 'l’écho tourne sans fin'],
    } satisfies Record<EffetTenu, readonly [string, string]>,
    tenu: (nom: string, quoi: string) => `${nom}, ${quoi}`,
    tenir: (nom: string, quoi: string) => `${nom} : ${quoi}`,
  },
  morceau: {
    titre: 'Le morceau',
    duree: (secondes: number) => {
      const [m, r] = [Math.floor(secondes / 60), Math.floor(secondes % 60)];
      return m === 0 ? `${r} s` : `${m} min ${String(r).padStart(2, '0')}`;
    },
    exporter: 'Exporter',
  },
  manettes: {
    pads: 'APC · les pads',
    faders: 'APC · les 9 faders',
    scenes: 'APC · à droite, MiniLab · pads B',
    scenesApc: 'APC · à droite',
    scenesMinilab: 'MiniLab · pads B',
    live: 'MiniLab · les faders, les pads A',
  },
} as const;
