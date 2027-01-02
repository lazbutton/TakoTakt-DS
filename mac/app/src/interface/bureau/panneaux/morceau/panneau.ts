// Le morceau, à droite de COMPO : on y vient par la tonalité, au bout de la suite d'accords. `leMorceau` de la maquette.
import { reglage } from '../../../../gen/registre';
import { nouveauGeste } from '../../../composants/gestes';
import { atelier } from '../../../etat/atelier.svelte';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import { cote, touche } from '../../harmonie/cote.svelte';
import type { Panneau } from '../../page';
import { BLANC, COULEURS, mots } from '../../traits';
import { poserLeDessin } from '../reglage/dessin';
import { poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, MARGE, SOUS, ZOOM } from '../reglage/place';
import { leMorceau } from './morceau';
import { frapper, tempoDe, type Serie } from './taper';

const LIGNES = SOUS + 6;
const { min, max } = reglage('morceau.tempo');
let serie: Serie | null = null;
/** TAP : une frappe de plus. */
export function taper(): void {
  serie = frapper(serie, performance.now(), nouveauGeste);
  const bpm = tempoDe(serie, min, max);
  if (bpm !== null) atelier.reglerTempo(bpm, serie.numero);
}

export const panneau: Panneau = {
  touche,
  zones: (b) => [
    {
      ...b,
      nom: 'morceau, le dessin',
      h: SOUS,
      dessiner: (X) => poserLeDessin(X, MARGE, DESSIN, ZOOM, atelier.projet, leMorceau),
    },
    {
      ...b,
      nom: 'morceau, les réglages',
      y: b.y + LIGNES,
      h: RANG,
      dessiner: (X) =>
        poserLesLignes(X, MARGE, 0, leMorceau.lire(atelier.projet), leMorceau, { teinte: COULEURS[2] ?? null }),
    },
    {
      ...b,
      nom: 'morceau, taper',
      y: b.y + LIGNES + RANG + 8,
      h: 28,
      dessiner: (X, _, h) =>
        void mots(
          X,
          14,
          0,
          h,
          [
            // Dès l'appui : c'est là qu'on tape. Deux de suite sont deux temps, jamais un double clic.
            [T.tap, () => undefined, { n: BLANC, prendre: taper }],
            [T.fini, () => cote.montrer('son')],
          ],
          { ecart: 26, z: 2 },
        ),
    },
  ],
};
