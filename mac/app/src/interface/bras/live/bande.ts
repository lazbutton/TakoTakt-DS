// Sous toutes les pages de LIVE : quatre gestes qu'on tient, plusieurs à la fois, un doigt chacun.
import { LIVE } from '../../textes/bras-live';
import type { Contexte } from '../page';
import { BLANC, CLAIR, ETEINT, FAIBLE, largeurMot, lib, mot, sous } from '../traits';
import { estTenu, prendre, sePrend, TENUS } from './tenus.svelte';

const [MARGE, LARGE] = [4, 62];
export function lesGestesTenus(X: Contexte, y: number, h: number): void {
  const { E } = X;
  const m = y + h / 2;
  for (const [i, q] of TENUS.entries()) {
    const [nom, quoi] = LIVE.tenus[q];
    const x = MARGE + i * LARGE;
    const [la, peut] = [estTenu(q), sePrend(q)];
    const n = la ? BLANC : peut ? CLAIR : ETEINT;
    mot(E, x + LARGE / 2, m - 11, nom, { n, a: 'c', z: Math.min(2, (LARGE - 12) / largeurMot(nom, 1)) });
    lib(E, x + LARGE / 2, m + 4, quoi, { n: peut ? FAIBLE : ETEINT, a: 'c', z: 1.2 });
    sous(E, x + 5, x + LARGE - 5, y + h - 4, la ? { n: BLANC } : {});
    if (peut) X.cible(x, y, LARGE, h, { nom: `tenir ${nom}`, tenir: () => prendre(q) });
  }
}
