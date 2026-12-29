// Des mots qui agissent, en deux colonnes : le mot, et dessous ce qu'il fait. Ceux de la maquette (feuilleMorceau).
import type { Actes } from '../doigts';
import type { Contexte } from '../page';
import { BLANC, CLAIR, ETEINT, FAIBLE, largeurMot, lib, mot, sous } from '../traits';

export interface Mot {
  readonly mot: string;
  readonly quoi: string;
  /** Ce que fait un doigt ; null : il est éteint. */
  readonly actes: Omit<Actes, 'nom'> | null;
  /** Ce qu'il fait doit se lire avant d'y toucher. */
  readonly clair?: boolean;
  /** Il est en route. */
  readonly attend?: boolean;
}
export function dessinerLesMots(X: Contexte, y: number, h: number, mots: readonly Mot[], colonnes = 2): void {
  const { E } = X;
  const [l, r] = [248 / colonnes, h / Math.ceil(mots.length / colonnes)];
  for (const [k, m] of mots.entries()) {
    const [x, yy] = [4 + (k % colonnes) * l, y + Math.floor(k / colonnes) * r];
    const c = yy + r / 2;
    const place = l - 16;
    const z = Math.min(2, place / largeurMot(m.mot, 1));
    mot(E, x + 10, c - 11, m.mot, { n: m.actes === null ? ETEINT : BLANC, z });
    lib(E, x + 10, c + 4, m.quoi, { n: m.actes === null ? ETEINT : m.attend === true || m.clair === true ? CLAIR : FAIBLE, z: Math.min(1.2, place / largeurMot(m.quoi, 1)) }); // prettier-ignore
    if (m.attend) sous(E, x + 10, x + 10 + largeurMot(m.mot, z), c + 14, { attend: true });
    if (m.actes !== null) X.cible(x, yy, l, r, { nom: m.mot, ...m.actes });
  }
}
