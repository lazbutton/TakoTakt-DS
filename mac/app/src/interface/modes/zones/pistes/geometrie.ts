// Où sont les places de la bande, sans écran : leur taille, celle du motif en petit et du fader, et où tombe chacune
// dans la fenêtre. Zone.svelte s'y dessine, le menu d'une place et « Nouvelle piste » s'y posent. La taille de la
// fenêtre vient de modes.taille : rien n'est refait ici.
import type { Taille } from '../../taille';

/** Dans la carte : sa marge (en haut, sur les côtés), sa tête, l'écart sous elle et entre deux places. */
export const MARGE = [12, 14] as const;
export const TETE = 26;
export const ECART = 8;
/** La carte des tranches a deux points de marge de plus en bas (bande_tranches() des maquettes) : la zone les ôte à la
 * hauteur des tranches, pas « disposer », qui place le menu, la feuille et le glissé. */
export const SOUS_LES_TRANCHES = 2;
/** La hauteur d'une place dans une bande en places, et celle de son motif. */
const PLACE = 112;
const MOTIF = 28;
/** Le motif ne prend pas toute la hauteur d'une grande bande. */
const MOTIF_AU_PLUS = 96;
/** Sous cette largeur, M, S et la valeur du fader ne tiennent plus côte à côte sous le motif. */
const LARGE = 82;
/** Dans une place serrée, le nom prend toute la largeur : le fader commence dessous. */
const SOUS_LE_NOM = 23;

export interface Disposition {
  /** Une place. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Son motif en petit, qui donne sa largeur à toute la colonne de gauche. */
  readonly motif: readonly [number, number];
  /** Une petite fenêtre : le nom au-dessus de tout, la valeur du fader à la place du son quand on le tient. */
  readonly serree: boolean;
  readonly fader: number;
}

export function disposer(t: Taille): Disposition {
  const tranches = t.bande === 'tranches';
  const hauteur = t.hauteurBande - 2 * MARGE[0] - TETE - ECART;
  const serree = t.motif[0] < LARGE;
  return {
    largeur: tranches ? t.tranche : t.place[0],
    hauteur,
    // Des tranches étroites : le motif d'une place y tiendrait trop large.
    motif: [
      tranches ? Math.min(t.motif[0], t.tranche - 53) : t.motif[0],
      Math.min(MOTIF + hauteur - PLACE, MOTIF_AU_PLUS),
    ],
    serree,
    fader: hauteur - 20 - (serree ? SOUS_LE_NOM : 0),
  };
}

/** D'une place à la suivante. */
export const pasDesPlaces = (t: Taille): number => disposer(t).largeur + ECART;
/** Dans la fenêtre : le milieu de cette place (de 1 à 8), et le haut de toutes. */
export const milieuDeLaPlace = (t: Taille, place: number): number =>
  t.zones.pistes.x + MARGE[1] + (place - 1) * pasDesPlaces(t) + disposer(t).largeur / 2;
export const hautDesPlaces = (t: Taille): number => t.zones.pistes.y + MARGE[0] + TETE + ECART;

/** Ce qui s'ouvre au-dessus d'une place : une bulle et son bec. */
export interface Bulle {
  readonly gauche: number;
  /** Où finit la bulle, compté du haut de la fenêtre. */
  readonly fin: number;
  /** Le bec, compté du bord gauche de la bulle. */
  readonly bec: number;
}
/** Entre la bulle et la place : le bec y tient. */
const AU_DESSUS = 14;
const DU_BORD = 8;
/** La demi-largeur du bec, et ce qu'il garde des coins ronds. */
export const BEC = 11;
const DU_COIN = 16;

/** Une bulle de cette largeur au milieu de la place, sans sortir de la fenêtre ; son bec, lui, vise toujours la place. */
export function bulleSur(t: Taille, place: number, largeur: number): Bulle {
  const milieu = milieuDeLaPlace(t, place);
  const gauche = Math.min(Math.max(milieu - largeur / 2, DU_BORD), t.fenetre[0] - DU_BORD - largeur);
  const bec = Math.min(Math.max(milieu - gauche, DU_COIN + BEC), largeur - DU_COIN - BEC);
  return { gauche, fin: hautDesPlaces(t) - AU_DESSUS, bec };
}

/** La place où tombe une piste qu'on glisse de tant de pixels : une de celles qui portent une piste. */
export const placeGlissee = (de: number, dx: number, pas: number, pistes: number): number =>
  Math.min(Math.max(de + Math.round(dx / pas), 1), pistes);

