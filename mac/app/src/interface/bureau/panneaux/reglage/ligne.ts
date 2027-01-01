// Un réglage sur sa ligne : son mot, sa valeur en grand, sa jauge à la teinte du bras. C'est la case de l'iPhone
// (../../../bras/sound/case.ts), sous la souris : la tirer règle, la cliquer choisit (LE cadre), la double-cliquer remet, la
// molette la tourne.
import type { Contexte } from '../../page';
import {
  BLANC,
  cadre,
  coupe,
  ETEINT,
  FAIBLE,
  largeurMot,
  largeurNombre,
  lib,
  MOT,
  mot,
  nombreDansSaCase,
  trait,
  type Teinte,
} from '../../traits';
import { bureau } from '../../etat.svelte';
import { onTape, poserLeChamp, taperCela } from '../../taper';
import { ouVa, type Case, type Groupe, type Montre } from './groupe';
import { cliquer, remettre, tirer } from './mener';

/** Une ligne : quatre font la largeur du panneau, une marge de chaque côté comprise. */
export const LARGEUR = 62;
/** Ce que prennent le mot, la valeur et la jauge. */
export const HAUTEUR = 39;
/** D'un rang à l'autre. */
export const RANG = 48;
/** Au-delà, la jauge d'un choix est celle d'un nombre. */
const SEGMENTS = 8;

export interface OptionsDeLigne {
  readonly teinte: Teinte | null;
  readonly l?: number;
  readonly h?: number;
}

/** Pose ce réglage dans la case dont le coin est en (x, y). */
export function poserUneLigne(X: Contexte, x: number, y: number, m: Montre, g: Groupe, o: OptionsDeLigne): void {
  const { l = LARGEUR, h = RANG } = o;
  dessinerUneLigne(X, x, y + (h - HAUTEUR) / 2, l, m, m.vain ? null : o.teinte);
  // Ce qui ne ferait rien ne se touche pas.
  if (m.vain) return;
  const { id } = m;
  X.cible(x, y, l, h, {
    nom: `réglage ${id}`,
    curseur: 'ew-resize',
    // Le filet du survol ferait un second cadre autour du sien.
    nue: bureau.croix === id,
    molette: true,
    faire: (a) => cliquer(g, id, a.numero),
    // Un choix avance à chaque clic : deux clics vifs ne sont pas un double, ils avancent deux fois.
    ...(m.choix === null ? { double: (a) => remettre(g, id, a.numero) } : {}),
    glisser: (d, _, a) => tirer(g, id, d, a.numero),
    ...taperCela(g, m),
  });
}
/** Des réglages par rangs de quatre (de cinq : Groupe.cinq), « rang » unités l'un sous l'autre. */
export function poserLesLignes(
  X: Contexte,
  x: number,
  y: number,
  cases: readonly Case[],
  g: Groupe,
  o: OptionsDeLigne,
): void {
  const { l = LARGEUR, h = RANG } = o;
  for (const [i, m] of cases.entries()) {
    const { rang, colonne, part } = ouVa(i, g.cinq);
    if (m !== null) poserUneLigne(X, x + colonne * l * part, y + rang * h, m, g, { ...o, l: l * part });
  }
}

/** Ce qu'il en faut pour le dessiner : un réglage qui n'est pas du morceau (VARY, dans la banque) a sa ligne aussi. */
export type Ligne = Pick<Montre, 'id' | 'nom' | 'choix' | 'place' | 'centre' | 'dit' | 'vain'>;
/** Son mot, sa valeur, sa jauge, son cadre s'il est choisi ; sans rien qui se touche. « y » : son haut, il en prend HAUTEUR. */
export function dessinerUneLigne(X: Contexte, x: number, y: number, l: number, m: Ligne, teinte: Teinte | null): void {
  const { E } = X;
  const cx = x + l / 2;
  const la = bureau.croix === m.id;
  const encre = m.vain ? FAIBLE : BLANC;
  if (la) cadre(E, x + 1, y - 1, l - 2, HAUTEUR + 1);
  const large = l - 8;
  const zn = largeurMot(m.nom, 1.5) <= large ? 1.5 : 1.25;
  lib(E, cx, y + 2, coupe(m.nom, large, zn), { n: la ? BLANC : m.vain ? ETEINT : MOT, a: 'c', z: zn });
  if (onTape(m.id)) return poserLeChamp(E, x, y, l);
  if (largeurNombre(m.dit) <= large) nombreDansSaCase(E, cx, y + 13.5, m.dit, l, encre);
  else {
    const z = [2, 1.5].find((k) => largeurMot(m.dit, k) <= large) ?? 1.25;
    mot(E, cx, y + 18, coupe(m.dit, large, z), { n: encre, a: 'c', z });
  }
  const [a, b, yj] = [x + 9, x + l - 9, y + 36];
  const jauge = (de: number, vers: number, n: number, gras: number, sienne: Teinte | null): void =>
    trait(E, [[de, yj], [vers, yj]], n, { gras, teinte: sienne }); // prettier-ignore
  if (m.choix !== null && m.choix <= SEGMENTS) {
    const pas = (b - a) / m.choix;
    for (let i = 0; i < m.choix; i++) {
      const ici = i === m.place;
      jauge(a + i * pas + 1, a + (i + 1) * pas - 1, ici ? encre : ETEINT, ici ? 0.9 : 0.6, ici ? teinte : null);
    }
    return;
  }
  const t = m.choix === null ? m.place : m.place / (m.choix - 1);
  const [de, v] = [a + (b - a) * m.centre, a + (b - a) * t];
  jauge(a, b, ETEINT, 0.6, null);
  if (Math.abs(v - de) > 1) jauge(de, v, encre, 0.9, teinte);
  trait(E, [[v, yj - 2], [v, yj + 1]], encre, { gras: 0.9 }); // prettier-ignore
}
