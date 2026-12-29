// NEW : quatre styles, qui jouent aussitôt, et un morceau vide. Celui qu'on quitte s'enregistre d'abord, s'il a changé.
import { atelier } from '../../../etat/atelier.svelte';
import { DEPARTS, etagere } from '../../../etabli/sections/song/etagere.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { SONG as T } from '../../../textes/bras-song';
import { bras } from '../../etat.svelte';
import type { Page } from '../../page';
import { dessinerLesMots } from '../mots';
import { retour } from './fermer';

const BAS = 30;
export const leNeuf: Page = {
  besoins: () => ({ page: 3 * 50 + BAS, bande: 0, rail: false }),
  dessiner(X, y, h) {
    const mots = DEPARTS.map((d) => ({
      mot: court(d.nom, 12),
      quoi: T.bpm(d.tempo),
      actes: {
        faire: () => {
          const avant = atelier.projet;
          void etagere.commencer(d.style).then(() => {
            if (atelier.projet !== avant) bras.fermer();
          });
        },
      },
    }));
    dessinerLesMots(X, y, h - BAS, mots);
    retour(X, y + h - BAS, BAS);
  },
  dessin: () => ({
    ecran: 'annonce-oeuf',
    molette: -1,
    tranche: 0,
    cle: 'neuf',
    etat: () => ({ v: [0, 0, 0, 0], nom: '', t: 1.2 }),
  }),
};
