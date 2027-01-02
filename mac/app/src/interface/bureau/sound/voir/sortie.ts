// Ce qui sort de tout le morceau : sa crête en ce moment, et la plus haute depuis le début de la lecture. Le moteur les dit
// toujours : rien n'est à demander.
import { atelier } from '../../../etat/atelier.svelte';
import { placeDuNiveau, SILENCE } from '../../../etat/niveaux.svelte';
import { VOIR as T } from '../../../textes/compose-voir';
import type { Contexte } from '../../page';
import { BLANC, CLAIR, ETEINT, MOT, trait } from '../../traits';
import { titre } from './communs';

const GENERAL = 7;
export function laSortie(X: Contexte, l: number, h: number): void {
  const { E } = X;
  const { crete } = atelier.niveaux;
  const ici = Math.max(...(atelier.niveaux.tranches[GENERAL] ?? [SILENCE]));
  const tue = crete <= SILENCE;
  titre(X, l, T.sortie, tue ? T.silence : `${(Math.round(crete * 10) / 10 || 0).toFixed(1)} DB`, tue ? MOT : BLANC);
  const y = h - 6;
  trait(E, [[0, y], [l, y]], ETEINT, { gras: 1.1 }); // prettier-ignore
  if (ici > SILENCE) trait(E, [[0, y], [l * placeDuNiveau(ici), y]], BLANC, { gras: 1.1 }); // prettier-ignore
  const u = l * placeDuNiveau(crete);
  if (u > 0) trait(E, [[u, y - 4], [u, y + 4]], CLAIR, { gras: 0.8 }); // prettier-ignore
}
