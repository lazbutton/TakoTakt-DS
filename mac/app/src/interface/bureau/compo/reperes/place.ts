// Où va chaque chose dans la boîte de la grille : une ligne d'état au-dessus, les noms à gauche, les notes, et dessous une
// bande : un autre bras en filigrane, ou les forces. Une fonction pure (essais/unitaires/compose-grille.test.ts).
import type { Boite } from '../../page';

/** Les noms des lignes, à gauche ; les accords et l'arpège, qui n'en ont pas, gardent la même marge : les temps tombent aux
 * mêmes endroits d'un bras à l'autre. */
export const NOMS = 40;
/** La ligne d'état ; le filigrane ; la bande des forces. */
const [ETAT, DERRIERE, FORCES] = [20, 22, 40] as const;
/** Ce qui reste toujours aux notes : neuf lignes qu'on lit encore ; les forces, elles, en prennent sur lui. */
const [NOTES, NOTES_AU_MOINS] = [104, 74] as const;

export type Dessous = 'forces' | 'filigrane' | null;
export interface PlaceDeLaGrille {
  readonly etat: Boite;
  readonly noms: Boite;
  readonly notes: Boite;
  readonly dessous: Boite | null;
  /** Le nom de ce qui est dessous. */
  readonly cote: Boite | null;
}
/** « voulu » : ce qu'on demande dessous. Le filigrane cède quand la place manque, les forces non : on les a demandées. */
export function placeDeLaGrille(b: Boite, voulu: Dessous): PlaceDeLaGrille {
  const reste = b.h - ETAT;
  const h = voulu === 'filigrane' ? (reste - DERRIERE >= NOTES ? DERRIERE : 0) : voulu === 'forces' ? Math.max(Math.min(FORCES, reste - NOTES_AU_MOINS), DERRIERE) : 0; // prettier-ignore
  const [y, x, l, hn] = [b.y + ETAT, b.x + NOMS, b.l - NOMS, reste - h];
  return {
    etat: { x, y: b.y, l, h: ETAT },
    noms: { x: b.x, y, l: NOMS, h: hn },
    notes: { x, y, l, h: hn },
    dessous: h === 0 ? null : { x, y: y + hn, l, h },
    cote: h === 0 ? null : { x: b.x, y: y + hn, l: NOMS, h },
  };
}
/** Dans la ligne d'état, comptés de son bord droit : VEL ; la petite carte, et le mot qui remontre tout. */
export const VEL = 30;
export const [CARTE, TOUT] = [84, 52] as const;
/** La gauche de la carte, dans la ligne d'état. */
export const gaucheDeLaCarte = (l: number): number => l - VEL - 6 - TOUT - CARTE;
