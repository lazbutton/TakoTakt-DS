// Le moteur est parti et l'app a renoncé à le relancer : la pieuvre hausse les épaules, et RESTART. Elle s'ouvre seule
// (etabli/vie.svelte.ts), ou par la lecture, et se referme quand il revient. Le morceau, lui, est toujours là.
import { magasin } from '../../../etat/magasin.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { ETABLI_VIE as T } from '../../../textes/etabli-vie';
import type { Page } from '../../page';
import { BLANC, CLAIR, lib, mot, sous } from '../../traits';

export const feuille: Page = {
  besoins: () => ({ page: 190, bande: 0, rail: false }),
  dessiner(X, y, h) {
    const m = y + h * 0.36;
    lib(X.E, 128, m - 18, court(T.moteur.absent, 24), { n: CLAIR, a: 'c' });
    const w = mot(X.E, 128, m, court(T.moteur.relancer), { n: BLANC, a: 'c' });
    sous(X.E, 128 - w / 2, 128 + w / 2, m + 15, { n: BLANC });
    X.cible(66, m - 14, 124, 38, { nom: 'relancer', faire: () => magasin.relancer() });
  },
  dessin: () => ({
    ecran: 'annonce-oups',
    molette: -1,
    tranche: 0,
    cle: 'panne',
    etat: () => ({ v: [0, 0, 0, 0], quoi: court(T.moteur.absent) }),
    // Le geste à son plus haut : à l'arrêt, le dessin ne bouge pas.
    pas: () => 3,
  }),
};
