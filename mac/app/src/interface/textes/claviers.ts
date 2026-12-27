// TakoTakt Atelier : les textes des claviers MIDI, de l'horloge et de la capture (S40).
import { FINE } from '../../gen/registre';

const s = (n: number): string => (n > 1 ? 's' : '');
const bpm = (tempo: number): string => `${tempo.toLocaleString('en-US', { maximumFractionDigits: 1 })}${FINE}BPM`;

export const CLAVIERS = {
  capturer: 'Capture what you just played',
  rienACapturer: 'Capture what you just played: play during playback',
  capture: (n: number, piste: string) => `${n} step${s(n)} added: ${piste}`,
  horloge: {
    interne: 'Internal clock. Click: follow a MIDI clock',
    aucune: 'Following MIDI clock: nothing coming in. Click: internal clock',
    recue: (tempo: number) => `Following MIDI clock: ${bpm(tempo)}, waiting for its start. Click: internal clock`,
    suivie: (tempo: number) => `Following MIDI clock: ${bpm(tempo)}. Click: internal clock`,
    tempo: 'Tempo of the incoming clock',
  },
  /** La page Claviers des réglages. */
  page: {
    titre: 'MIDI keyboards',
    aucun: 'No keyboard plugged in. The Mac’s keyboard always plays.',
    sansMoteur: 'No engine: keyboards will come with it.',
    reseau: 'network',
    ecoute: 'Listen',
    ecouter: (nom: string) => `Listen to ${nom}`,
    joue: (nom: string) => `What ${nom} plays`,
    choisie: 'Selected track',
    canal: 'By channel, like the DS',
    mene: 'Clock',
    mener: (nom: string) => `Let ${nom}’s clock lead`,
    suivre: 'A keyboard’s clock only leads the song in EXT, in the top bar.',
    envoi: 'Send clock',
    envoiDuMorceau: 'This song sends its clock',
    nonOui: ['Off', 'On'],
    versOu: 'Port that receives it',
    nullePart: 'Nowhere',
    debranche: 'Port unplugged',
    ouiSansPort: 'No port chosen: the clock is not sent.',
    portSansEnvoi: 'This song doesn’t send its clock: the port gets nothing.',
    macros: 'Macro knobs',
    apprendre: 'Learn',
    apprendreLa: (macro: number) => `Learn a knob for macro ${macro}`,
    tourne: 'Turn a knob…',
    oublier: (macro: number) => `Forget the knob of macro ${macro}`,
    bouton: (numero: number, clavier: string) => `Knob ${numero}, ${clavier}`,
    inconnu: 'keyboard unplugged',
    rien: '—',
  },
  /** Le menu d'une macro du dock (clic droit). */
  macro: {
    menu: (nom: string) => `${nom}: a MIDI keyboard knob`,
    apprendre: 'Learn a MIDI knob',
    oublier: (numero: number) => `Forget knob ${numero}`,
    renoncer: 'Cancel',
    sansClavier: 'No MIDI keyboard plugged in',
  },
  appris: (macro: number) => `This knob drives macro ${macro}`,
} as const;
