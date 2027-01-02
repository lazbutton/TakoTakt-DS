// La console et la pieuvre de COMPOSE, et la colonne des bras (S821) : les mots, tels qu'ils se dessinent, en capitales.
import { BUREAU } from './bureau-socle';

const LETTRES: readonly string[] = BUREAU.lettres;

export const BRAS_DE_COMPOSE = {
  ajouter: BUREAU.ajouter,
  couper: 'M',
  seule: 'S',
  unite: 'DB',
  /** Le volume tout en bas. */
  silence: '-INF',
  /** Ce qu'un bras joue, ce qui l'attend, et dans combien de mesures : « A > B IN 2 ». « vers » null : il se taira. */
  attend: (de: number, vers: number | null, dans: number | null): string =>
    `${LETTRES[de] ?? ''} > ${vers === null ? 'OFF' : (LETTRES[vers] ?? '')}${dans === null ? '' : ` IN ${dans}`}`,
  /** Un son, un effet au-dessus de lui : ce que fera le lâcher. */
  lacher: { son: 'PLAY THIS SOUND', effet: 'ADD THIS EFFECT' },
} as const;
