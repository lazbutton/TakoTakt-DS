// Ce que partagent les onglets des réglages : une ligne « nom, choix », et des mots qui passent à la ligne.
import type { Contexte } from '../../page';
import { bouton, CLAIR, coupe, largeurMot, lib, MOT, type OptionsDeBouton } from '../../traits';

export type UnChoix = readonly [mot: string, faire: (() => void) | null, options?: OptionsDeBouton];

/** Où commencent les choix, après le nom de leur ligne. */
export const CHOIX = 140;
export const HAUT = 30;
const [ECART, TAILLE] = [22, 1.7] as const;

/** Des choix l'un après l'autre, à la ligne quand il n'y a plus de place. Rend le bas du dernier. */
export function enLignes(X: Contexte, x: number, y: number, l: number, choix: readonly UnChoix[]): number {
  let [u, v] = [x, y];
  for (const [s, faire, o = {}] of choix) {
    const dit = coupe(s, l, TAILLE);
    const w = largeurMot(dit, TAILLE);
    if (u > x && u + w > x + l) [u, v] = [x, v + HAUT];
    bouton(X, u - ECART / 2, v, w + ECART, HAUT, dit, faire, { z: TAILLE, n: MOT, ...o });
    u += w + ECART;
  }
  return v + HAUT;
}
export function uneLigne(X: Contexte, y: number, l: number, nom: string, choix: readonly UnChoix[]): number {
  lib(X.E, 0, y + HAUT / 2 - 4.2, nom, { z: TAILLE, n: CLAIR });
  return enLignes(X, CHOIX, y, l - CHOIX, choix);
}
/** ON, OFF. */
export const ouiNon = (mots: readonly [string, string], la: boolean, mettre: (oui: boolean) => void, nom: string): readonly UnChoix[] => [
  [mots[0], () => void (la || mettre(true)), { la, nom: `${nom} oui` }],
  [mots[1], () => void (la && mettre(false)), { la: !la, nom: `${nom} non` }],
]; // prettier-ignore
/** Un texte en lignes de cette largeur au plus, coupé après « entre » : une espace, ou la barre d'un chemin. */
export function lignesDe(texte: string, l: number, z: number, entre = ' '): readonly string[] {
  const bouts = texte.split(entre);
  const lignes: string[] = [];
  let ici = '';
  for (const [i, bout] of bouts.entries()) {
    const m = i < bouts.length - 1 ? bout + entre : bout;
    if (ici !== '' && largeurMot((ici + m).trimEnd(), z) > l) {
      lignes.push(ici.trimEnd());
      ici = m;
    } else ici += m;
  }
  return [...lignes, ici.trimEnd()];
}
