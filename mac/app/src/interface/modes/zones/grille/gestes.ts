// Ce que deviennent plusieurs pas à la fois, sans écran : les mener, les allonger, changer leur force, les retirer ;
// et ce qu'on fait du motif entier : le vider, lui ajouter une mesure, lui en ôter une. Un pas seul passe par les gestes
// de Composer (lieux/composer/gestes.ts). Des fonctions pures sur les pas à la suite (GrilleDePiste.pas) ; un pas qu'on
// ne touche pas reste le même objet.
//
// « rangs » : des rangs dans la piste, ceux d'une adresse ; à la batterie, fût × 64 + pas.
import { borner, NOMBRES, reglage } from '../../../../gen/registre';
import { PAS_VIDE } from '../../../../modele';
import { avec, type Motif } from '../../../ecrans/pas/motifs';
import type { GrilleDePiste } from '../../../lieux/composer/grille';

const pasDe = (rang: number): number => rang % NOMBRES.pas;
const futDe = (rang: number): number => Math.floor(rang / NOMBRES.pas);

export const retirerCeux = (avant: Motif, rangs: readonly number[]): Motif =>
  avant.map((p, i) => (p !== PAS_VIDE && rangs.includes(i) ? PAS_VIDE : p));

/** De combien ces pas peuvent avancer sans sortir du motif, au plus près de « dk ». */
export function bornerLePas(g: GrilleDePiste, rangs: readonly number[], dk: number): number {
  const l = rangs.map(pasDe);
  return Math.min(Math.max(dk, -Math.min(...l)), g.longueur - 1 - Math.max(...l));
}
/** Et de combien de rangées ils peuvent monter : les fûts ne sortent pas de la grille, une note ne s'arrête qu'au
 * bout du clavier. */
export function bornerLaMontee(g: GrilleDePiste, rangs: readonly number[], monte: number): number {
  if (g.genre !== 'batterie') return g.chante ? monte : 0;
  const l = rangs.map(futDe);
  return Math.max(Math.min(monte, Math.min(...l)), Math.max(...l) - (NOMBRES.futs - 1));
}

/** Où va ce pas, mené de « dk » pas et de « monte » rangées. */
export const rangMene = (g: GrilleDePiste, rang: number, dk: number, monte: number): number =>
  rang + dk - (g.genre === 'batterie' ? monte * NOMBRES.pas : 0);

/** Mène ces pas ensemble ; ils emportent tout ce qu'ils portent, et prennent la place de ceux qui y étaient. */
export function menerCeux(g: GrilleDePiste, avant: Motif, rangs: readonly number[], dk: number, monte: number): Motif {
  if (dk === 0 && monte === 0) return avant;
  const apres = [...retirerCeux(avant, rangs)];
  for (const i of rangs) {
    const p = avant[i] ?? PAS_VIDE;
    if (!g.actif(p)) continue;
    const v = g.menee(p, monte);
    apres[rangMene(g, i, dk, monte)] = Object.keys(v).length === 0 ? p : avec(p, v);
  }
  return apres;
}

export const durerCeux = (g: GrilleDePiste, avant: Motif, rangs: readonly number[], dp: number): Motif =>
  dp === 0
    ? avant
    : avant.map((p, i) =>
        rangs.includes(i) && g.actif(p) ? avec(p, { 'pas.duree': borner(reglage('pas.duree'), g.duree(p) + dp) }) : p,
      );

/** La force de chacun devient « f » de la sienne. */
export const forcerCeux = (g: GrilleDePiste, avant: Motif, rangs: readonly number[], f: (v: number) => number): Motif =>
  avant.map((p, i) => {
    if (!rangs.includes(i) || !g.actif(p)) return p;
    const v = borner(reglage(g.ids.velocite), Math.round(f(g.valeur(p, 'velocite'))));
    return v === g.valeur(p, 'velocite') ? p : avec(p, { [g.ids.velocite]: v });
  });

// --- Le motif entier -------------------------------------------------------------------------------------------

export const vider = (avant: Motif): Motif => avant.map(() => PAS_VIDE);
export const estVide = (g: GrilleDePiste): boolean =>
  g.pas.every((p) => !g.actif(p) && Object.keys(p.verrous).length === 0);

/** Le motif dure « longueur » pas : ceux qu'il gagne redisent ce qu'on y entendait déjà, puisqu'il se répétait. Rien
 * ne change à l'oreille tant qu'on n'y écrit pas. */
export function allonger(g: GrilleDePiste, avant: Motif, longueur: number): Motif {
  return avant.map((p, i) => {
    const pas = pasDe(i);
    return pas >= g.longueur && pas < longueur ? (avant[i - pas + (pas % g.longueur)] ?? p) : p;
  });
}
