// TakoTakt Atelier : les textes de Jouer (S69) : la matrice, les scènes, « En ce moment », les faders, le live. Le nom
// d'une piste, d'un fût, d'un réglage vient du registre.
import type { Banque, EffetDose, EffetTenu } from '../../modele/manettes/types';

const s = (n: number): string => (n > 1 ? 's' : '');

export const JOUER = {
  matrice: {
    nom: 'What plays in each scene',
    parFut: 'the drums, one by one',
    /** Une case : la colonne, dans la scène. */
    joue: (colonne: string, rang: number, scene: string) => `${colonne} in scene ${rang}, ${scene}`,
    choisir: (piste: string) => `Choose ${piste}`,
  },
  scenes: {
    titre: 'Scenes',
    compte: (n: number, max: number) => `${n} of ${max}`,
    scene: (n: number) => `Scene ${n}`,
    lancer: (rang: number, nom: string) => `Launch scene ${rang}, ${nom}`,
    annuler: (rang: number, nom: string) => `Cancel scene ${rang}, ${nom}`,
    ensuite: 'next',
    mesures: (n: number) => `${n} bar${s(n)}`,
    duree: (rang: number, nom: string) => `Length of scene ${rang}, ${nom}`,
    dureeEnMesures: (n: number) => `${n} bar${s(n)}`,
    ajouter: 'Add a scene',
    neuve: 'Scene',
    menu: (rang: number, nom: string) => `Scene ${rang}, ${nom}: rename, move, remove`,
    nomDeLaScene: 'Scene name',
    actions: {
      nommer: 'Rename',
      doubler: 'Duplicate',
      avancer: 'Move up',
      reculer: 'Move down',
      retirer: 'Remove',
    },
  },
  moment: {
    titre: 'Now',
    mesure: 'bar',
    sur: (n: number) => `of ${n}`,
    reste: (n: number) => `${n} more bar${s(n)}`,
    arret: 'stopped',
    boucle: 'the loop plays',
    ensuite: 'Next',
    fin: 'the end',
    rien: 'nothing',
    dans: (n: number) => `in ${n} bar${s(n)}`,
    suivante: 'Next',
    annuler: 'Cancel',
    duDebut: 'Play from start',
    depart: 'When a launched scene starts',
    departs: ['next bar', 'next 4 bars', 'at end', 'next 8 bars'],
  },
  faders: {
    titre: 'Faders',
    banque: 'What the faders set',
    banques: {
      volumes: 'Volumes',
      panos: 'Pans',
      echo: 'Echo',
      reverbe: 'Reverb',
      macros: 'Macros',
    } satisfies Record<Banque, string>,
    pourTous: 'what they set, for all eight columns',
    macrosDe: (piste: string) => `the eight macros: ${piste}`,
    couper: (nom: string) => `Mute ${nom}`,
    isoler: (nom: string) => `Solo ${nom}`,
    general: 'Master',
    crete: (db: string) => `peak ${db}`,
    /** Un panoramique au centre. */
    centre: 'C',
  },
  live: {
    titre: 'Live',
    partout: 'on the whole song',
    aTenir: 'Hold',
    auRepos: 'idle',
    pourCent: (n: number) => `${n}%`,
    remettre: (nom: string) => `Reset ${nom}`,
    doses: {
      filtre: 'Filter',
      echo: 'Echo',
      reverbe: 'Reverb',
      distorsion: 'Distortion',
    } satisfies Record<EffetDose, string>,
    /** Le nom du pad, et ce qu'on entend tant qu'on le tient. */
    tenus: {
      break: ['Break', 'kick and bass muted'],
      roulement: ['Roll', 'the snare rolls'],
      gel: ['Freeze', 'the sound freezes'],
      hachoir: ['Chop', 'chopped in time'],
      bits: ['Bits', 'crushed, 8 bits'],
      flanger: ['Flanger', 'the jet going by'],
      grains: ['Grains', 'shattered'],
      infini: ['Infinite', 'the echo loops forever'],
    } satisfies Record<EffetTenu, readonly [string, string]>,
    tenu: (nom: string, quoi: string) => `${nom}, ${quoi}`,
    tenir: (nom: string, quoi: string) => `${nom}: ${quoi}`,
  },
  morceau: {
    titre: 'Song',
    duree: (secondes: number) => {
      const [m, r] = [Math.floor(secondes / 60), Math.floor(secondes % 60)];
      return m === 0 ? `${r} s` : `${m} min ${String(r).padStart(2, '0')}`;
    },
    exporter: 'Export',
  },
  manettes: {
    pads: 'APC · pads',
    faders: 'APC · the 9 faders',
    scenes: 'APC · right, MiniLab · pads B',
    scenesApc: 'APC · right',
    scenesMinilab: 'MiniLab · pads B',
    live: 'MiniLab · faders, pads A',
  },
} as const;
