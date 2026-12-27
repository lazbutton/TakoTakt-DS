// TakoTakt Atelier : les textes de la bande des pistes (S105), de « Une piste de plus » et du menu d'une place. Les
// lettres de M et S sont à la fenêtre (modes.ts), « couper » et « écouter seule » s'y disent avec le nom de la piste.
import type { Sorte } from '../../modele/manettes/compo';

const LES = (noms: readonly string[]): string => noms.join(', ');

export const COMPO_PISTES = {
  titre: 'Tracks',
  combien: (n: number, places: number) => `${n} of ${places}`,
  /** Ce qui se tait et pourquoi : « Basse seule · Accords coupée ». Accordé à « piste ». */
  dit: (seules: readonly string[], coupees: readonly string[]) =>
    [seules.length === 0 ? '' : `${LES(seules)} solo`, coupees.length === 0 ? '' : `${LES(coupees)} muted`]
      .filter((x) => x !== '')
      .join(' · '),
  toutRendre: 'Unmute all',
  toutRendreDit: 'No track muted or soloed anymore',

  faders: 'Faders',
  fadersDit: 'What the track faders set',
  banques: { volumes: 'Volumes', panos: 'Pans', echo: 'Echo', reverbe: 'Reverb', macros: 'Macros' },
  /** Un pano au milieu, dans sa place : « C ». */
  centre: 'C',
  fader: (quoi: string, piste: string) => `${quoi}, ${piste}`,

  scene: 'Scene',
  sceneDit: (nom: string) => `The loop’s scene: ${nom}`,
  sceneAttend: (nom: string) => `${nom}…`,
  sceneAttendDit: (nom: string) => `${nom} is waiting for its bar`,
  scenes: 'Choose the loop’s scene',
  uneScene: (rang: number, nom: string) => `${rang} · ${nom}`,

  mixage: 'Mixer',
  replier: 'Close',

  choisir: (nom: string) => `Choose ${nom}`,
  /** En Live, un clic sur une place la coupe. */
  couper: (nom: string) => `Mute ${nom}`,
  seule: (nom: string) => `Solo ${nom}`,
  placeDit: 'Right-click: its menu. Drag: move it.',
  libre: (place: number) => `Track ${place}`,
  ajouter: (place: number) => `Add track ${place}`,
  general: 'Master',
  crete: (db: string) => `peak ${db}`,
  reperes: 'APC · THE 8 BOTTOM BUTTONS, THE 8 FADERS',
  /** Le même, quand les boutons du bas ne choisissent pas : ce qu'ils font, et si Shift l'y a gardé. */
  reperesBas: (role: 'couper' | 'isoler' | 'effacer', garde: boolean) => {
    const fait = { couper: 'MUTE', isoler: 'SOLO', effacer: 'CLEAR, REMOVE' }[role];
    return `APC · BOTTOM: ${fait}${garde ? ' (LATCHED)' : ''} · THE 8 FADERS`;
  },

  menu: {
    nom: (nom: string) => `${nom} menu`,
    renommer: 'Track name',
    teintes: 'Color',
    teinte: {
      rose: 'Pink',
      bleu: 'Blue',
      vert: 'Green',
      violet: 'Violet',
      cyan: 'Cyan',
      ambre: 'Amber',
      menthe: 'Mint',
      lilas: 'Lilac',
    },
    dupliquer: 'Duplicate',
    vers: (place: number) => `to slot ${place}`,
    aGauche: 'Move left',
    aDroite: 'Move right',
    vider: 'Clear pattern',
    retirer: 'Remove track',
  },

  nouvelle: {
    titre: 'New track',
    place: (place: number) => `slot ${place}`,
    /** Les pistes se suivent sans trou : demandée plus loin, elle ira à la première place libre. */
    ira: (place: number) => `goes to slot ${place}`,
    premierSon: 'its first sound',
    autreSon: (son: string) => `${son}: create the track and choose another sound`,
    sortes: 'Track type',
    sorte: {
      batterie: { nom: 'Drums', quoi: 'Eight drums, one kit.' },
      basse: { nom: 'Bass', quoi: 'One note, on the chords.' },
      accords: { nom: 'Chords', quoi: 'Plays the progression.' },
      arpege: { nom: 'Arp', quoi: 'Arpeggiates the progression.' },
      melodie: { nom: 'Melody', quoi: 'Free notes, in the scale.' },
    } satisfies Record<Sorte, { nom: string; quoi: string }>,
  },
  /** Ce qui ne se peut pas. */
  plusDePlace: 'Eight tracks: no room left',
  plusDInstrument: 'The last slot only takes Drums',
} as const;
