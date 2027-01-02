// La colonne entre le tempo et la lecture : où l'on en est en haut, la charge du moteur dessous, ambre au-dessus de 70 %.
// Un clic la détaille bras par bras, quand on la sait.
import { atelier } from '../../etat/atelier.svelte';
import { BARRE_T as T } from '../../textes/compose-barre';
import type { Contexte } from '../page';
import { BARRE } from '../place';
import { AMBRE, BLANC, CLAIR, ETEINT, FAIBLE, largeurMot, lib, MOT, trait } from '../traits';
import { laBarre } from './etat.svelte';
import { CHARGE_HAUTE, colonneDroite, HAUT, rangs } from './loi';

export function laColonne(X: Contexte): void {
  const { E } = X;
  const { L, ligne: m } = X.place;
  const p = atelier.joue ? X.pasEntier : 0;
  lib(E, L - 52, m - 3.5, `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, {
    n: atelier.joue ? CLAIR : FAIBLE,
    a: 'd',
  });

  const { x, l } = colonneDroite(L);
  const { charge } = laBarre;
  if (charge === null) return;
  const chaud = charge > 100 * CHARGE_HAUTE;
  const { mot, trait: y } = rangs(m);
  // Au-delà de cent, son mot se serre : le filet du survol passe autour.
  const s = T.charge(charge);
  lib(E, x + l / 2, mot + 0.6, s, { n: chaud ? BLANC : MOT, a: 'c', z: largeurMot(s, 1.2) <= l - 5 ? 1.2 : 1 });
  const [de, long] = [x + 4, l - 8];
  trait(E, [[de, y], [de + long, y]], ETEINT, { gras: 0.7 }); // prettier-ignore
  const a = de + long * Math.min(charge / 100, 1);
  if (a > de) trait(E, [[de, y], [a, y]], chaud ? BLANC : CLAIR, { teinte: chaud ? AMBRE : null, gras: 1.4 }); // prettier-ignore
  if (!laBarre.chargeSue) return;
  X.cible(x + 1, HAUT, l - 2, BARRE - HAUT - 1, { nom: 'charge', faire: () => (laBarre.detail = !laBarre.detail) });
}
