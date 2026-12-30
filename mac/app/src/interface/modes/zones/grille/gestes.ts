// Ce que deviennent plusieurs pas à la fois, sans écran : les mener, les allonger, changer leur force, les retirer ;
// et ce qu'on fait du motif entier : le vider, lui ajouter une mesure, lui en ôter une. Un pas seul passe par les gestes
// de Composer (modes/zones/grille/lois/gestes.ts). Des fonctions pures sur les pas à la suite (GrilleDePiste.pas) ; un pas qu'on
// ne touche pas reste le même objet.
//
// « rangs » : des rangs dans la piste, ceux d'une adresse ; à la batterie, fût × 64 + pas.
import { borner, NOMBRES, reglage } from '../../../../gen/registre';
import { PAS_VIDE, type Operation, type Pas } from '../../../../modele';
import { avec, versCela, type Motif } from '../../../ecrans/pas/motifs';
import { estOccupe } from '../../../ecrans/pas/partition';
import type { GrilleDePiste } from './lois/grille';
import { PAS_A_L_ECRAN } from '../../../etendue';

const pasDe = (rang: number): number => rang % PAS_A_L_ECRAN;
const futDe = (rang: number): number => Math.floor(rang / PAS_A_L_ECRAN);
/** La longueur de la boucle où est ce rang. */
const ligneDe = (g: GrilleDePiste, rang: number): number => g.longueurDe(futDe(rang));

export const retirerCeux = (avant: Motif, rangs: readonly number[]): Motif =>
  avant.map((p, i) => (p !== PAS_VIDE && rangs.includes(i) ? PAS_VIDE : p));

/** De combien ces pas peuvent avancer sans sortir du motif, au plus près de « dk ». */
export function bornerLePas(g: GrilleDePiste, rangs: readonly number[], dk: number): number {
  const place = Math.min(...rangs.map((i) => ligneDe(g, i) - 1 - pasDe(i)));
  return Math.min(Math.max(dk, -Math.min(...rangs.map(pasDe))), place);
}
/** Et de combien de rangées ils peuvent monter : les fûts ne sortent pas de la grille, ni une frappe de la boucle du fût
 * où elle va, avancée de « dk » ; une note ne s'arrête qu'au bout du clavier. */
export function bornerLaMontee(g: GrilleDePiste, rangs: readonly number[], monte: number, dk = 0): number {
  if (g.genre !== 'batterie') return g.chante ? monte : 0;
  const l = rangs.map(futDe);
  let m = Math.max(Math.min(monte, Math.min(...l)), Math.max(...l) - (NOMBRES.futs - 1));
  while (m !== 0 && !rangs.every((i) => pasDe(i) + dk < g.longueurDe(futDe(i) - m))) m -= Math.sign(m);
  return m;
}

/** Où va ce pas, mené de « dk » pas et de « monte » rangées. */
export const rangMene = (g: GrilleDePiste, rang: number, dk: number, monte: number): number =>
  rang + dk - (g.genre === 'batterie' ? monte * PAS_A_L_ECRAN : 0);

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

// --- Copier, coller -------------------------------------------------------------------------------------------

/** Des pas copiés : chacun à sa distance du premier ; à la batterie, avec son fût. */
export interface Copies {
  readonly batterie: boolean;
  /** La place du premier dans sa mesure, en pas : collé dans une autre mesure, il y tombe au même endroit. */
  readonly debut: number;
  readonly pas: readonly { readonly ecart: number; readonly fut: number; readonly pas: Pas }[];
}

/** Ce pas porte-t-il quelque chose : une note, une frappe, ou des verrous seuls ? */
const porte = (g: GrilleDePiste, p: Pas): boolean => g.actif(p) || estOccupe(p);

/** null : aucun de ces pas ne porte rien. */
export function copier(g: GrilleDePiste, rangs: readonly number[]): Copies | null {
  const pleins = rangs.filter((i) => porte(g, g.pas[i] ?? PAS_VIDE));
  if (pleins.length === 0) return null;
  const premier = Math.min(...pleins.map(pasDe));
  return {
    batterie: g.genre === 'batterie',
    debut: premier % g.colonnes,
    pas: pleins.map((i) => ({ ecart: pasDe(i) - premier, fut: futDe(i), pas: g.pas[i] ?? PAS_VIDE })),
  };
}

