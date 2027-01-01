// La liste des vingt-six effets, et NONE : la même pour un bras et pour une sortie du mixage.
import { EFFETS_COURTS, SOUND as T } from '../../textes/bras-sound';
import type { Contexte } from '../page';
import type { Teinte } from '../toile';
import { BLANC, choix, CLAIR, mot, MOT } from '../traits';
import { EFFETS } from './chaine';

const [MARGE, COLONNES, RANGS, LARGEUR] = [4, 4, 7, 62];

export interface ListeDesEffets {
  /** La sorte qui est à la place choisie ; null : elle est vide. */
  readonly ici: string | null;
  readonly teinte: Teinte | null;
  /** On en a touché un ; null : NONE. */
  readonly prendre: (sorte: string | null) => void;
  readonly fini: () => void;
}
export function dessinerLesEffets(X: Contexte, y: number, h: number, l: ListeDesEffets): void {
  const r = h / RANGS;
  for (const [k, sorte] of [...EFFETS, null].entries()) {
    const [x, yy] = [MARGE + (k % COLONNES) * LARGEUR, y + Math.floor(k / COLONNES) * r];
    const nom = sorte === null ? T.aucun : (EFFETS_COURTS[sorte]?.[0] ?? sorte);
    choix(X.E, x + LARGEUR / 2, yy + r / 2 - 5, nom, sorte === l.ici, { teinte: l.teinte, n: sorte === null ? MOT : CLAIR }); // prettier-ignore
    X.cible(x, yy, LARGEUR, r, { nom: `prendre ${sorte ?? 'rien'}`, faire: () => l.prendre(sorte) });
  }
  // La dernière case : NONE est juste avant.
  const dernier = MARGE + (COLONNES - 1) * LARGEUR;
  mot(X.E, dernier + LARGEUR / 2, y + (RANGS - 0.5) * r - 5, T.fini, { n: BLANC, a: 'c' });
  X.cible(dernier, y + (RANGS - 1) * r, LARGEUR, r, { nom: 'fini', faire: l.fini });
}
