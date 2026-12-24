// TakoTakt Atelier : les textes de la bande des pistes (S105), de « Une piste de plus » et du menu d'une place. Les
// lettres de M et S sont à la fenêtre (modes.ts), « couper » et « écouter seule » s'y disent avec le nom de la piste.
import type { Sorte } from '../../modele/manettes/compo';

const LES = (noms: readonly string[]): string => noms.join(', ');

export const COMPO_PISTES = {
  titre: 'Les pistes',
  combien: (n: number, places: number) => `${n} sur ${places}`,
  /** Ce qui se tait et pourquoi : « Basse seule · Accords coupée ». Accordé à « piste ». */
  dit: (seules: readonly string[], coupees: readonly string[]) =>
    [
      seules.length === 0 ? '' : `${LES(seules)} ${seules.length > 1 ? 'seules' : 'seule'}`,
      coupees.length === 0 ? '' : `${LES(coupees)} ${coupees.length > 1 ? 'coupées' : 'coupée'}`,
    ]
      .filter((x) => x !== '')
      .join(' · '),
  toutRendre: 'Tout rendre',
  toutRendreDit: 'Plus aucune piste coupée ni écoutée seule',

  faders: 'Les faders',
  fadersDit: 'Ce que règlent les faders des pistes',
  banques: { volumes: 'Volumes', panos: 'Panos', echo: 'Écho', reverbe: 'Réverbe', macros: 'Macros' },
  /** Un pano au milieu, dans sa place : « C ». */
  centre: 'C',
  fader: (quoi: string, piste: string) => `${quoi}, ${piste}`,

  scene: 'Scène',
  sceneDit: (nom: string) => `La scène de la boucle : ${nom}`,
  sceneAttend: (nom: string) => `${nom}…`,
  sceneAttendDit: (nom: string) => `${nom} attend sa mesure`,
  scenes: 'Choisir la scène de la boucle',
  uneScene: (rang: number, nom: string) => `${rang} · ${nom}`,

  mixage: 'Mixage',
  replier: 'Replier',

  choisir: (nom: string) => `Choisir ${nom}`,
  /** En Live, un clic sur une place la coupe. */
  couper: (nom: string) => `Couper ${nom}`,
  seule: (nom: string) => `Écouter ${nom} seule`,
  placeDit: 'Clic droit : son menu. Glisser : la déplacer.',
  libre: (place: number) => `Piste ${place}`,
  ajouter: (place: number) => `Ajouter la piste ${place}`,
  general: 'Général',
  crete: (db: string) => `crête ${db}`,
  reperes: 'APC · LES 8 BOUTONS DU BAS, LES 8 FADERS',
  /** Le même, quand les boutons du bas ne choisissent pas : ce qu'ils font, et si Shift l'y a gardé. */
  reperesBas: (role: 'couper' | 'isoler' | 'effacer', garde: boolean) => {
    const fait = { couper: 'COUPER', isoler: 'ÉCOUTER SEULE', effacer: 'VIDER, RETIRER' }[role];
    return `APC · EN BAS : ${fait}${garde ? ' (GARDÉ)' : ''} · LES 8 FADERS`;
  },

  menu: {
    nom: (nom: string) => `Le menu de ${nom}`,
    renommer: 'Le nom de la piste',
    teintes: 'Sa teinte',
    teinte: {
      rose: 'Rose',
      bleu: 'Bleu',
      vert: 'Vert',
      violet: 'Violet',
      cyan: 'Cyan',
      ambre: 'Ambre',
      menthe: 'Menthe',
      lilas: 'Lilas',
    },
    dupliquer: 'Dupliquer',
    vers: (place: number) => `vers la place ${place}`,
    aGauche: 'Déplacer à gauche',
    aDroite: 'Déplacer à droite',
    vider: 'Vider le motif',
    retirer: 'Retirer la piste',
  },

  nouvelle: {
    titre: 'Nouvelle piste',
    place: (place: number) => `place ${place}`,
    /** Les pistes se suivent sans trou : demandée plus loin, elle ira à la première place libre. */
    ira: (place: number) => `ira à la place ${place}`,
    premierSon: 'son premier son',
    autreSon: (son: string) => `${son} : créer la piste et choisir un autre son`,
    sortes: 'La sorte de la piste',
    sorte: {
      batterie: { nom: 'Batterie', quoi: 'Huit fûts, un kit.' },
      basse: { nom: 'Basse', quoi: 'Une note, sur les accords.' },
      accords: { nom: 'Accords', quoi: 'Plaque la progression.' },
      arpege: { nom: 'Arpège', quoi: 'Égrène la progression.' },
      melodie: { nom: 'Mélodie', quoi: 'Des notes libres, dans la gamme.' },
    } satisfies Record<Sorte, { nom: string; quoi: string }>,
  },
  /** Ce qui ne se peut pas. */
  uneBatterie: 'Une seule batterie par morceau',
  plusDePlace: 'Huit pistes : il n’y a plus de place',
  plusDInstrument: 'Sept instruments au plus : la huitième piste est la batterie',
} as const;
