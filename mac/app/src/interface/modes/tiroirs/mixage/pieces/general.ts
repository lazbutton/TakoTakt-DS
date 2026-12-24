// Le spectre du général, tel qu'on le montre : celui des cinq pistes empilé, chacune à sa teinte, ramené dans
// chaque bande au niveau que le moteur dit du général. Sans spectre des pistes, on montre le sien seul.
// Des fonctions pures : essais/unitaires/mixage-general.test.ts.
import { NOMBRES, TRANCHES } from '../../../../../gen/registre';
import type { CoucheSpectre } from '../../../../composants';
import type { NomTeinte } from '../../../../composants/teintes';

const RIEN = -200;

const somme = (dbs: readonly number[]): number => 10 * Math.log10(dbs.reduce((s, db) => s + 10 ** (db / 10), 1e-20));

/** Les bandes que l'écran d'une tranche montre : de 40 Hz à 16 kHz, comme la courbe de l'égaliseur posée dessus
 * (courbe.ts). Le moteur en dit 64, de 20 Hz à 20 kHz : ses six premières et ses deux dernières restent dehors. */
const DU_MOTEUR = 64;
export const dansLAxe = (bandes: readonly number[]): readonly number[] =>
  bandes.length === DU_MOTEUR ? bandes.slice(6, 62) : bandes;

export function couchesDuGeneral(spectres: readonly { points: readonly number[] }[]): CoucheSpectre[] {
  const general = spectres[7]?.points;
  const pistes = spectres.slice(0, NOMBRES.pistes_ds);
  const n = pistes[0]?.points.length ?? 0;
  const sonne = pistes.some((s) => s.points.some((db) => db > RIEN));
  if (!sonne) return general === undefined ? [] : [{ bandes: general }];
  const totaux = Array.from({ length: n }, (_, i) => somme(pistes.map((s) => s.points[i] ?? RIEN)));
  return pistes.map((s, t) => ({
    // Le général (7) donne la hauteur de la bande ; les pistes, leurs parts.
    bandes: s.points.map((db, i) => (general === undefined ? db : db + (general[i] ?? RIEN) - (totaux[i] ?? RIEN))),
    teinte: TRANCHES[t]?.teinte as NomTeinte | undefined,
  }));
}
