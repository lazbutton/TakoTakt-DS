// Les vingt-cinq effets, pour la place choisie de la chaîne : un toucher le pose, on l'entend, la liste reste. En haut, son
// dessin, qui se règle déjà. NONE vide la place.
import { atelier } from '../../../etat/atelier.svelte';
import { avant } from '../../../etabli/sections/sound/garde.svelte';
import { EFFETS_COURTS, SOUND as T } from '../../../textes/bras-sound';
import { bras } from '../../etat.svelte';
import type { Page } from '../../page';
import { EFFETS, placesDe, prendre } from '../../sound/chaine';
import { montre, sound } from '../../sound/etat.svelte';
import { doigtSurLeDessin, enHaut } from '../../sound/haut';
import { dessinDuHaut } from '../../sound/groupes';
import { BLANC, choix, CLAIR, couleurDuBras, mot, MOT } from '../../traits';

const [MARGE, COLONNES, RANGS, LARGEUR] = [4, 4, 7, 62];

export const feuille: Page = {
  besoins: () => ({ page: 210, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const teinte = couleurDuBras(bras.place);
    const tranche = atelier.piste;
    const ici = placesDe(montre(), tranche)[sound.place]?.sorte ?? null;
    const r = h / RANGS;
    for (const [k, sorte] of [...EFFETS, null].entries()) {
      const [x, yy] = [MARGE + (k % COLONNES) * LARGEUR, y + Math.floor(k / COLONNES) * r];
      const nom = sorte === null ? T.aucun : (EFFETS_COURTS[sorte]?.[0] ?? sorte);
      choix(X.E, x + LARGEUR / 2, yy + r / 2 - 5, nom, sorte === ici, { teinte, n: sorte === null ? MOT : CLAIR });
      X.cible(x, yy, LARGEUR, r, {
        nom: `prendre ${sorte ?? 'rien'}`,
        faire: () => {
          const o = prendre(atelier.projet, tranche, sound.place, sorte);
          if (o !== null) atelier.faire(o);
          if (o === null || sorte === null) return bras.fermer();
          bras.croix = null;
          avant.entendre(tranche);
        },
      });
    }
    mot(X.E, MARGE + 3 * LARGEUR, y + (RANGS - 0.5) * r - 5, T.fini, { n: BLANC, a: 'c' });
    X.cible(128, y + (RANGS - 1) * r, 124, r, { nom: 'fini', faire: () => bras.fermer() });
  },
  dessin: () => enHaut(dessinDuHaut(montre(), sound.lieu, bras.croix)),
  surLeDessin: doigtSurLeDessin,
};