/** Colle au pas « ou » du motif ; chaque frappe garde son fût. Ce qui dépasserait la fin du motif n'y est pas. Rend les
 * pas d'après et les rangs collés ; null : rien n'y va, ou ces pas ne sont pas de cette sorte de piste. */
export function coller(
  g: GrilleDePiste,
  avant: Motif,
  copies: Copies,
  ou: number,
  pour: (p: Pas) => Pas = (p) => p,
): { readonly apres: Motif; readonly rangs: readonly number[] } | null {
  const dedans = copies.pas.filter((x) => ou + x.ecart < g.longueurDe(x.fut));
  if (copies.batterie !== (g.genre === 'batterie') || dedans.length === 0) return null;
  const apres = [...avant];
  const rangs = dedans.map((x) => {
    const rang = x.fut * PAS_A_L_ECRAN + ou + x.ecart;
    apres[rang] = pour(x.pas);
    return rang;
  });
  return { apres, rangs };
}

/** Où redire ces pas : juste après eux, et, s'ils durent plus d'un temps, au temps qui suit : ce qui tombait sur le
 * temps y tombe encore. */
export function apresEux(g: GrilleDePiste, rangs: readonly number[]): number {
  const l = rangs.filter((i) => porte(g, g.pas[i] ?? PAS_VIDE)).map(pasDe);
  const [de, a] = [Math.min(...l), Math.max(...l)];
  const duree = a - de + 1;
  return de + (duree > g.parTemps ? Math.ceil(duree / g.parTemps) * g.parTemps : duree);
}

/** Tout ce que porte le motif, jusqu'à sa fin. */
export const ceuxQuiPortent = (g: GrilleDePiste): readonly number[] =>
  g.pas.flatMap((p, i) => (g.seJoue(i) && porte(g, p) ? [i] : []));

// --- Le motif entier -------------------------------------------------------------------------------------------

export const vider = (avant: Motif): Motif => avant.map(() => PAS_VIDE);
export const estVide = (g: GrilleDePiste): boolean =>
  g.pas.every((p) => !g.actif(p) && Object.keys(p.verrous).length === 0);
/** Aucune note ne joue : des verrous seuls, ou ce qui dort après la fin du motif, n'en font pas une. */
export const sansNote = (g: GrilleDePiste): boolean => g.pas.every((p, i) => !g.seJoue(i) || !g.actif(p));

/** Le motif dure « longueur » pas : ceux qu'il gagne redisent ce qu'on y entendait déjà, puisqu'il se répétait. Rien
 * ne change à l'oreille tant qu'on n'y écrit pas. Un fût qui a sa longueur à lui ne gagne rien. */
export function allonger(g: GrilleDePiste, avant: Motif, longueur: number): Motif {
  return avant.map((p, i) => {
    const pas = pasDe(i);
    return g.suitLeMotif(i) && pas >= g.longueur && pas < longueur ? (avant[i - pas + (pas % g.longueur)] ?? p) : p;
  });
}

/** La boucle d'un fût prend cette longueur. Ce qu'elle gagne redit ce qu'on y entendait : allonger ne change rien à
 * l'oreille ; raccourcie, ce qui dépasse dort. À la longueur du motif, il le suit de nouveau. « avant » : les pas d'avant
 * le geste, dont la boucle faisait « depuis » pas. null : rien ne change. */
export function bouclerLeFut(
  g: GrilleDePiste,
  fut: number,
  longueur: number,
  avant: Motif = g.pas,
  depuis: number = g.longueurDe(fut),
): Operation | null {
  if (g.genre !== 'batterie') return null;
  const l = Math.min(Math.max(Math.round(longueur), 1), PAS_A_L_ECRAN);
  const apres = avant.map((p, i) => {
    const pas = pasDe(i);
    return futDe(i) === fut && pas >= depuis && pas < l ? (avant[i - pas + (pas % depuis)] ?? p) : p;
  });
  const operations: Operation[] = [];
  if (l !== g.longueurDe(fut))
    operations.push({
      op: 'regler',
      adresse: { tranche: g.tranche, rang: fut, id: 'fut_jeu.longueur' },
      valeur: l === g.longueur ? 0 : l,
    });
  const pas = versCela(g.tranche, g.pas, apres);
  if (pas !== null) operations.push(pas);
  return operations.length === 0 ? null : { op: 'ensemble', nom: 'boucle', operations };
}
