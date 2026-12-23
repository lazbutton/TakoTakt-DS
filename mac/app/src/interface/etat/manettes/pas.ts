// Les pas, écrits d'un pad de l'APC : poser et retirer comme un clic de Composer, prendre la note qu'on joue comme la
// capture la pose. Des fonctions pures : la grille de la piste, puis l'opération, ou null si rien ne change.
import { borner, reglage } from '../../../gen/registre';
import type { Operation, Pas } from '../../../modele';
import { futDeRangee, type PasVise } from '../../../modele/manettes';
import { avec, versCela, type Motif } from '../../ecrans/pas/motifs';
import * as gestes from '../../lieux/composer/gestes';
import type { GrilleDePiste } from '../../lieux/composer/grille';

/** Les rangées des pads d'une piste qu'on chante : huit à la Mélodie, six à la Basse. */
const RANGEES = { melodie: 8, basse: 6 } as const;

/** La rangée de l'écran, comptée du haut (à la batterie, le fût), d'une rangée de pads comptée du bas. Les Accords et
 * l'Arpège n'en ont pas : toute la colonne est le même pas. */
export function rangeeDuHaut(g: GrilleDePiste, rangee: number): number {
  if (g.genre === 'batterie') return futDeRangee(rangee);
  return g.genre === 'melodie' || g.genre === 'basse' ? RANGEES[g.genre] - 1 - rangee : 0;
}

export const poser = (g: GrilleDePiste, v: PasVise): Operation | null =>
  versCela(g.tranche, g.pas, gestes.poser(g, g.pas, v.pas, rangeeDuHaut(g, v.rangee)));
export const retirer = (g: GrilleDePiste, v: PasVise): Operation | null =>
  versCela(g.tranche, g.pas, gestes.retirer(g, g.pas, v.pas, rangeeDuHaut(g, v.rangee)));

/** Le pas tenu prend cette note et sa force ; il garde sa durée, sa chance et ses verrous. À la batterie, « note » est
 * le fût joué : il s'ajoute à ce pas s'il n'est pas celui qu'on tient. Aux Accords et à l'Arpège, l'accord dit les
 * notes : le pas ne prend que la force. */
export function prendreLaNote(g: GrilleDePiste, v: PasVise, note: number, velocite: number): Operation | null {
  const r = g.genre === 'batterie' ? note : rangeeDuHaut(g, v.rangee);
  const pose = gestes.poser(g, g.pas, v.pas, r);
  const rang = g.rang(v.pas, r);
  const apres: Motif = pose.map((p: Pas, i) =>
    i === rang
      ? avec(p, {
          [g.ids.velocite]: borner(reglage(g.ids.velocite), velocite),
          ...(g.genre === 'batterie' ? {} : g.partition.pourJouer(v.pas, note)),
        })
      : p,
  );
  return versCela(g.tranche, g.pas, apres);
}
