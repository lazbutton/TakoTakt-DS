// Les huit colonnes des scènes et du live : les cinq pistes, puis Kick, Caisse et Charley, qui sont des fûts de la
// batterie. Où vit, dans le projet, un réglage d'une colonne.
import type { IdReglage } from '../gen/registre';
import { BATTERIE, type Adresse } from './projet';

const GENERAL = 7;

/** La piste d'une colonne : Kick, Caisse et Charley sont à la Batterie. */
export const pisteDeColonne = (colonne: number): number => Math.min(colonne, BATTERIE);
/** Le fût d'une colonne ; null : une piste entière. */
export const futDeColonne = (colonne: number): number | null => (colonne > BATTERIE ? colonne - BATTERIE - 1 : null);

type Quoi = 'volume' | 'pano' | 'echo' | 'reverbe' | 'muet';
const D_UNE_PISTE: Readonly<Record<Quoi, IdReglage>> = {
  volume: 'tranche.volume',
  pano: 'tranche.pano',
  echo: 'tranche.envoi_echo',
  reverbe: 'tranche.envoi_reverbe',
  muet: 'tranche.muet',
};
const D_UN_FUT: Readonly<Record<Quoi, IdReglage>> = {
  volume: 'fut_couleur.volume',
  pano: 'fut_couleur.pano',
  echo: 'fut_couleur.echo',
  reverbe: 'fut_couleur.reverbe',
  muet: 'fut_jeu.muet',
};

/** Où vit ce réglage d'une colonne : dans sa tranche, ou dans son fût. */
export function adresseDeColonne(quoi: Quoi, colonne: number): Adresse {
  const fut = futDeColonne(colonne);
  return fut === null
    ? { tranche: colonne, rang: 0, id: D_UNE_PISTE[quoi] }
    : { tranche: BATTERIE, rang: fut, id: D_UN_FUT[quoi] };
}

const PAR_BANQUE = { volumes: 'volume', panos: 'pano', echo: 'echo', reverbe: 'reverbe' } as const;

/** Ce que règle le fader d'une colonne ; « macros » : la macro de ce rang de la piste donnée. Le neuvième (8) est
 * toujours le volume du général. */
export function adresseDeFader(k: number, banque: keyof typeof PAR_BANQUE | 'macros', piste: number): Adresse {
  if (k >= 8) return { tranche: GENERAL, rang: 0, id: 'tranche.volume' };
  return banque === 'macros'
    ? { tranche: piste, rang: k, id: 'macro.valeur' }
    : adresseDeColonne(PAR_BANQUE[banque], k);
}
