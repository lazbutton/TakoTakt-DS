// Sous la grille, un autre bras en filigrane : à sa teinte et en pâle, à la place où l'on entend ce qu'il joue. Le toucher mène
// à lui ; toucher son nom ouvre la rangée des autres, et « aucun ».
import { nomDeLaPiste, sorteDe } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { sEntend } from '../../../bras/gestes';
import { REPERES as T } from '../../../textes/compose-grille';
import { bureau } from '../../etat.svelte';
import type { Contexte } from '../../page';
import { arc, coupe, couleurDuBras, court, FAIBLE, largeurMot, lib, MOT, trait, type Teinte } from '../../traits';
import { ecriture } from '../etat.svelte';
import { zoom } from '../zoom.svelte';
import { reperes } from './choix.svelte';
import { filets, plein } from './encre';
import { moment } from './moment.svelte';

/** La teinte d'un bras, d'après sa place. */
export const teinteDe = (tranche: number): Teinte => couleurDuBras(atelier.placeDe(tranche) ?? 1);
const nomDe = (tranche: number): string => court(nomDeLaPiste(atelier.projet, tranche), 24);

/** Où tombe un coup dans la bande, et son rayon : la grosse caisse est la plus large. */
export const rondDe = (y: number, h: number, w: number): { readonly cy: number; readonly r: number } => ({
  cy: 5 + y * (h - 10.5),
  r: Math.max(Math.min(y === 1 ? 3 : 1.9, w / 2 - 0.3), 0.8),
});

export function coteDuFiligrane(X: Contexte, l: number, h: number): void {
  const { autre } = reperes;
  const entend = autre !== null && sEntend(autre);
  const nom = autre === null ? T.aucun : nomDe(autre);
  // Un peu plus petit plutôt que coupé.
  const z = Math.min(1.25, Math.max((l - 3) / largeurMot(nom, 1), 1));
  lib(X.E, 0, h / 2 - 2.4 * z, coupe(nom, l - 3, z), { z, n: entend ? MOT + 2 : FAIBLE, teinte: entend ? teinteDe(autre) : null }); // prettier-ignore
  X.cible(-4, 0, l + 2, h, { nom: 'choisir le filigrane', faire: () => (reperes.choisit = !reperes.choisit) });
}

export function leFiligrane(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const v = ecriture.vue;
  if (v === null) return;
  if (reperes.choisit) return lesAutres(X, l, h);
  const { autre } = reperes;
  if (autre === null) return;
  const f = zoom.fenetre(v.tranche, v.n);
  const w = l / f.large;
  filets(E, [[0, l, 0.5]], 2);
  const teinte = sEntend(autre) ? teinteDe(autre) : null;
  const { coups, traces } = moment.derriere;
  // Des accords se lisent à leur durée, une mélodie à sa hauteur.
  const e = sorteDe(atelier.projet, autre) === 'accords' ? 1 : 1.3;
  for (const t of traces) {
    const x = (t.k - f.de) * w;
    const long = t.long * w;
    if (x > l || x + long < 0) continue;
    if (coups) {
      const { cy, r } = rondDe(t.y, h, w);
      trait(E, arc(x + w / 2, cy, r), teinte === null ? FAIBLE : 4 + (5 * t.force) / 127, { teinte, gras: 0.8 });
    } else plein(E, x + 0.6, 4.5 + t.y * (h - 9) - e, Math.max(long - 1.2, 1.4), 2 * e, e, 0.16 + (0.3 * t.force) / 127, teinte); // prettier-ignore
  }
  X.cible(0, 0, l, h, { nom: 'filigrane', faire: () => bureau.choisir(autre) });
}

/** Tous les bras qu'on peut y mettre, et aucun. */
function lesAutres(X: Contexte, l: number, h: number): void {
  const { autres, autre } = reperes;
  const r = l / Math.max(autres.length + 1, 5);
  const un = (i: number, nom: string, cle: string, la: boolean, teinte: Teinte | null, faire: () => void): void => {
    const dit = coupe(nom, r - 8, 1.25);
    const x = i * r + 2;
    lib(X.E, x, h / 2 - 3, dit, { z: 1.25, n: la ? 15 : MOT + 2, teinte: la ? null : teinte });
    if (la) trait(X.E, [[x, h - 3], [x + largeurMot(dit, 1.25), h - 3]], 15, { teinte, gras: 1.1 }); // prettier-ignore
    X.cible(i * r, 0, r - 2, h, { nom: cle, faire });
  };
  for (const [i, x] of autres.entries())
    un(i, nomDe(x.tranche), `derrière ${x.place}`, x.tranche === autre, teinteDe(x.tranche), () => reperes.prendre(x.tranche)); // prettier-ignore
  un(autres.length, T.aucun, 'derrière aucun', autre === null, null, () => reperes.prendre(null));
}