/** De combien de places s'écarte la piste de cette place pendant qu'on en glisse une autre : 1, 0 ou −1. */
export function ecartee(place: number, de: number, vers: number): number {
  if (place > de && place <= vers) return -1;
  if (place < de && place >= vers) return 1;
  return 0;
}

/** Un trait du motif en petit : les notes d'une même force qui partent dans une même mesure, d'un seul contour. */
export interface Trait {
  /** Sa mesure et sa force : d'un motif au suivant, le même trait. */
  readonly cle: number;
  readonly opacite: number;
  /** Le contour, comme l'écrit un <path>. */
  readonly d: string;
}
interface Note {
  readonly pas: number;
  /** Comptée du bas. */
  readonly rangee: number;
  readonly duree: number;
  /** De 0 à 1. */
  readonly force: number;
}
const TOUR = 64;
const MESURE = 16;
/** L'opacité d'une note forte, moyenne, douce. */
const OPACITES = [1, 0.78, 0.55] as const;
const COIN = 0.8;
/** Une décimale au plus, comme f1() des maquettes. */
const f1 = (x: number): number => Math.round(x * 10) / 10;

/** Une note, d'un pas à l'autre, en un rectangle aux coins ronds : ce que dessine Miniature, en contour. */
function contour(de: number, fin: number, rangee: number, u: number, hr: number, rangees: number): string {
  const h = f1(Math.max(hr - 0.6, 1.5));
  const l = f1(Math.max((fin - de) * u - 1.2, 1.3));
  const [rx, ry] = [Math.min(COIN, l / 2), Math.min(COIN, h / 2)];
  const [x, y] = [f1(de * u + 0.6), f1(3 + (rangees - 1 - rangee) * hr + 0.3)];
  const coin = `a${rx} ${ry} 0 0 1 `;
  const [droit, haut] = [l - 2 * rx, h - 2 * ry].map((v) => Math.round(v * 100) / 100);
  return `M${x + rx} ${y}h${droit}${coin}${rx} ${ry}v${haut}${coin}${-rx} ${ry}h-${droit}${coin}${-rx} ${-ry}v-${haut}${coin}${rx} ${-ry}z`;
}
/** Le rang de la force d'une note dans OPACITES. */
const rangDe = (force: number): 0 | 1 | 2 => (force >= 1 ? 0 : force > 0.5 ? 1 : 2);

/** Le motif en petit d'une place, aux mesures de Miniature (composants/grille). Elle a un rectangle par note, cinq cents
 * pour une batterie, qui glissent tous d'un rang dès qu'une note se pose : six places coûtaient ainsi autant que la grille
 * entière. Ici, trois traits au plus par mesure : une note ne redessine que le sien. */
export function traitsDuMotif(notes: readonly Note[], rangees: number, largeur: number, hauteur: number): Trait[] {
  const u = largeur / TOUR;
  const hr = (hauteur - 6) / rangees;
  const ds = Array.from({ length: (TOUR / MESURE) * OPACITES.length }, () => '');
  for (const n of notes) {
    const fin = Math.min(n.pas + n.duree, TOUR);
    if (n.pas < 0 || fin <= n.pas) continue;
    ds[Math.floor(n.pas / MESURE) * OPACITES.length + rangDe(n.force)] += contour(n.pas, fin, n.rangee, u, hr, rangees);
  }
  return ds.flatMap((d, cle) => (d === '' ? [] : [{ cle, opacite: OPACITES[cle % OPACITES.length] ?? 1, d }]));
}

/** Une seule mesure du motif, dans toute la largeur : le contour de ses notes fortes, moyennes, douces. Une note venue de
 * la mesure d'avant s'y prolonge. */
export function traitsDUneMesure(
  notes: readonly Note[],
  rangees: number,
  mesure: number,
  largeur: number,
  hauteur: number,
): [string, string, string] {
  const u = largeur / MESURE;
  const hr = (hauteur - 6) / rangees;
  const debut = mesure * MESURE;
  const ds: [string, string, string] = ['', '', ''];
  for (const n of notes) {
    const [de, fin] = [Math.max(n.pas - debut, 0), Math.min(n.pas + n.duree - debut, MESURE)];
    if (fin > de) ds[rangDe(n.force)] += contour(de, fin, n.rangee, u, hr, rangees);
  }
  return ds;
}
