// SHARE : le morceau, son WAV, ses pistes. La feuille de partage du téléphone s'ouvre dessus.
import { brasDeLEntree } from '../../../../modele';
import { etagere } from '../../../etabli/sections/song/etagere.svelte';
import { court } from '../../../pupitre/ecrans/lettres.js';
import { atelier } from '../../../etat/atelier.svelte';
import { ENTREE } from '../../../textes/bras-entree';
import { SONG as T } from '../../../textes/bras-song';
import type { Page } from '../../page';
import { dessinerLesMots, type Mot } from '../mots';
import { partage, type Quoi } from '../partager.svelte';
import { retour } from './fermer';

const BAS = 30;
export const lePartage: Page = {
  besoins: () => ({ page: 3 * 46 + BAS, bande: 0, rail: false }),
  dessiner(X, y, h) {
    const p = T.partages;
    const sansLEntree = brasDeLEntree(atelier.projet).length > 0;
    // Un seul rendu à la fois : pendant qu'il se fait, l'autre est éteint.
    const son = ([mot, quoi]: readonly [string, string], lequel: Quoi): Mot => {
      const attend = partage.enRoute === lequel;
      return {
        mot,
        // Un bras branché à l'entrée sera muet dans le fichier : cela se dit avant.
        quoi: attend ? T.enRoute(Math.floor(partage.fait * 100)) : sansLEntree ? ENTREE.pasDansLeWav : quoi,
        clair: sansLEntree,
        attend,
        actes: atelier.exporte ? null : { faire: () => void partage.leSon(lequel) },
      };
    };
    dessinerLesMots(
      X,
      y,
      h - BAS,
      [
        ...(etagere.pont() === null ? [] : [{ mot: p.morceau[0], quoi: p.morceau[1], actes: { faire: () => partage.leMorceau() } }]), // prettier-ignore
        son(p.wav, 'morceau'),
        son(p.pistes, 'pistes'),
      ],
      1,
    );
    retour(X, y + h - BAS, BAS);
  },
  dessin: () => ({
    ecran: 'bouteille',
    molette: -1,
    tranche: 0,
    cle: 'partager',
    etat: () => ({ v: [0, 0, 0, 0], nom: court(atelier.titre), t: 1 }),
  }),
};
