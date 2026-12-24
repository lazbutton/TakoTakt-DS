// TakoTakt Atelier : les textes du mixage (S107), le tiroir et les tranches de la bande. Ce que la bande en places dit
// déjà (les pistes, les faders, M et S) reste à compo-pistes.ts ; les mots des molettes et de la chaîne d'effets, à
// mixer.ts : un mixage ne se dit que d'une façon.
import { TRANCHES } from '../../gen/registre';

export const COMPO_MIXAGE = {
  /** Les deux retours, sous leur nom du registre : « Écho », « Réverbe ». */
  retour: (rang: 0 | 1) => TRANCHES[5 + rang]?.nom ?? '',
  /** Après la valeur d'un fader, dans une très grande fenêtre. */
  decibels: 'dB',
  /** Les diodes d'un retour ou du général, pour un lecteur d'écran. */
  niveau: (nom: string) => `Niveau de ${nom}`,
  /** La pastille « +2 » d'une chaîne qui ne tient pas. */
  suite: (n: number, nom: string) => `${n} autre${n > 1 ? 's' : ''} effet${n > 1 ? 's' : ''} de ${nom}`,
} as const;
