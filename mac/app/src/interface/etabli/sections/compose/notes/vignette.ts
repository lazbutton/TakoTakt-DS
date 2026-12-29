// La grille en petit, dans le plan des pages : sa première page, telle qu'elle se joue.
import type { Projet } from '../../../../../modele';
import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
import { dessiner, mesures } from '../../../ecrans/grille';
import { jouee } from '../../../../bras/pas/jouee';
import { etendueDe, GrilleDeNotes, pageDe, voir } from './lignes';
import { tourner } from './tour';

/** Les unités que la grille laisse aux noms de ses lignes, à gauche : des degrés, des notes, des fûts. */
export const MARGES = { batterie: 26, melodie: 17, basse: 11, accords: 11, arpege: 11 } as const;

export function vignette(q: Projet, tranche: number): (toile: Fine, L: number, H: number) => void {
  const p = tourner(q, tranche, jouee(tranche));
  const g = new GrilleDeNotes(p, tranche, etendueDe(p, tranche));
  const page = pageDe(g, 0, false);
  const vue = voir(g, page);
  return (toile, L, H) =>
    void dessiner(toile, {
      g: mesures(L, H, vue.lignes.length, page.pas, MARGES[g.genre]),
      ...vue,
      ...page,
      parTemps: g.parTemps,
    });
}
