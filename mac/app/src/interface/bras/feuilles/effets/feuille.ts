// Les vingt-cinq effets, pour la place choisie de la chaîne : un toucher le pose, on l'entend, la liste reste. En haut, son
// dessin, qui se règle déjà. NONE vide la place.
import { atelier } from '../../../etat/atelier.svelte';
import { avant } from '../../../etabli/sections/sound/garde.svelte';
import { bras } from '../../etat.svelte';
import type { Page } from '../../page';
import { placesDe, prendre } from '../../sound/chaine';
import { montre, sound } from '../../sound/etat.svelte';
import { doigtSurLeDessin, enHaut } from '../../sound/haut';
import { dessinDuHaut } from '../../sound/groupes';
import { dessinerLesEffets } from '../../sound/liste';
import { couleurDuBras } from '../../traits';

export const feuille: Page = {
  besoins: () => ({ page: 210, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const tranche = atelier.piste;
    dessinerLesEffets(X, y, h, {
      ici: placesDe(montre(), tranche)[sound.place]?.sorte ?? null,
      teinte: couleurDuBras(bras.place),
      prendre(sorte) {
        const o = prendre(atelier.projet, tranche, sound.place, sorte);
        if (o !== null) atelier.faire(o);
        if (o === null || sorte === null) return bras.fermer();
        bras.croix = null;
        avant.entendre(tranche);
      },
      fini: () => bras.fermer(),
    });
  },
  dessin: () => enHaut(dessinDuHaut(montre(), sound.lieu, bras.croix)),
  surLeDessin: doigtSurLeDessin,
};
