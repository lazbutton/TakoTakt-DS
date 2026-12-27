// TakoTakt Atelier : la place de la fenêtre et son grossissement, les lois seules, sans Electron (S113). Ce qui les
// applique : fenetre.ts.
import { PLUS_PETITE } from '../interface/modes/taille';

/** Un rectangle de l'écran, en points : celui de la fenêtre, ou celui qu'un écran lui laisse (sans le menu ni le Dock). */
export interface Cadre {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
}
/** Ce que l'app garde de sa fenêtre d'un lancement à l'autre. */
export interface Gardee {
  /** Hors du plein écran. */
  readonly cadre: Cadre;
  readonly pleinEcran: boolean;
  /** Le cran demandé ; celui qui s'applique tient dans la fenêtre (cranQuiTient). */
  readonly grossissement: number;
}

/** Les crans de ⌘ + et ⌘ −. L'origine est le premier : plus petite, l'interface ne se lirait plus. */
export const CRANS = [1, 1.1, 1.25, 1.5, 1.75, 2] as const;

/** La fenêtre montre-t-elle encore toute l'interface à ce cran ? Sous PLUS_PETITE, la mise en page ne se tasse plus. */
export const tient = (cran: number, largeur: number, hauteur: number): boolean =>
  cran <= 1 || (largeur / cran >= PLUS_PETITE[0] && hauteur / cran >= PLUS_PETITE[1]);

/** Le plus grand cran qui tient dans cette fenêtre, sans dépasser celui qu'on a demandé. */
export const cranQuiTient = (voulu: number, largeur: number, hauteur: number): number =>
  CRANS.findLast((c) => c <= voulu && tient(c, largeur, hauteur)) ?? 1;

/** Le cran d'après (1) ou d'avant (−1) ; null : il n'y en a pas, ou la fenêtre est trop petite pour lui. */
export function cranVoisin(de: number, sens: 1 | -1, largeur: number, hauteur: number): number | null {
  const cran = sens > 0 ? CRANS.find((c) => c > de) : CRANS.findLast((c) => c < de);
  return cran !== undefined && tient(cran, largeur, hauteur) ? cran : null;
}

/** Ce que deux rectangles ont en commun, en points carrés. */
function commun(a: Cadre, b: Cadre): number {
  const l = Math.min(a.x + a.largeur, b.x + b.largeur) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.hauteur, b.y + b.hauteur) - Math.max(a.y, b.y);
  return Math.max(l, 0) * Math.max(h, 0);
}

/**
 * Où remettre la fenêtre : là où elle était, tout entière dans l'écran qui en montrait le plus. Cet écran n'est plus là
 * (débranché entre-temps) : au milieu du premier. Un écran plus petit qu'elle la réduit à sa taille.
 */
export function placer(cadre: Cadre, ecrans: readonly Cadre[]): Cadre {
  const [premier] = ecrans;
  if (premier === undefined) return cadre;
  const meilleur = ecrans.reduce((a, b) => (commun(cadre, b) > commun(cadre, a) ? b : a), premier);
  const vue = commun(cadre, meilleur) > 0;
  const largeur = Math.min(cadre.largeur, meilleur.largeur);
  const hauteur = Math.min(cadre.hauteur, meilleur.hauteur);
  const dedans = (v: number, de: number, place: number): number => Math.min(Math.max(v, de), de + place);
  const [dx, dy] = [meilleur.largeur - largeur, meilleur.hauteur - hauteur];
  return {
    x: vue ? dedans(cadre.x, meilleur.x, dx) : meilleur.x + Math.floor(dx / 2),
    y: vue ? dedans(cadre.y, meilleur.y, dy) : meilleur.y + Math.floor(dy / 2),
    largeur,
    hauteur,
  };
}

const unObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const unEntier = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 1e5;

/** Relit un rectangle gardé ; null : ce n'en est pas un. */
export function relireUnCadre(v: unknown): Cadre | null {
  if (!unObjet(v)) return null;
  const { x, y, largeur, hauteur } = v;
  return unEntier(x) && unEntier(y) && unEntier(largeur) && unEntier(hauteur) ? { x, y, largeur, hauteur } : null;
}

/** Relit ce que l'app a gardé ; null : rien, ou un fichier abîmé, et la fenêtre s'ouvre comme la première fois. */
export function relire(texte: string): Gardee | null {
  let v: unknown;
  try {
    v = JSON.parse(texte);
  } catch {
    return null;
  }
  if (!unObjet(v)) return null;
  const cadre = relireUnCadre(v['cadre']);
  if (cadre === null) return null;
  const { x, y, largeur, hauteur } = cadre;
  const { grossissement } = v;
  return {
    cadre: { x, y, largeur: Math.max(largeur, PLUS_PETITE[0]), hauteur: Math.max(hauteur, PLUS_PETITE[1]) },
    pleinEcran: v['pleinEcran'] === true,
    grossissement: CRANS.find((c) => c === grossissement) ?? 1,
  };
}

/** Lit une liste d'écrans donnée par un essai (ATELIER_ECRANS) : « [[x, y, largeur, hauteur], …] ». */
export function lesEcrans(texte: string): Cadre[] {
  const l = JSON.parse(texte) as [number, number, number, number][];
  return l.map(([x, y, largeur, hauteur]) => ({ x, y, largeur, hauteur }));
}
