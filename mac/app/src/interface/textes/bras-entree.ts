// Un bras dont le son vient de l'entrée : une machine branchée, qui passe par ses effets. En capitales, sur les deux apps.
import type { EtatDesBras } from '../etat/bras-entree.svelte';

export const ENTREE = {
  /** Le nom d'un bras qu'on ajoute ainsi. */
  nom: 'Input',
  /** Sa ligne parmi les types : ce n'en est pas un de plus, le bras garde le sien. */
  type: ['INPUT', 'YOUR MACHINE, THROUGH THIS TRACK'],
  groupe: 'Input',
  /** L'étape, dans la chaîne du Mac. */
  etape: 'INPUT',
  gain: 'Gain',
  cote: 'Side',
  cotes: ['L+R', 'L', 'R'],
  utiliser: 'USE THE INPUT',
  oter: 'REMOVE',
  allumer: 'TURN ON',
  /** Ce qu'on entend, ou pourquoi rien ; puis quoi faire. */
  etats: {
    ecoute: ['LISTENING', ''],
    larsen: ['SILENT', 'PLUG IN HEADPHONES'],
    fermee: ['INPUT IS OFF', ''],
    interdite: ['NOT ALLOWED', 'ALLOW THE MICROPHONE IN SETTINGS'],
    partie: ['UNPLUGGED', 'PLUG IT IN, THEN TURN ON'],
    muette: ['IT DOES NOT OPEN', ''],
  } satisfies Record<EtatDesBras, readonly [string, string]>,
  /** Sous WAV et TRACKS, avant le rendu : il n'entend pas ce qui vient du dehors. */
  pasDansLeWav: 'WITHOUT WHAT COMES FROM THE INPUT',
  /** De ce qui entre à ce qui sort. */
  retard: (ms: number): string => `${ms < 99.95 ? ms.toFixed(1) : Math.round(ms)} MS IN TO OUT`,
} as const;
