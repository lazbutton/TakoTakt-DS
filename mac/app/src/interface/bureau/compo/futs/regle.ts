// Au-dessus de la grille d'un kit (S805) : les temps numérotés, 1 2 3 4 dans chaque mesure, le premier en blanc. Serrés,
// il ne reste que les numéros des mesures.
import { reglage } from '../../../../gen/registre';
import { PAS_PAR_VARIATION, valeurParmi, type Projet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import type { Contexte } from '../../page';
import { BLANC, mot, MOT } from '../../traits';
import { ecriture } from '../etat.svelte';
import type { Vue } from '../loi';
import { pasParTemps, reperes, type Repere } from './loi';

export const REGLE = 11;
/** Un temps plus étroit que cela, en unités : ses numéros se toucheraient. */
const SERRE = 9;

/** Combien de pas fait un temps, dans le motif qu'on montre. */
export function parTemps(v: Vue, p: Projet): number {
  return pasParTemps(valeurParmi(p.pistes[v.tranche]?.motif ?? {}, reglage('motif.division')));
}
/** Les temps qui commencent dans la variation qu'on montre. */
export const temps = (v: Vue, p: Projet): readonly Repere[] =>
  reperes(v.n, v.depart * PAS_PAR_VARIATION, parTemps(v, p));

export function regle({ E }: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  if (v === null) return;
  const p = atelier.essai ?? atelier.projet;
  const w = l / v.n;
  const serre = w * parTemps(v, p) < SERRE;
  const z = Math.min(h / 5, 1.25);
  for (const t of temps(v, p)) {
    const premier = t.temps === 1;
    if (serre && !premier) continue;
    mot(E, (t.k + 0.5) * w, Math.max(h - 7.5, 0), String(serre ? t.mesure : t.temps), { z, a: 'c', n: premier ? BLANC : MOT }); // prettier-ignore
  }
}
