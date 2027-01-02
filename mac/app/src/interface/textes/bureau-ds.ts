// Les trois appareils, et l'écran d'avant l'envoi à la DS (S653), en capitales. Ce qui se perd se dit en trois mots au plus.
import type { PerteDuMorceau, PerteDUnBras, SortDsDUnBras } from '../../modele';
import type { RaisonVersDs } from '../../pont/api';

/** Le bouton de la DS qui attend un morceau, et où il est (S652) : pieuvre/source/ui/textes.c, « Du Mac ». */
const BOUTON_DE_LA_DS = 'IMPORT';
const CHEMIN_SUR_LA_DS = `SETUP · SONG · ... · ${BOUTON_DE_LA_DS}`;

export const VERS_LA_DS = {
  appareils: { ds: 'DS', telephone: 'PHONE', mac: 'MAC' },
  /** Par où ils se rejoignent, sous leur nom. */
  par: { ds: 'CARD OR WI-FI', telephone: 'BY ICLOUD', sansTelephone: 'NOT REACHED', mac: 'HERE' },
  pistes: (n: number): string => (n === 1 ? '1 TRACK' : `${n} TRACKS`),
  toutes: 'EVERY TRACK',
  /** Son app ne sait pas encore ouvrir ce morceau. */
  pasEncore: 'DOES NOT OPEN IT YET',
  horsDuDossier: 'NOT IN ICLOUD',
  sansLui: (n: number): string => (n === 1 ? '1 WITHOUT ITS PLUG-IN' : `${n} WITHOUT THEIR PLUG-IN`),
  imprimees: (n: number): string => `${n} PRINTED`,
  sur: (n: number, total: number): string => `${n} OF ${total} TRACKS`,
  envoyer: 'SEND TO DS',

  // --- L'écran d'avant l'envoi
  titre: 'TO THE DS',
  annuler: 'BACK',
  places: ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'],
  personne: 'NOBODY',
  imprime: (nom: string): string => `${nom} PRINTED`,
  variations: ['A', 'B', 'C', 'D'],
  restent: 'LEFT OUT',
  toutVa: 'EVERY TRACK GOES',
  sorts: {
    tel_quel: 'AS IT IS',
    proche: 'SIMPLER',
    sans_plugin: 'NO PLUG-IN',
    sans_effets: 'NO EFFECTS',
    sans_machine: 'NO MACHINE',
    imprime: 'PRINTED',
    laisse: 'LEFT OUT',
  } satisfies Record<SortDsDUnBras, string>,
  pertes: {
    plugin: 'NO PLUG-IN',
    effets: 'NO EFFECTS',
    reverbe: 'NO REVERB',
    largeur: 'NO WIDTH',
    variations: 'ONE VARIATION',
    futs: 'THREE DRUMS',
    verrous: 'NO STEP SETTINGS',
    glisse: 'NO GLIDE',
    decalage: 'NO NUDGE',
    roulement: 'FEWER ROLLS',
    duree: 'SHORTER NOTES',
    part: 'NO SHORT GATES',
    division: 'STEPS MOVED',
    longueur: 'LENGTH ROUNDED',
    swing: 'NO SWING OF ITS OWN',
    energie: 'NO ENERGY',
    relance: 'NO FILLS',
    octaves: 'THREE OCTAVES',
    transposition: 'MOVED BY OCTAVES',
    egrenage: 'FASTER STRUM',
    superposes: 'ONE SLICE AT A TIME',
    sons: 'ONE SOUND FOR ALL SCENES',
    condition: 'EVERY TURN THE SAME',
    coupe: 'SAMPLE AS MADE',
    entree: 'NO INPUT',
    machine: 'ITS OWN SOUND, NO MACHINE',
  } satisfies Record<PerteDUnBras, string>,
  duMorceau: 'THE SONG',
  morceau: {
    tempo: 'WHOLE TEMPO',
    scenes: 'THE FIRST 8 SCENES',
    repart: 'SECTIONS RUN ON',
    general: 'NO EFFECTS ON ALL',
    retours: 'ONLY ECHO ON ITS RETURN',
    nom: 'SHORTER NAMES',
    echo: 'ONE ECHO TIME FOR BOTH SIDES',
  } satisfies Record<PerteDuMorceau, string>,
  rien: 'NOTHING LOST',

  // --- L'envoi
  vers: 'TO',
  /** Aucune carte, aucune DS qui attend. */
  personneLa: 'NO DS HERE YET',
  /** Ce qu'il faut faire, ligne à ligne. */
  comment: ['PUT ITS CARD IN THIS MAC', `OR PRESS ${BOUTON_DE_LA_DS} ON THE DS`, CHEMIN_SUR_LA_DS],
  sansWifi: {
    refuse: ['PUT ITS CARD IN THIS MAC', 'WI-FI IS CLOSED TO THIS APP'],
    pris: ['PUT ITS CARD IN THIS MAC', 'ANOTHER APP TAKES THE WI-FI'],
  },
  /** Des scènes ont leurs accords à elles : une DS d'avant ne sait pas lire ce morceau. Elle le dit par le Wi-Fi ; une carte, non. */
  tropVieille: ['THIS DS CANNOT READ IT YET', 'SECTIONS HAVE THEIR OWN CHORDS', 'UPDATE TAKOTAKT ON THE DS FIRST'],
  surUneCarte: ['SECTIONS HAVE THEIR OWN CHORDS', 'THE DS NEEDS THE LATEST TAKOTAKT'],
  /** Quand l'app ne sait pas encore envoyer. */
  voir: 'ON THE DS',
  part: 'SEND',
  partQuandMeme: 'SEND ANYWAY',
  prepare: 'GETTING IT READY',
  arreter: 'STOP',
  vole: (part: number): string => `${Math.round(part * 100)} %`,
  range: 'PUTTING IT AWAY',
  /** Ce que le moteur a trouvé en l'écrivant. */
  nouvelles: {
    baisse: (db: number): string => `QUIETER BY ${Math.round(db)} DB`,
    allege: 'LIGHTER SAMPLES',
    desaccorde: 'A SOUND OUT OF TUNE',
    corrige: 'THE DS CHANGED IT',
  },
  arrive: (fichier: string, vers: string): string => `${fichier} IS ON ${vers}`,
  lourd: 'TOO HEAVY · LEAVE A TRACK OUT',
  rate: {
    partie: 'THE DS IS GONE',
    pleine: 'NO ROOM ON THE CARD',
    protegee: 'THE CARD IS LOCKED',
    refuse: 'THIS DS CANNOT READ IT',
    arret: 'STOPPED',
    occupe: 'ANOTHER SONG IS ON ITS WAY',
    oublie: 'NOT SENT · TRY AGAIN',
    moteur: 'NOT SENT',
  } satisfies Record<RaisonVersDs, string>,
} as const;
