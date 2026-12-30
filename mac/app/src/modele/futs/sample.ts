// Le sample d'un fût qu'on garde avec ses molettes (S322). Tune et Decay ne mènent aucun réglage d'un sample : le moteur
// les lit dans les molettes elles-mêmes. Les ramener au repos les perdrait ; elles entrent donc dans ses octets.
import { reglage, type IdReglage } from '../../gen/registre';
import {
  deBase64,
  octetsEnBase64,
  SAMPLE_FREQUENCES,
  SAMPLE_SECONDES_MAX,
  valeurParmi,
  versBase64,
  type Echantillon,
  type Reglages,
} from '../projet';
import { joueUnSample, menerLesHuit, sansLesHuit } from './huit';

/** 60 dB, en constantes de temps. */
const SOIXANTE = 6.907755278982137;
const lire = (r: Reglages, id: IdReglage): number => valeurParmi(r, reglage(id));

/** Ce que « Keep » range d'un fût : ce qu'on en entend, ses huit molettes au repos. Celles d'un sample entrent dans ses
 * octets : Tune change sa fréquence, que le moteur lit plus ou moins vite ; Decay l'éteint, de la loi du moteur
 * (LectureEchantillon::lire, batterie/echantillon.cpp). Descendu au point de durer plus d'une minute, il est coupé là, et ses
 * bords suivent. Un long sample (serré) garde les siennes : le récrire l'userait. */
export function futAGarder(
  r: Reglages,
  e?: Echantillon,
): { readonly reglages: Reglages; readonly echantillon?: Echantillon } {
  const reglages = sansLesHuit(menerLesHuit(r));
  if (e === undefined || !joueUnSample(r)) return { reglages };
  const [accord, declin] = [lire(r, 'fut_huit.accord'), lire(r, 'fut_huit.declin')];
  if (accord === 0 && declin >= 1) return { reglages, echantillon: e };
  if (e.serre !== undefined)
    return { reglages: { ...reglages, 'fut_huit.accord': accord, 'fut_huit.declin': declin }, echantillon: e };

  const { min, max } = SAMPLE_FREQUENCES;
  const frequence = Math.round(Math.min(Math.max(e.frequence * 2 ** (accord / 12), min), max));
  const toutes = Math.floor(octetsEnBase64(e.octets) / (2 * e.canaux));
  const trames = Math.min(toutes, Math.floor(SAMPLE_SECONDES_MAX * frequence));
  const octets = deBase64(e.octets).slice(0, trames * 2 * e.canaux);
  const [debut, fin] = [lire(r, 'fut_echantillon.debut'), lire(r, 'fut_echantillon.fin')];
  if (declin < 1) {
    // Les mêmes bornes que lui, en trames entières ; le son s'éteint depuis celle où il part.
    const [a, b] = [Math.floor((debut / 100) * toutes + 0.5), Math.floor((fin / 100) * toutes + 0.5)];
    const envers = lire(r, 'fut_echantillon.sens') === 1;
    const pente = (SOIXANTE * (declin ** -1.4 - 1)) / Math.max(b - a, 1);
    const vue = new DataView(octets.buffer);
    for (let i = 0; i < trames; i++) {
      const gain = Math.exp(-pente * Math.max(envers ? b - 1 - i : i - a, 0));
      for (let c = 0; c < e.canaux; c++) {
        const ou = 2 * (i * e.canaux + c);
        vue.setInt16(ou, Math.round(vue.getInt16(ou, true) * gain), true);
      }
    }
  }
  const suivre = (x: number): number => Math.min((x * toutes) / trames, 100);
  const bords =
    trames < toutes ? { 'fut_echantillon.debut': suivre(debut), 'fut_echantillon.fin': suivre(fin) } : undefined;
  return { reglages: { ...reglages, ...bords }, echantillon: { ...e, frequence, octets: versBase64(octets) } };
}
