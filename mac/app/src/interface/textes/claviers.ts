// TakoTakt Atelier : les textes des claviers MIDI, de l'horloge et de la capture (S40).
import { FINE } from '../../gen/registre';

const s = (n: number): string => (n > 1 ? 's' : '');
const bpm = (tempo: number): string => `${tempo.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${FINE}BPM`;

export const CLAVIERS = {
  capturer: 'Capturer ce qu’on vient de jouer',
  rienACapturer: 'Capturer ce qu’on vient de jouer : joue pendant la lecture',
  capture: (n: number, piste: string) => `${n} pas posé${s(n)} : ${piste}`,
  horloge: {
    interne: 'Horloge interne. Cliquer : suivre une horloge MIDI',
    aucune: 'Suit l’horloge MIDI : rien n’arrive. Cliquer : horloge interne',
    recue: (tempo: number) => `Suit l’horloge MIDI : ${bpm(tempo)}, elle attend son départ. Cliquer : horloge interne`,
    suivie: (tempo: number) => `Suit l’horloge MIDI : ${bpm(tempo)}. Cliquer : horloge interne`,
    tempo: 'Tempo de l’horloge reçue',
  },
  /** La page Claviers des réglages. */
  page: {
    titre: 'Claviers MIDI',
    aucun: 'Aucun clavier branché. Celui du Mac joue toujours.',
    sansMoteur: 'Le moteur n’est pas là : les claviers viendront avec lui.',
    reseau: 'réseau',
    ecoute: 'Écouté',
    ecouter: (nom: string) => `Écouter ${nom}`,
    joue: (nom: string) => `Ce que joue ${nom}`,
    choisie: 'La piste choisie',
    canal: 'Par canal, comme la DS',
    mene: 'Horloge',
    mener: (nom: string) => `L’horloge de ${nom} peut mener`,
    suivre: 'L’horloge d’un clavier ne mène le morceau qu’en EXT, dans la barre du haut.',
    envoi: 'Envoyer l’horloge',
    envoiDuMorceau: 'Ce morceau envoie son horloge',
    nonOui: ['Non', 'Oui'],
    versOu: 'Le port qui la reçoit',
    nullePart: 'Nulle part',
    debranche: 'Port débranché',
    ouiSansPort: 'Aucun port choisi : l’horloge ne part pas.',
    portSansEnvoi: 'Ce morceau n’envoie pas son horloge : le port ne reçoit rien.',
    macros: 'Boutons des macros',
    apprendre: 'Apprendre',
    apprendreLa: (macro: number) => `Apprendre un bouton pour la macro ${macro}`,
    tourne: 'Tourne un bouton…',
    oublier: (macro: number) => `Oublier le bouton de la macro ${macro}`,
    bouton: (numero: number, clavier: string) => `Bouton ${numero}, ${clavier}`,
    inconnu: 'clavier débranché',
    rien: '—',
  },
  /** Le menu d'une macro du dock (clic droit). */
  macro: {
    menu: (nom: string) => `${nom} : un bouton de clavier MIDI`,
    apprendre: 'Apprendre un bouton MIDI',
    oublier: (numero: number) => `Oublier le bouton ${numero}`,
    renoncer: 'Renoncer',
    sansClavier: 'Aucun clavier MIDI branché',
  },
  appris: (macro: number) => `Ce bouton mène la macro ${macro}`,
} as const;
