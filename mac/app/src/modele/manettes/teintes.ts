// Les teintes que prennent les pads : celles de l'app (K et COUL d'outils/maquettes_grille_base.py, un essai compare).
// Elles sont écrites ici parce qu'elles partent en octets vers un appareil, pas dans une feuille de style.
import { rvb, type Rvb } from './palette';

const [ROUGE, CYAN, BLEU, CITRON] = ['#F75A52', '#52CED6', '#7BA5F7', '#EFE75A'];
const [MENTHE, VIOLET, ROSE, LILAS] = ['#5AE7B5', '#C694EF', '#F773AD', '#AD7BFF'];
export const KICK = '#2F9FAD';
export const VERT = '#4AC68C';
export const BLANC = '#FCFCFF';
export { CITRON, CYAN, ROUGE };

/** Les huit colonnes : Accords, Basse, Arpège, Mélodie, Batterie, Kick, Caisse, Charley. */
export const TEINTES_COLONNES: readonly string[] = [ROSE, BLEU, VERT, VIOLET, CYAN, KICK, CYAN, '#A5EBEF'];

/** Les huit effets tenus, dans l'ordre d'EFFETS_TENUS. */
export const TEINTES_TENUS: readonly string[] = [ROUGE, CYAN, BLEU, CITRON, MENTHE, VIOLET, ROSE, LILAS];

/** Une teinte affaiblie, pour un pad en 24 bits : t de 0 (éteint) à 1. */
export function affaiblir(teinte: string, t: number): Rvb {
  const [r, v, b] = rvb(teinte);
  return [Math.round(r * t), Math.round(v * t), Math.round(b * t)];
}
