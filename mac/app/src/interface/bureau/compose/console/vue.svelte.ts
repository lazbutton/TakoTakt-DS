// Ce que la console, la pieuvre et la colonne montrent de chaque bras, relevé du morceau et du moteur. Par son texte : un
// relevé recalculé à l'identique ne redessine rien, alors que le morceau change à chaque cran d'un fader et que le moteur
// parle sans cesse.
import { deNorme, reglage, versNorme } from '../../../../gen/registre';
import { mesuresDeLaBoucle, nomDeLaPiste, valeurDe, type Adresse } from '../../../../modele';
import { leVolume, sEntend, typeDe, type Type } from '../../../bras/gestes';
import { attendue, jouee } from '../../../bras/pas/jouee';
import { atelier } from '../../../etat/atelier.svelte';
import { sonEntendu } from '../../../etat/vues';
import { estCoupee, estSeule } from '../../../modes/zones/pistes/gestes';
import { BOUCLE } from '../../../textes/bureau-boucle';
import { BRAS_DE_COMPOSE as T } from '../../../textes/compose-bras';
import { avantLeBras } from '../../live/attente.svelte';
import { estALaConsole } from '../../mix/reglages';

export const VOLUME = reglage('tranche.volume');
export const volumeDe = (tranche: number): Adresse => ({ tranche, rang: 0, id: 'tranche.volume' });
/** Le volume tel qu'il s'écrit : toujours une décimale, le plus devant ce qui pousse. */
export const enDb = (v: number): string =>
  v <= VOLUME.min ? T.silence : `${Math.round(v * 10) > 0 ? '+' : ''}${(Math.round(v * 10) / 10 || 0).toFixed(1)}`;
/** Où est 0 dB sur sa course. */
export const ZERO = versNorme(VOLUME, 0);
export const volumeA = (place: number): number => deNorme(VOLUME, Math.min(Math.max(place, 0), 1));

/** Ce qui attend ce bras seul : ce qu'il joue, la lettre qui vient (null : il se taira), dans combien de mesures. */
export interface Attend {
  readonly de: number;
  readonly vers: number | null;
  readonly dans: number | null;
}
export function ceQuiLAttend(tranche: number): Attend | null {
  if (!atelier.joue) return null;
  const lettre = attendue(tranche);
  const quoi = atelier.caseEnAttente(tranche)?.quoi;
  if (lettre === null && quoi === undefined) return null;
  const vers = quoi === 'rien' ? null : (lettre ?? quoi ?? jouee(tranche));
  return { de: jouee(tranche), vers, dans: avantLeBras(tranche) };
}
export const motDAttente = (a: Attend): string => T.attend(a.de, a.vers, a.dans);

/** Un bras, sur sa ligne. */
export interface Ligne {
  readonly t: number;
  readonly nom: string;
  readonly son: string;
  readonly sorte: Type | null;
  /** On l'entend : ni coupé, ni tu par un autre, ni par la section. */
  readonly entend: boolean;
  readonly coupe: boolean;
  readonly seul: boolean;
  /** Il attend : « A > B IN 2 ». */
  readonly attend: string | null;
}
/** Son volume. */
export interface Fader {
  readonly t: number;
  readonly place: number;
  readonly dit: string;
  readonly entend: boolean;
  /** Du côté DS, la console ne l'écoute pas. */
  readonly vain: boolean;
}

class Vue {
  private readonly ecrites = $derived.by(() => {
    const p = atelier.projet;
    return JSON.stringify(
      atelier.places.map((t): Ligne => {
        const sorte = typeDe(t);
        const a = ceQuiLAttend(t);
        return {
          t,
          nom: nomDeLaPiste(p, t),
          // Une boucle n'a pas de son : ce qu'elle dure.
          son: sorte === null ? '' : sorte === 'boucle' ? BOUCLE.mesures(mesuresDeLaBoucle(p, t)) : sonEntendu(p, t),
          sorte,
          entend: sEntend(t),
          coupe: estCoupee(t),
          seul: estSeule(t),
          attend: a === null ? null : motDAttente(a),
        };
      }),
    );
  });
  readonly lignes = $derived(JSON.parse(this.ecrites) as readonly Ligne[]);
  private readonly regles = $derived.by(() => {
    const p = atelier.essai ?? atelier.projet;
    return JSON.stringify(
      atelier.places.map((t): Fader => ({
        t,
        place: leVolume(t),
        dit: enDb(valeurDe(p, volumeDe(t))),
        entend: sEntend(t),
        vain: estALaConsole(p, t),
      })),
    );
  });
  readonly faders = $derived(JSON.parse(this.regles) as readonly Fader[]);
}
export const vue = new Vue();
