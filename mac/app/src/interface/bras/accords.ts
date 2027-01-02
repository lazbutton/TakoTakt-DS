// Les sept accords de la gamme, pour les jouer sous le doigt : leur nom, leurs notes. Sans écran.
import { reglage } from '../../gen/registre';
import { valeurParmi, type Projet, type Reglages } from '../../modele';
import { gammeDe, noteDeLEchelon } from '../ecrans/morceau/gamme';
import { Partition } from '../ecrans/pas/partition';
import { nomDeLAccord, notesDe } from '../etat/accords';
import { ouSuite } from '../etat/suite.svelte';

const QUALITES = reglage('accord.qualite');
const intervalles = (qualite: number): string => {
  const n = notesDe({ 'accord.qualite': qualite });
  return n.map((x) => x - (n[0] ?? 0)).join(' ');
};
/** La qualité qui a ces intervalles : « 0 4 7 », l'accord majeur. */
const PAR_INTERVALLES = new Map(QUALITES.choix.map((_, i) => [intervalles(i), i] as const).reverse());

export interface Degre {
  /** Son nom, sans sa septième : « Am ». */
  readonly nom: string;
  readonly notes: readonly number[];
  /** Sa fondamentale, de 0 (do) à 11. */
  readonly fondamentale: number;
}

/** L'accord qu'on entend à ce pas du morceau (en doubles croches), dans la section qui joue ; à l'arrêt, d'où l'on repartirait. */
export function accordAu(p: Projet, tranche: number, pas: number): Reglages {
  const piste = p.pistes[tranche];
  if (piste === undefined) return {};
  const { rang } = new Partition(p.morceau, piste, tranche, ouSuite()).accordA(pas * 6);
  return p.morceau.accords[rang] ?? {};
}

/** Les sept degrés, à la hauteur où joue cette piste. « septieme » : avec leur septième, quand la gamme en fait un accord
 * que l'app connaît. */
export function lesDegres(p: Projet, tranche: number, septieme: boolean): readonly Degre[] {
  const g = gammeDe(p);
  const motif = p.pistes[tranche]?.motif ?? {};
  const plus = 12 * valeurParmi(motif, reglage('motif.octave')) + valeurParmi(motif, reglage('motif.transposition'));
  return Array.from({ length: 7 }, (_, d) => {
    const empiler = (n: number): Reglages | null => {
      const l = Array.from({ length: n }, (_x, i) => noteDeLEchelon(g, d + 2 * i));
      const bas = l[0] ?? 0;
      const qualite = PAR_INTERVALLES.get(l.map((x) => x - bas).join(' '));
      return qualite === undefined ? null : { 'accord.fondamentale': bas % 12, 'accord.qualite': qualite };
    };
    const simple = empiler(3) ?? { 'accord.fondamentale': noteDeLEchelon(g, d) % 12, 'accord.qualite': 0 };
    const joue = (septieme ? empiler(4) : null) ?? simple;
    return {
      nom: nomDeLAccord(simple),
      notes: notesDe(joue).map((n) => Math.min(Math.max(n + plus, 0), 127)),
      fondamentale: valeurParmi(simple, reglage('accord.fondamentale')),
    };
  });
}
/** Un accord de quatre sons ou plus : les degrés prennent leur septième avec lui. */
export const aUneSeptieme = (accord: Reglages): boolean => notesDe(accord).length > 3;
