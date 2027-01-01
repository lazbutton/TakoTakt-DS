// Le « son » d'une boucle, à droite de COMPO : elle n'en a pas à choisir dans une liste. Son ruban, ce qui règle toutes ses
// tranches à la fois, et CATCH, qui en prend une autre. PITCH et WAY d'une seule tranche sont sous la bande, avec le pas.
import { leRuban } from '../../../bras/boucle/cases';
import { mesuresDeLaBoucle, valeurDe } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { BOUCLE as T } from '../../../textes/bureau-boucle';
import { attraperEtChoisir } from '../../boucle/attraper.svelte';
import { laBoucleEntiere } from '../../boucle/tranches';
import { poserUnDessin, type DessinDuHaut } from '../../dessin';
import { bureau } from '../../etat.svelte';
import { touche } from '../../harmonie/cote.svelte';
import { lesEffets } from '../../sound/enLigne';
import type { Panneau } from '../../page';
import { BLANC, couleurDuBras, mot } from '../../traits';
import { poserLeDessin } from '../reglage/dessin';
import { nomme } from '../reglage/groupe';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, MARGE, SOUS, ZOOM } from '../reglage/place';

const H_NOM = 30;
const LIGNES = SOUS + 34;
/** Sous CATCH : ses effets. */
const APRES = LIGNES + RANG + 8 + 42 + 8;

/** Le ruban entier, sans rien de coupé, tant qu'on n'a rien choisi. */
function leRubanEntier(): DessinDuHaut {
  const tranche = atelier.piste;
  const { page, dessin } = leRuban(tranche, -1, 0);
  return {
    ...page,
    cle: `ruban entier ${tranche}`,
    ...(dessin === undefined ? {} : { sien: dessin }),
    etat: (p, direct) => ({
      ...page.etat(p, direct),
      v: [0, 100, valeurDe(p, { tranche, rang: 0, id: 'fut_echantillon.sens' }), 100],
    }),
  };
}

export const panneau: Panneau = {
  touche,
  zones: (b) => [
    {
      ...b,
      nom: 'boucle, le dessin',
      h: SOUS,
      dessiner(X) {
        const g = laBoucleEntiere(atelier.piste);
        if (nomme(g, atelier.projet, bureau.croix) === null) poserUnDessin(X, leRubanEntier(), MARGE, DESSIN, ZOOM);
        else poserLeDessin(X, MARGE, DESSIN, ZOOM, atelier.projet, g);
      },
    },
    {
      ...b,
      nom: 'boucle, le nom',
      y: b.y + SOUS,
      h: H_NOM,
      dessiner: (X) =>
        void mot(X.E, 128, H_NOM / 2 - 5, T.mesures(mesuresDeLaBoucle(atelier.projet, atelier.piste)), { n: BLANC, a: 'c' }), // prettier-ignore
    },
    {
      ...b,
      nom: 'boucle, les réglages',
      y: b.y + LIGNES,
      h: RANG,
      dessiner(X) {
        const g = laBoucleEntiere(atelier.piste);
        poserLesLignes(X, MARGE, 0, g.lire(atelier.projet), g, { teinte: couleurDuBras(bureau.place) });
      },
    },
    {
      ...b,
      nom: 'boucle, attraper',
      y: b.y + LIGNES + RANG + 8,
      h: 42,
      dessiner: (X, l, h) => attraperEtChoisir(X, MARGE, l - 2 * MARGE, h),
    },
    ...lesEffets({ ...b, y: b.y + APRES, h: b.h - APRES }, false),
  ],
};
