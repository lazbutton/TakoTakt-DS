// Le moteur est parti et l'app a renoncé à le relancer : la pieuvre hausse les épaules, et RESTART. Elle s'ouvre seule
// (../../etat.svelte.ts) et se referme quand il revient. Le morceau, lui, est toujours là.
import { magasin } from '../../../etat/magasin.svelte';
import { ETABLI_VIE as T } from '../../../textes/etabli-vie';
import { poserUnDessin } from '../../dessin';
import type { Lieu } from '../../page';
import { BLANC, bouton, CLAIR, court, lib } from '../../traits';

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: false, bas: 0 }),
  zones(b) {
    const z = Math.min(b.l / 128, 3.1);
    return [
      {
        nom: 'panne',
        x: b.x + (b.l - 128 * z) / 2,
        y: b.y + 24,
        l: 128 * z,
        h: 64 * z + 80,
        dessiner(X, l) {
          poserUnDessin(
            X,
            {
              ecran: 'annonce-oups',
              molette: -1,
              tranche: 0,
              cle: 'panne',
              etat: () => ({ v: [0, 0, 0, 0], quoi: court(T.moteur.absent) }),
              // Le geste à son plus haut : à l'arrêt, le dessin ne bouge pas.
              pas: () => 3,
            },
            0,
            0,
            z,
          );
          lib(X.E, l / 2, 64 * z + 14, court(T.moteur.absent, 24), { n: CLAIR, a: 'c' });
          bouton(X, l / 2 - 60, 64 * z + 32, 120, 34, court(T.moteur.relancer), () => magasin.relancer(), {
            nom: 'relancer',
            z: 2,
            n: BLANC,
          });
        },
      },
    ];
  },
};
