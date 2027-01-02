// Ce que la grille d'un kit et ses têtes partagent, et que d'autres écrans lisent par ../kit.ts : le nom d'un fût, s'il
// s'entend, les fûts que prendra un fichier qu'on tient, et de quoi le lâcher.
import { FUTS, NOMBRES, reglage } from '../../../../gen/registre';
import { joueUnSample, valeurParmi, type Piste } from '../../../../modele';
import { SON_OCTETS_MAX } from '../../../../pont/api';
import { SampleRefuse } from '../../../ecrans/batterie/sample';
import { atelier } from '../../../etat/atelier.svelte';
import { samples } from '../../../modes/zones/futs/samples.svelte';
import type { Point } from '../../souris';
import { court } from '../../traits';
import { seEntendent } from './loi';

const BATTERIE = 4;

/** Quels fûts de ce kit s'entendent : coupé, son nom est barré et ses coups s'éteignent ; écouté seul, les autres le
 * sont. Pour la batterie, la scène aussi peut le taire. */
export function entendus(piste: Piste | undefined): readonly boolean[] {
  const dit = (f: number, id: 'fut_jeu.muet' | 'fut_jeu.solo'): boolean =>
    valeurParmi(piste?.futs[f]?.reglages ?? {}, reglage(id)) !== 0;
  const futs = Array.from({ length: NOMBRES.futs }, (_, f) => f);
  const oui = seEntendent(
    futs.map((f) => dit(f, 'fut_jeu.muet')),
    futs.map((f) => dit(f, 'fut_jeu.solo')),
  );
  if (atelier.piste !== BATTERIE) return oui;
  return oui.map((x, f) => x && atelier.futsEntendus[f] !== false);
}

/** Le nom d'un fût ; celui de son fichier, s'il en joue un. */
export function nomDuFut(piste: Piste | undefined, f: number): string {
  const fut = piste?.futs[f];
  const sien = fut !== undefined && joueUnSample(fut.reglages) ? fut.echantillon?.nom : undefined;
  return court(sien ?? FUTS[f]?.[0] ?? '');
}

// --- Un fichier de son ------------------------------------------------------------------------------------------------

/** Les fûts que prendra ce qu'on tient au-dessus : un par fichier, à partir de celui qu'on vise. */
export function futsVises(): readonly number[] {
  const { vise } = samples;
  if (vise === null) return [];
  return Array.from({ length: Math.min(vise.nombre, NOMBRES.futs - vise.fut) }, (_, i) => vise.fut + i);
}
/** Lâcher un fichier de son sur un fût le lui donne ; plusieurs vont aux suivants (../../../modes/zones/futs/samples.svelte.ts). */
export const depot = (futDe: (y: number) => number) =>
  ({
    viser: (p: Point | null, combien: number) => samples.viser(p === null ? null : futDe(p.y), combien),
    deposer: (fichiers: readonly File[], p: Point) =>
      void samples.poser(
        futDe(p.y),
        fichiers.map((x) => ({
          nom: x.name,
          // Trop gros, il ne se lit même pas.
          lire: async () => {
            if (x.size > SON_OCTETS_MAX) throw new SampleRefuse('trop_gros');
            return new Uint8Array(await x.arrayBuffer());
          },
        })),
      ),
  }) as const;
