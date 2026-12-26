// Le sample d'un fût (S305, S322) : le poser, sa durée, et ce qu'il devient quand on le garde avec ses molettes. Du
// TypeScript pur : décoder un fichier est à l'écran (ecrans/batterie/sample.ts), le jouer au moteur.
import {
  deBase64,
  SAMPLE_FREQUENCES,
  SAMPLE_SECONDES_MAX,
  valeurParmi,
  versBase64,
  type Echantillon,
  type Projet,
  type Reglages,
} from '../projet';
import { reglage } from '../../gen/registre';
import type { Operation } from '../operations';
import { joueUnSample } from './huit';
import { prendreUnFut } from './prendre';

/** Ce que pose un sample sur un fût : lui seul, en couches, sans claque ni bruit. */
const REGLAGES_D_UN_SAMPLE: Reglages = { 'fut.couches': 1, 'fut_echantillon.actif': 1 };

/** Ce fût joue ce sample, et ses huit molettes reviennent au repos. Ce qui est au morceau reste (prendreUnFut). */
export const poserUnSample = (p: Projet, tranche: number, f: number, echantillon: Echantillon): Operation =>
  prendreUnFut(p, tranche, f, {
    nom: echantillon.nom,
    sorte: 'sample',
    de: '',
    reglages: REGLAGES_D_UN_SAMPLE,
    echantillon,
  });

/** Ses trames, et ce qu'elles durent, en ms, à sa hauteur. */
export const tramesDuSample = (e: Echantillon): number =>
  Math.floor(((e.octets.length / 4) * 3 - (/=*$/.exec(e.octets)?.[0].length ?? 0)) / (2 * e.canaux));
export const dureeDuSample = (e: Echantillon): number => (1000 * tramesDuSample(e)) / e.frequence;

/** Le même sample, Tune et Decay dedans : « Keep » garde ce qu'on entend, molettes au repos. Tune change sa fréquence,
 * que le moteur lit plus ou moins vite ; Decay l'éteint, de la même loi que lui (LectureEchantillon). Ce qui n'y tiendrait
 * pas (plus de quatre secondes) s'arrête là. */
export function sampleCuit(e: Echantillon, r: Reglages): Echantillon {
  const [accord, declin] = [valeurParmi(r, reglage('fut_huit.accord')), valeurParmi(r, reglage('fut_huit.declin'))];
  if (!joueUnSample(r) || (accord === 0 && declin >= 1)) return e;
  const { min, max } = SAMPLE_FREQUENCES;
  const frequence = Math.round(Math.min(Math.max(e.frequence * 2 ** (accord / 12), min), max));
  const trames = Math.min(tramesDuSample(e), Math.floor(SAMPLE_SECONDES_MAX * frequence));
  const octets = deBase64(e.octets).slice(0, trames * 2 * e.canaux);
  if (declin < 1) {
    const perte = declin ** -1.4 - 1;
    const [debut, fin] = (['fut_echantillon.debut', 'fut_echantillon.fin'] as const).map(
      (id) => valeurParmi(r, reglage(id)) / 100,
    ) as [number, number];
    const longueur = Math.max((fin - debut) * tramesDuSample(e), 1);
    const envers = valeurParmi(r, reglage('fut_echantillon.sens')) === 1;
    const vue = new DataView(octets.buffer);
    for (let i = 0; i < trames; i++) {
      const lu = envers ? fin * tramesDuSample(e) - i : i - debut * tramesDuSample(e);
      const gain = Math.exp((-6.907755278982137 * perte * Math.max(lu, 0)) / longueur);
      for (let c = 0; c < e.canaux; c++) {
        const ou = 2 * (i * e.canaux + c);
        vue.setInt16(ou, Math.round(vue.getInt16(ou, true) * gain), true);
      }
    }
  }
  return { ...e, frequence, octets: versBase64(octets) };
}
