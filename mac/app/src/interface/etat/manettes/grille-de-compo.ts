// La grille de la fenêtre à deux modes, telle que la tiennent les pads de l'APC, et ce qu'ils y écrivent. Des fonctions
// pures. Une rangée se compte ici du bas, comme sur l'appareil ; du haut dans la grille (modes/zones/grille/).
//
// Les pads tiennent huit notes de la gamme, même quand l'écran montre tous les demi-tons : la grille se bâtit sans
// « toutes », jamais avec les rangées de l'écran.
import { borner, NOMBRES, reglage } from '../../../gen/registre';
import type { Operation, Pas } from '../../../modele';
import { futDeRangee, type CaseVisee, type GrilleMontree, type NoteDeGrille } from '../../../modele/manettes/compo';
import { avec, versCela, type Motif } from '../../ecrans/pas/motifs';
import * as gestes from '../../modes/zones/grille/lois/gestes';
import { HUIT } from '../../modes/zones/grille/lois/grille';
import type { GrilleDeCompo } from '../../modes/zones/grille/grille';
import { PAS_A_L_ECRAN } from '../../etendue';

/** Ce que les pads en montrent. « premiere » : la rangée que tient le bas des pads, 0 ou 7 sur deux octaves. */
export function montrer(g: GrilleDeCompo, premiere: number): GrilleMontree {
  const mesures = Array.from({ length: g.mesuresLues }, (_, m) => g.mesure(m));
  const hautes = Math.max(...mesures.map((m) => m.rangees.length), 0);
  // Un arpège de plus de huit marches se serre dans les huit rangées ; une mélodie garde les siennes.
  const rangees = g.genre === 'melodie' ? hautes : Math.min(hautes, HUIT);
  const notes = new Map<string, NoteDeGrille>();
  for (const { rangees: siennes, cellules } of mesures) {
    for (const x of cellules) {
      if (x.quoi !== 'note' || x.k >= g.bout) continue;
      const rangee = Math.floor(((siennes.length - 1 - x.r) * rangees) / hautes);
      const cle = `${x.k} ${rangee}`;
      if (!notes.has(cle)) notes.set(cle, { pas: x.k, rangee, duree: g.duree(g.pasA(x.k, x.r)), force: x.force });
    }
  }
  const verrous: Record<number, Readonly<Record<string, number>>> = {};
  for (const [rang, p] of g.pas.entries()) {
    const siens = Object.entries(p.verrous).filter((v): v is [string, number] => typeof v[1] === 'number');
    if (siens.length > 0) verrous[rang] = Object.fromEntries(siens);
  }
  return { rangees, premiere, longueur: g.longueur, notes: [...notes.values()], verrous };
}

/** La rangée de la grille (à la batterie, le fût) d'une rangée de pads. Un accord, un arpège n'en ont pas : toute la
 * colonne est le même pas. */
export function rangeeDuHaut(g: GrilleDeCompo, rangee: number): number {
  switch (g.genre) {
    case 'batterie':
      return futDeRangee(rangee);
    case 'melodie':
      return g.notesDesRangees.length - 1 - rangee;
    case 'basse':
      return g.rangees(0, HUIT).length - 1 - rangee;
    default:
      return 0;
  }
}

/** Le rang d'une case dans la piste : fût × 64 + pas à la batterie. */
export const rangDe = (g: GrilleDeCompo, { pas, rangee }: CaseVisee): number => g.rang(pas, rangeeDuHaut(g, rangee));
/** La case de ce rang : à la batterie, son fût ; ailleurs, la rangée où se voit sa note. */
export function caseDe(g: GrilleDeCompo, rang: number, notes: readonly NoteDeGrille[]): CaseVisee {
  const pas = rang % PAS_A_L_ECRAN;
  const rangee =
    g.genre === 'batterie'
      ? NOMBRES.futs - 1 - Math.floor(rang / PAS_A_L_ECRAN)
      : (notes.find((n) => n.pas === pas)?.rangee ?? 0);
  return { pas, rangee };
}

export const poser = (g: GrilleDeCompo, v: CaseVisee): Operation | null =>
  versCela(g.tranche, g.pas, gestes.poser(g, g.pas, v.pas, rangeeDuHaut(g, v.rangee)));
export const retirer = (g: GrilleDeCompo, v: CaseVisee): Operation | null =>
  versCela(g.tranche, g.pas, gestes.retirer(g, g.pas, v.pas, rangeeDuHaut(g, v.rangee)));

/** Ce pas prend cette note et sa force ; il garde sa durée, sa chance et ses verrous. À la batterie, « note » est le fût
 * joué : il s'ajoute à ce pas s'il n'est pas celui qu'on tient. Aux Accords et à l'Arpège, l'accord dit les notes : le
 * pas ne prend que la force. */
export function prendreLaNote(g: GrilleDeCompo, v: CaseVisee, note: number, velocite: number): Operation | null {
  const r = g.genre === 'batterie' ? note : rangeeDuHaut(g, v.rangee);
  const rang = g.rang(v.pas, r);
  const apres: Motif = gestes.poser(g, g.pas, v.pas, r).map((p: Pas, i) =>
    i === rang
      ? avec(p, {
          [g.ids.velocite]: borner(reglage(g.ids.velocite), velocite),
          ...(g.genre === 'batterie' ? {} : g.partition.pourJouer(v.pas, note)),
        })
      : p,
  );
  return versCela(g.tranche, g.pas, apres);
}
