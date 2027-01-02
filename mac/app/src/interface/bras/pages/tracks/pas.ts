// Les seize pas d'une mesure d'un bras, pour sa ligne : la force de chacun, de 0 à 1. Sans écran.
import { reglage, type IdReglage } from '../../../../gen/registre';
import { estUnKit, valeurParmi, type Morceau, type Piste, type Reglages } from '../../../../modele';
import { MESURE, Partition } from '../../../ecrans/pas/partition';
import { ouSuite } from '../../../etat/suite.svelte';
import { forceDe } from '../../../pupitre/lecture';

export const PAS = 16;
/** Une double croche, en impulsions. */
const DOUBLE = MESURE / PAS;
const v = (r: Reglages, id: IdReglage): number => valeurParmi(r, reglage(id));

/** Ce qu'elle joue dans cette mesure du morceau, comptée de 0. Un pas plus court qu'une double croche rejoint la sienne ;
 * la plus forte des deux se voit. */
export function pasDeLaMesure(m: Morceau, piste: Piste, tranche: number, mesure: number): readonly number[] {
  const part = new Partition(m, piste, tranche);
  const kit = estUnKit(tranche, piste);
  const forces = Array<number>(PAS).fill(0);
  const de = mesure * MESURE;
  for (let k = Math.ceil(de / part.d); k * part.d < de + MESURE; k++) {
    let f = 0;
    if (kit)
      for (const [rang, fut] of piste.futs.entries()) {
        const r = fut.frappes[part.rangDuFut(k, rang)]?.reglages;
        if (r === undefined || v(r, 'frappe.actif') === 0 || v(fut.reglages, 'fut_jeu.muet') !== 0) continue;
        f = Math.max(f, v(r, 'frappe.velocite'));
      }
    else {
      const r = part.pas(k).reglages;
      if (v(r, 'pas.actif') !== 0) f = v(r, 'pas.velocite');
    }
    const i = Math.min(PAS - 1, Math.floor((k * part.d - de) / DOUBLE));
    forces[i] = Math.max(forces[i] ?? 0, f === 0 ? 0 : forceDe(f));
  }
  return forces;
}

/** Les mêmes à cette mesure qu'on entend, gardées tant que la piste n'a pas changé : une ligne se redessine à chaque pas de la
 * lecture. Une section qui repart lit son motif depuis son premier pas. */
const gardees = new WeakMap<Piste, Map<number, readonly number[]>>();
export function pasGardes(m: Morceau, piste: Piste, tranche: number, entendue: number): readonly number[] {
  const mesure = Math.max(entendue - ouSuite().motifs / MESURE, 0);
  let siennes = gardees.get(piste);
  if (siennes === undefined) gardees.set(piste, (siennes = new Map()));
  let l = siennes.get(mesure);
  if (l === undefined) {
    if (siennes.size > 64) siennes.clear();
    siennes.set(mesure, (l = pasDeLaMesure(m, piste, tranche, mesure)));
  }
  return l;
}
