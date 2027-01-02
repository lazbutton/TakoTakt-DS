// Le second rang de la barre : ce qu'on y lit. La section qui joue, sur un trait qui avance, et celle qui attend ; à droite,
// les trous dans le son, ce qui sort, le temps. Tout se dessine dans les unités de la fenêtre (zones.ts).
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';
import { placeDuNiveau, SILENCE } from '../../etat/niveaux.svelte';
import { BARRE_T as T } from '../../textes/compose-barre';
import type { Contexte } from '../page';
import { AMBRE, BLANC, CLAIR, coupe, ETEINT, grain, largeurMot, lib, MOT, ROUGE, sous, trait } from '../traits';
import { chargeDesBras, laBarre } from './etat.svelte';
import { CHARGE_HAUTE, LARGE_DU_TRAIT, rangs } from './loi';

/** La taille des petits mots à droite. */
const Z = 1.2;

export function laSection(X: Contexte): void {
  const { ligne: m, debut } = X.place;
  const joue = laBarre.joue !== null;
  const { section, mesure } = laBarre;
  // Trop long, c'est le nom qui se coupe : la mesure où l'on est se lit toujours.
  const nom = coupe(section, LARGE_DU_TRAIT - largeurMot(mesure, 1.5));
  lib(X.E, debut, rangs(m).mot, nom + mesure, { n: joue ? BLANC : MOT });
}

/** Le trait sous elle : à part, il avance sans que le mot se refasse. */
export function leTrait(X: Contexte): void {
  const { ligne: m, debut } = X.place;
  const y = rangs(m).trait;
  trait(X.E, [[debut, y], [debut + LARGE_DU_TRAIT, y]], ETEINT, { gras: 0.7 }); // prettier-ignore
  const a = debut + LARGE_DU_TRAIT * laBarre.avance;
  if (laBarre.joue !== null && a > debut) trait(X.E, [[debut, y], [a, y]], BLANC, { gras: 1.1 }); // prettier-ignore
}

export function laSuivante(X: Contexte, x: number, large: number): void {
  const { attend } = laBarre;
  if (attend === null) return;
  const { mot } = rangs(X.place.ligne);
  const w = lib(X.E, x, mot, coupe(attend, large), { n: BLANC, teinte: AMBRE });
  sous(X.E, x, x + w, mot + 9.5, { attend: true });
}

export function lesDecrochages(X: Contexte, droite: number): void {
  const n = laBarre.rates;
  if (n > 0) lib(X.E, droite, rangs(X.place.ligne).mot + 0.6, T.decrochages(n), { n: BLANC, a: 'd', z: Z });
}

/** Deux traits fins pour les deux voies de ce qui sort, l'intensité, et un point rouge quand le limiteur travaille. */
export function ceQuiSort(X: Contexte, x: number, large: number): void {
  const { E } = X;
  const y = rangs(X.place.ligne).mot;
  const voies = atelier.niveaux.tranches[7];
  const [de, long] = [x + 8, 34];
  for (const [i, dy] of [1.8, 5.8].entries()) {
    trait(E, [[de, y + dy], [de + long, y + dy]], ETEINT, { gras: 0.7 }); // prettier-ignore
    const a = de + long * placeDuNiveau(voies?.[i] ?? SILENCE);
    if (a > de) trait(E, [[de, y + dy], [a, y + dy]], CLAIR, { gras: 1.1 }); // prettier-ignore
  }
  if (X.joue && (magasin.baisses?.limiteur ?? 0) > 0.05) grain(E, x + 3, y + 3.8, BLANC, 1.8, ROUGE);
  const lufs = magasin.niveaux?.intensite_morceau;
  const ecrit = lufs === undefined || lufs <= SILENCE ? T.silence : (Math.round(lufs * 10) / 10 || 0).toFixed(1);
  lib(E, x + large, y + 0.6, ecrit, { n: CLAIR, a: 'd', z: Z });
}

export function leTemps(X: Contexte, droite: number): void {
  lib(X.E, droite, rangs(X.place.ligne).mot + 0.6, laBarre.temps, { n: CLAIR, a: 'd', z: Z });
}

/** La charge de chaque bras, à la place de ce qui sort et du temps : une barre chacun. */
export function lesBras(X: Contexte, x: number, large: number): void {
  const parts = chargeDesBras();
  const { mot, trait: bas } = rangs(X.place.ligne);
  const pas = large / Math.max(parts.length, 1);
  // Un bras prend d'ordinaire quelques centièmes : en haut, le plus lourd, ou un dixième du temps quand tous sont légers.
  const plein = Math.max(...parts, 0.1);
  for (const [i, part] of parts.entries()) {
    const xx = x + pas * (i + 0.5);
    trait(X.E, [[xx, bas + 1], [xx, mot]], ETEINT, { gras: 0.7 }); // prettier-ignore
    const haut = bas + 1 - (bas + 1 - mot) * Math.max(part / plein, 0);
    trait(X.E, [[xx, bas + 1], [xx, haut]], BLANC, { teinte: part > CHARGE_HAUTE ? AMBRE : null, gras: 2 }); // prettier-ignore
  }
}
