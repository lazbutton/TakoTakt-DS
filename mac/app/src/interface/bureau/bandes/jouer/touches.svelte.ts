// Les touches de la bande : par quel do elles commencent. Le clavier du Mac (../../clavier.ts) part du même : la touche A
// joue la première qu'on voit, Z et X les décalent d'une octave.
import { untrack } from 'svelte';

import { reglage, NOMBRES } from '../../../../gen/registre';
import { estUneBoucle, sorteDe, valeurParmi, type Reglages } from '../../../../modele';
import { accordAu, aUneSeptieme, lesDegres, type Degre } from '../../../bras/accords';
import { NOIRE, Partition } from '../../../ecrans/pas/partition';
import { premiereTouche } from '../../../etabli/bande/clavier';
import { atelier } from '../../../etat/atelier.svelte';
import { ouSuite } from '../../../etat/suite.svelte';
import { bureau } from '../../etat.svelte';
import { ecriture } from '../../compo/etat.svelte';
import { compose } from '../../compose/etat.svelte';
import { accord } from '../../harmonie/accord.svelte';
import { cote } from '../../harmonie/cote.svelte';
import { tourner } from '../../manettes/tour';

/** Deux octaves et leur do. */
export const BLANCHES = 15;
export const ETENDUE = 24;

/** Un accord est ouvert : à droite de COMPO, ou sur place dans COMPOSE. */
const enReglant = (): boolean =>
  bureau.lieu === 'compose' ? compose.accord !== null : bureau.lieu === 'compo' && cote.nom === 'accord';
/** Ce que montre la bande de ce bras. Pendant qu'on règle un accord, ses notes se cherchent une à une. */
export function quoiJouer(tranche: number): 'futs' | 'tranches' | 'degres' | 'touches' {
  if (estUneBoucle(atelier.projet, tranche)) return 'tranches';
  if (atelier.estUnKit(tranche)) return 'futs';
  const enAccords = sorteDe(atelier.projet, tranche) === 'accords' && !enReglant();
  return enAccords ? 'degres' : 'touches';
}

/** L'accord qu'on entend ; à l'arrêt, celui qu'on règle, sinon le premier. « pas » : null à l'arrêt. */
export function lAccordIci(tranche: number, pas: number | null): Reglages {
  const p = atelier.projet;
  if (pas === null && (cote.nom === 'accord' || enReglant())) return accord.vue.morceau.accords[accord.place] ?? {};
  return accordAu(p, tranche, pas ?? 0);
}
export function lesSept(
  tranche: number,
  pas: number | null,
): { readonly degres: readonly Degre[]; readonly ici: number } {
  const accord = lAccordIci(tranche, pas);
  return {
    degres: lesDegres(atelier.projet, tranche, aUneSeptieme(accord)),
    ici: valeurParmi(accord, reglage('accord.fondamentale')),
  };
}

class Touches {
  /** Hors de Svelte : la bande la pose en se dessinant, une fois par bras. */
  private depart = { cle: '', note: 48 };
  private tour = $state(0);

  premiere(tranche: number): number {
    void this.tour;
    const cle = `${atelier.fichier?.chemin ?? ''} ${tranche} ${sorteDe(atelier.projet, tranche)}`;
    if (this.depart.cle !== cle)
      this.depart = {
        cle,
        note: untrack(() => premiereTouche(atelier.projet, tranche, notesDuMotif(tranche), BLANCHES)),
      };
    return this.depart.note;
  }
  /** Les notes de chacun des sept accords, à l'arrêt. */
  sept(tranche: number): readonly (readonly number[])[] {
    return lesSept(tranche, null).degres.map((d) => d.notes);
  }
  partirDe(tranche: number, note: number): void {
    if (this.premiere(tranche) === note) return;
    this.depart = { ...this.depart, note };
    this.tour++;
  }
  /** Une note jouée d'ailleurs, hors de ce qu'on voit : les touches vont la chercher, d'octave en octave. */
  suivre(tranche: number, notes: readonly number[]): number {
    let ici = this.premiere(tranche);
    const loin = notes.at(-1);
    if (loin === undefined) return ici;
    while (loin < ici) ici -= 12;
    while (loin > ici + ETENDUE) ici += 12;
    if (ici >= 0) this.depart = { ...this.depart, note: ici };
    return this.depart.note;
  }
}
export const touches = new Touches();

function notesDuMotif(tranche: number): number[] {
  // Celles de la phrase qu'on montre : sa lettre d'abord.
  const piste = tourner(atelier.projet, tranche, ecriture.depart(tranche)).pistes[tranche];
  if (piste === undefined) return [];
  return new Partition(atelier.projet.morceau, piste, tranche, { suite: ouSuite().suite })
    .joues(0, NOMBRES.pas * NOIRE)
    .flatMap((x) => [...x.notes]);
}
