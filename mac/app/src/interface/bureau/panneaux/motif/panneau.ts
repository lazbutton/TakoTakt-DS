// Le motif du bras choisi, à droite de COMPO (PATTERN). `leMotif` de la maquette.
import { atelier } from '../../../etat/atelier.svelte';
import { HARMONIE as T } from '../../../textes/bureau-harmonie';
import { bureau } from '../../etat.svelte';
import { cote, touche } from '../../harmonie/cote.svelte';
import type { Panneau } from '../../page';
import { BLANC, couleurDuBras, mots } from '../../traits';
import { poserLeDessin } from '../reglage/dessin';
import { LARGEUR, poserLesLignes, RANG } from '../reglage/ligne';
import { DESSIN, MARGE, SOUS, ZOOM } from '../reglage/place';
import { poserLEtalement } from './etaler';
import { leMotif } from './motif';

const LIGNES = SOUS + 6;
/** Deux rangs, toujours : DONE ne bouge pas d'un bras à l'autre. */
const FIN = LIGNES + 2 * RANG + 6;

const montre = () => atelier.essai ?? atelier.projet;

export const panneau: Panneau = {
  touche,
  zones: (b) => [
    {
      ...b,
      nom: 'motif, le dessin',
      h: SOUS,
      dessiner: (X) => poserLeDessin(X, MARGE, DESSIN, ZOOM, montre(), leMotif(atelier.piste)),
    },
    {
      ...b,
      nom: 'motif, les réglages',
      y: b.y + LIGNES,
      h: 2 * RANG,
      dessiner(X) {
        const g = leMotif(atelier.piste);
        poserLesLignes(X, MARGE, 0, g.lire(montre()), g, { teinte: couleurDuBras(bureau.place) });
        // HITS et OVER (SPREAD), au bout du second rang : la même place pour tous les bras.
        poserLEtalement(X, MARGE + 2 * LARGEUR, RANG, couleurDuBras(bureau.place));
      },
    },
    {
      ...b,
      nom: 'motif, fini',
      y: b.y + FIN,
      h: 26,
      dessiner: (X, _, h) => void mots(X, 14, 0, h, [[T.fini, () => cote.montrer('son'), { n: BLANC }]]),
    },
  ],
};
