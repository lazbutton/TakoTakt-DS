// La forme d'une frappe en petit, d'après les réglages du fût : le moteur ne mesure pas l'onde d'un fût. Le corps
// d'abord s'il domine (une onde qui descend), sinon son bruit (des barres qui retombent). Les lois sont celles de
// l'ancien écran Batterie (ecrans/batterie/dessins.ts), importées.
import type { Reglages } from '../../../../../modele';
import { axe, corps, enveloppe, tirage, type DessinId } from '../../../../ecrans/batterie/dessins';
import { valeurMontree } from '../../../../ecrans/batterie/fut';

export type Frappe = { sorte: 'corps'; points: Float64Array } | { sorte: 'bruit'; barres: number[] };

/** La frappe de ce fût, en n points ou en n barres, de 0 à 1. */
export function frappeDe(fut: number, reglages: Reglages, n: number, barres: number): Frappe {
  const v = (id: DessinId): number => valeurMontree(fut, reglages, id);
  const duCorps = v('fut_corps.actif') >= 0.5;
  const duBruit = v('fut_bruit.actif') >= 0.5 ? v('fut_bruit.niveau') : 0;
  if (duCorps && duBruit < 50) {
    const duree = Math.min(axe(v).duree, 300);
    const points = Float64Array.from({ length: n }, (_, i) => corps(v, (duree * i) / (n - 1)));
    const crete = points.reduce((m, y) => Math.max(m, Math.abs(y)), 1e-6);
    return { sorte: 'corps', points: points.map((y) => y / crete) };
  }
  const alea = tirage(7 + fut);
  const declin = Math.max(v('fut_bruit.declin'), 1);
  const duree = Math.max(declin * 1.2, 120);
  return {
    sorte: 'bruit',
    barres: Array.from({ length: barres }, (_, i) => enveloppe((duree * i) / barres, declin, 0) * (0.5 + 0.5 * alea())),
  };
}
