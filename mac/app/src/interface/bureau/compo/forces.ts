// La bande des forces, sous la grille : une tige par note, haute de sa force. Un trait les peint toutes d'un coup, un seul
// « défaire » ; quand on a pris plusieurs notes, il ne touche qu'elles. Elle prend la place du bras en filigrane.
import type { Contexte } from '../page';
import { BLANC, ETEINT, FAIBLE, grain, lib, MOT, nombre, trait } from '../traits';
import { REPERES as T } from '../../textes/compose-grille';
import { ecriture } from './etat.svelte';
import { apresLaFin, teinteDuBras } from './grille';
import { idsDe, mettre, notes, type Motif, type Note, type Vue } from './loi';
import { reperes } from './reperes/choix.svelte';
import { filets, lumiereDeLaForce, plein } from './reperes/encre';
import { zoom } from './zoom.svelte';

// --- Sans écran ------------------------------------------------------------------------------------------------------

/** Un point du trait : en pas, avec sa fraction, et la force qu'il y met. */
export interface Point {
  readonly k: number;
  readonly force: number;
}
export const forceA = (part: number): number => Math.min(Math.max(Math.round(part * 127), 1), 127);
/** Les notes que touche ce bout de trait, et leur force : celle du trait là où il passe au-dessus d'elles. Posé sans bouger
 * au milieu d'une longue, il la prend. */
export function touchees(toutes: readonly Note[], de: Point, a: Point): ReadonlyMap<number, number> {
  const [g, d] = de.k <= a.k ? [de, a] : [a, de];
  const la = new Map<number, number>();
  for (const x of toutes) {
    if (x.k < Math.floor(g.k) || x.k > Math.floor(d.k)) continue;
    const part = d.k === g.k ? 1 : Math.min(Math.max((x.k + 0.5 - g.k) / (d.k - g.k), 0), 1);
    la.set(x.c, d.k === g.k ? a.force : Math.round(g.force + part * (d.force - g.force)));
  }
  if (la.size === 0 && Math.floor(de.k) === Math.floor(a.k)) {
    const sous = toutes.findLast((x) => a.k >= x.k && a.k < x.k + x.duree);
    if (sous !== undefined) la.set(sous.c, a.force);
  }
  return la;
}
/** Le motif où ces cases ont ces forces. */
export function peindre(v: Vue, forces: ReadonlyMap<number, number>): Motif {
  const par = new Map<number, number[]>();
  for (const [c, f] of forces) par.set(f, [...(par.get(f) ?? []), c]);
  let motif = v.motif;
  for (const [f, cs] of par) motif = mettre({ ...v, motif }, cs, idsDe(v.sorte).velocite, f);
  return motif;
}

// --- Le geste --------------------------------------------------------------------------------------------------------

/** Il repart à chaque mouvement du motif où il a commencé : repasser sur une note lui donne sa dernière force. */
let trait0: {
  readonly v: Vue;
  readonly toutes: readonly Note[];
  readonly numero: number;
  forces: ReadonlyMap<number, number>;
  ici: Point;
} | null = null;

function suivre(dessinee: Vue, ici: Point, debut: boolean, numero: number): void {
  if (debut) {
    const v = ecriture.relire(dessinee);
    if (v === null) return;
    const sel = ecriture.prisesDans(v);
    const prises = new Set(sel.length > 1 ? sel : []);
    const toutes = notes(v).filter((x) => prises.size === 0 || prises.has(x.c));
    trait0 = { v, toutes, numero, forces: new Map(), ici };
  }
  const t = trait0;
  if (t === null) return;
  const la = touchees(t.toutes, t.ici, ici);
  t.ici = ici;
  reperes.peinte = ici.force;
  if (la.size === 0) return;
  t.forces = new Map([...t.forces, ...la]);
  ecriture.ecrire(t.v, peindre(t.v, t.forces), t.numero);
  const derniere = [...la.keys()].at(-1);
  if (derniere !== undefined) ecriture.toucher(derniere);
}
function lacher(): void {
  trait0 = null;
  reperes.peinte = null;
}

// --- L'écran ---------------------------------------------------------------------------------------------------------

/** L'air au-dessus de la plus forte, et sous les tiges. */
const [HAUT, BAS] = [5, 4] as const;

/** Ce qu'elle est, à gauche ; la force qu'on peint. */
export function coteDesForces({ E }: Contexte, _l: number, h: number): void {
  lib(E, 0, 5, T.force, { n: MOT, z: 1.25 });
  const { peinte } = reperes;
  if (peinte !== null && h >= 28) nombre(E, 0, 15, String(peinte), { z: 1.3 });
}
export function bandeDesForces(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  const f = zoom.fenetre(v.tranche, v.n);
  const w = l / f.large;
  const sol = h - BAS;
  const course = sol - HAUT;
  filets(E, [[0, l, HAUT], [0, l, HAUT + course / 2], [0, l, sol]], 2); // prettier-ignore
  const teinte = teinteDuBras(v.tranche);
  const prises = new Set(ecriture.sel);
  const large = Math.min(Math.max(w - 2, 1.4), 5);
  for (const x of ecriture.notes) {
    const a = (x.k - f.de) * w + 1;
    if (a < -large || a > l) continue;
    const y = sol - (course * x.velocite) / 127;
    const [prise, apres] = [prises.has(x.c), x.k >= v.lus];
    const n = prise ? BLANC : apres ? apresLaFin(false) : teinte === null ? FAIBLE : BLANC;
    const sienne = prise || apres ? null : teinte;
    plein(E, a, y, large, sol - y, 1, apres ? 0.12 : lumiereDeLaForce(x.velocite), teinte);
    trait(E, [[a, y], [a + large, y]], n, { teinte: sienne, gras: 1.1 }); // prettier-ignore
    if (prise) grain(E, a + large / 2, y - 3, BLANC, 0.8);
  }
  if (ecriture.notes.length === 0) trait(E, [[0, sol], [l, sol]], ETEINT, { gras: 0.6 }); // prettier-ignore
  const ou = (x: number, y: number): Point => ({ k: f.de + x / w, force: forceA((sol - y) / course) });
  X.cible(0, 0, l, h, {
    nom: 'forces',
    nue: true,
    curseur: 'crosshair',
    suivre: (x, y, debut, numero) => suivre(v, ou(x, y), debut, numero),
    lacher,
  });
}
