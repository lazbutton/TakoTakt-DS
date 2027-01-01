// Ce que tient une note, en pas, dit d'un seul nombre : 0.4, 1, 2.75. Le morceau en garde deux, « pas.duree », des pas
// entiers, et « pas.part », ce qu'elle tient du dernier : tenue = duree − 1 + part / 100.
//
// On la règle par crans : d'un dixième à neuf, puis des pas entiers. Une tenue entre deux crans reste telle quelle tant
// qu'on ne la tourne pas ; le premier cran est alors celui d'à côté, dans le sens où l'on va.
import { borner, reglage } from '../gen/registre';
import { valeurParmi, type Pas } from './projet';

const [DUREE, PART] = [reglage('pas.duree'), reglage('pas.part')];
/** Les dixièmes, sous un pas. */
const SOUS = 9;
/** Combien de crans : 0.1 à 0.9, puis 1 à 64. */
export const CRANS = SOUS + DUREE.max;
/** Sans la poussière des flottants. */
const net = (x: number): number => Math.round(x * 1e4) / 1e4;

export const tenueDe = (reglages: Pas['reglages']): number =>
  net(valeurParmi(reglages, DUREE) - 1 + valeurParmi(reglages, PART) / 100);
/** Les deux réglages qui la disent. */
export function deLaTenue(t: number): { readonly 'pas.duree': number; readonly 'pas.part': number } {
  const duree = borner(DUREE, Math.ceil(net(t)));
  return { 'pas.duree': duree, 'pas.part': borner(PART, net((t - duree + 1) * 100)) };
}
/** Le rang de son cran, à partir de 0 ; une fraction quand elle est entre deux. */
export const cranDe = (t: number): number => Math.max(rangDe(t), 0);
const rangDe = (t: number): number => (t < 1 ? net(t * 10) - 1 : t - 1 + SOUS);
export const tenueDuCran = (rang: number): number => {
  const i = Math.min(Math.max(Math.round(rang), 0), CRANS - 1);
  return i < SOUS ? net((i + 1) / 10) : i - SOUS + 1;
};
/** « d » crans plus loin. */
export function plusLoin(t: number, d: number): number {
  if (d === 0) return t;
  const i = rangDe(t);
  return d > 0 ? tenueDuCran(Math.floor(i) + d) : Math.min(tenueDuCran(Math.ceil(i) + d), t);
}
export const direLaTenue = (t: number): string => String(Math.round(t * 100) / 100);
