// Où en sont les sources d'une piste, et donc le réglage qu'elles mènent : les LFO et le suiveur, d'après le moteur
// (« modulations ») ; les macros, d'après le projet. Les autres (les enveloppes, la note, la vélocité, les molettes)
// changent d'une voix à l'autre, et le moteur ne les dit pas. Essayé dans essais/unitaires/son-modulations.test.ts.
import { reglage, versNorme, type IdReglage, type Reglage } from '../../../gen/registre';
import { valeurParmi, type Fil, type Reglages, type Son } from '../../../modele';
import type { Modulations } from '../../etat/regards.svelte';
import { doser, lfoDe, mener, placeLecture, type Apport, type ReglagesFil, type TempsLfo } from './lois';

export interface OuEnSont {
  modulations: Modulations | null;
  son: Son | undefined;
}
export const RIEN_NE_BOUGE: OuEnSont = { modulations: null, son: undefined };

/** Où passe un LFO : sa place dans son cycle, et ce qu'il vaut là (de −1 à 1 ; null : ce qu'en dit sa forme). */
export interface TeteDuLfo {
  place: number;
  valeur: number | null;
}

/** La tête de lecture du LFO « numero » (1 à 4) : celle du moteur. Quand il ne le fait pas tourner (aucun fil ne s'en
 * sert, rien ne sonne), un LFO calé sur le morceau a quand même la sienne ; « pas » : null à l'arrêt. */
export function teteDuLfo(
  m: Modulations | null,
  numero: number,
  temps: TempsLfo,
  pas: number | null,
): TeteDuLfo | null {
  const phase = m?.phases[numero - 1] ?? null;
  if (phase !== null) return { place: phase, valeur: m?.valeurs[numero - 1] ?? null };
  const place = pas === null ? null : placeLecture(temps, pas);
  return place === null ? null : { place, valeur: null };
}

/** La quantité d'une macro (de 0 à 7), de 0 à 1. */
const macro = (son: Son | undefined, rang: number): number =>
  valeurParmi(son?.macros[rang]?.reglages ?? {}, reglage('macro.valeur')) / 100;

/** Ce que vaut une source en ce moment ; null : elle est au repos, elle ne mène rien ; undefined : on ne sait pas. */
export function valeurDeSource(source: string, ou: OuEnSont): number | null | undefined {
  const lfo = lfoDe(source);
  const m = ou.modulations;
  if (lfo !== null) return (m?.phases[lfo - 1] ?? null) === null ? null : (m?.valeurs[lfo - 1] ?? null);
  if (source === 'suiveur') return m?.suiveur ?? null;
  const n = /^macro([1-8])$/.exec(source)?.[1];
  return n === undefined ? undefined : macro(ou.son, Number(n) - 1);
}

/** Ce dont le « via » multiplie un fil : une macro se lit ; undefined : la vélocité, une molette, on ne sait pas. */
export function forceDuVia(via: number, son: Son | undefined): number | undefined {
  if (via === 0) return 1;
  return via <= 8 ? macro(son, via - 1) : undefined;
}

export const lireFil = (r: Reglages): ReglagesFil & { minimum: number; maximum: number; via: number } => {
  const de = (court: string): number => valeurParmi(r, reglage(`fil.${court}` as IdReglage));
  return {
    quantite: de('quantite'),
    courbe: de('courbe'),
    sens: de('sens'),
    decalage: de('decalage'),
    minimum: de('minimum'),
    maximum: de('maximum'),
    via: de('via'),
  };
};

/** La place, sur sa jauge, d'un réglage que ces fils mènent ; undefined : une de ses sources n'est pas connue. */
export function placeMenee(r: Reglage, base: number, fils: readonly Fil[], ou: OuEnSont): number | undefined {
  const apports: Apport[] = [];
  for (const f of fils) {
    const x = lireFil(f.reglages);
    const valeur = valeurDeSource(f.source, ou);
    if (valeur === null) continue;
    const force = forceDuVia(x.via, ou.son);
    if (valeur === undefined || force === undefined) return undefined;
    apports.push({ dose: doser(x, f.source, valeur) * force, minimum: x.minimum, maximum: x.maximum });
  }
  return Math.min(Math.max(versNorme(r, mener(r, base, apports)), 0), 1);
}
