// Ce qui bouge à chaque image, sur la toile du dessus : la tête de lecture, la note qu'elle touche, le coup d'un autre bras. La
// grille, elle, ne se refait pas.
import { valeurDe, auMorceau } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import type { Contexte } from '../../page';
import { BLANC, trait } from '../../traits';
import { ecriture } from '../etat.svelte';
import { teinteDuBras } from '../grille';
import { zoom } from '../zoom.svelte';
import { reperes } from './choix.svelte';
import { departDesMotifs } from './depart';
import { rondDe, teinteDe } from './dessous';
import { plein } from './encre';
import { moment } from './moment.svelte';
import { hautDe, lignesDe, pavesDe } from './paves';
import { CARTE, gaucheDeLaCarte, type PlaceDeLaGrille } from './place';

/** Ce que dure un éclat, en secondes ; ce qu'il ajoute de lumière. */
const [ECLAT, VIF] = [0.3, 0.75] as const;
const PAR_TEMPS = 24;
/** Une double croche, en impulsions. */
const DOUBLE = 6;

/** Où est la lecture dans la phrase, avec sa fraction ; null : à l'arrêt, ou ce bras joue une autre lettre. Lu à chaque image. */
export function teteFine(X: Contexte): number | null {
  const v = ecriture.vue;
  if (v === null || !X.joue || !ecriture.sEntend) return null;
  const { pas } = X;
  return (Math.max(pas * DOUBLE - departDesMotifs(pas), 0) / moment.d) % v.lus;
}

/** La tête toute seule, sur une grille de « l » × « h » à elle : une zone « dessus » d'un kit la pose telle quelle. */
export function teteSeule(X: Contexte, l: number, h: number): void {
  const v = ecriture.vue;
  const k = teteFine(X);
  if (v === null || k === null) return;
  const x = (k * l) / v.n;
  trait(X.E, [[x, 0], [x, h]], BLANC, { gras: 0.8 }); // prettier-ignore
}

/** « P » : les places, comptées du coin de cette zone. */
export function laTete(X: Contexte, P: PlaceDeLaGrille): void {
  const v = ecriture.vue;
  const k = teteFine(X);
  if (v === null || k === null) return;
  const { notes: N, dessous: D, etat } = P;
  const f = zoom.fenetre(v.tranche, v.n);
  const w = N.l / f.large;
  const enSecondes =
    (moment.d / PAR_TEMPS) * (60 / (magasin.position?.tempo ?? valeurDe(atelier.projet, auMorceau('morceau.tempo'))));
  const vif = (pas: number): number => Math.max(0, 1 - (((k - pas + v.lus) % v.lus) * enSecondes) / ECLAT);

  X.dans(N.x, N.y, (Y) => {
    const teinte = teinteDuBras(v.tranche);
    const ici = ecriture.notes.filter(
      (x) => x.k < v.lus && x.chance >= 100 && !moment.seTaisent.has(x.c) && vif(x.k) > 0,
    );
    const nb = lignesDe(v, N.h);
    if (teinte !== null)
      for (const q of pavesDe(v, ici, f, N.l, N.h, nb, hautDe(v, nb)))
        plein(Y.E, q.x, q.y, q.l, q.h, q.r, 1, teinte, vif(q.note.k) * VIF);
  });
  const { autre } = reperes;
  const { coups, traces } = moment.derriere;
  if (D !== null && coups && autre !== null && !reperes.choisit && moment.sEntend(autre))
    X.dans(D.x, D.y, (Y) => {
      for (const t of traces) {
        const x = (t.k - f.de + 0.5) * w;
        const a = vif(t.k);
        if (a <= 0 || x < 0 || x > D.l) continue;
        const { cy, r } = rondDe(t.y, D.h, w);
        plein(Y.E, x - r - a, cy - r - a, 2 * (r + a), 2 * (r + a), r + a, 0.9, teinteDe(autre), a);
      }
    });
  const x = (k - f.de) * w;
  const bas = D === null ? N.y + N.h : D.y + D.h;
  if (x >= 0 && x <= N.l) trait(X.E, [[N.x + x, N.y - 2], [N.x + x, bas]], BLANC, { gras: 0.8 }); // prettier-ignore
  if (!zoom.grossi(v.tranche, v.n)) return;
  const c = etat.x + gaucheDeLaCarte(etat.l) + (k / v.n) * CARTE;
  trait(X.E, [[c, etat.y + 3], [c, etat.y + etat.h - 2]], BLANC, { gras: 0.7 }); // prettier-ignore
}
