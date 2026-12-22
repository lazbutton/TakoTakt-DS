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
  appris: (macro: number) => `Ce bouton mène la macro ${macro}`,
} as const;
