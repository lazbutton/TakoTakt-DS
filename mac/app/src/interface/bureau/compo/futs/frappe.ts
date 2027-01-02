// Une frappe dans la grille d'un kit : grande et pleine, elle est forte ; petite et pâle, douce ; un rond par frappe d'un
// roulement ; en tirets, elle ne joue pas toujours. Creux, en tirets : proposé, pas écrit. La forme : loi.ts.
import { arc, BLANC, ETEINT, FAIBLE, FOND, grain, trait, type Teinte } from '../../traits';
import type { Contexte } from '../../page';
import { formeDe, rayonDe, type Coup } from './loi';

export interface Rendu {
  readonly teinte: Teinte | null;
  /** On l'a pris. */
  readonly prise: boolean;
  /** La redite d'un fût plus court que la phrase : en retrait. */
  readonly redit: boolean;
  /** Énergie ou fill l'ôtent : un rond éteint, qui reste là. */
  readonly retire: boolean;
  /** Il est verrouillé. */
  readonly verrou: boolean;
}

export function dessinerUnCoup(
  { E }: Contexte,
  x: Coup,
  cx: number,
  cy: number,
  w: number,
  h: number,
  { teinte, prise, redit, retire, verrou }: Rendu,
): void {
  const R = rayonDe(x.force, w, h);
  if (retire) return trait(E, arc(cx, cy, R), ETEINT, { gras: 0.7 });
  const f = formeDe(x, w, h);
  // L'encre dit aussi la force : une frappe douce est pâle. Une redite, une frappe qu'on n'entend pas, restent en retrait.
  const eteint = teinte === null;
  const bord = prise ? BLANC : eteint ? FAIBLE : redit ? FOND + 1 : 7 + (8 * x.force) / 127;
  const fond = prise ? BLANC : eteint || redit ? FOND : 4 + (9 * x.force) / 127;
  const t = prise || redit ? null : teinte;
  for (const dx of f.places) {
    if (f.plein) grain(E, cx + dx, cy, fond, f.r, t);
    trait(E, arc(cx + dx, cy, f.r), bord, {
      teinte: t,
      gras: prise ? 1.3 : f.r < 2.5 ? 0.7 : 1,
      tirets: f.tirets ? [Math.max(f.r * 0.8, 1), Math.max(f.r * 0.7, 1)] : null,
    });
  }
  if (verrou && !redit) grain(E, cx, cy - R - 2, BLANC, 0.9);
}
