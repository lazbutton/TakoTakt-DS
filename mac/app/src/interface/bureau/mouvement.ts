// Les cinq mouvements de la fenêtre : la corde, le courant, l'ambre, le trait, les bras. Chacun dit quelque chose, aucun
// n'est un décor ; leurs durées et leurs ampleurs sont celles de la maquette (outils/maquette_compose/vivant.js). Le mode
// d'emploi : mouvement/LISEZMOI.md.
//
// Contrat : les signatures sont là, et chacun dessine sa forme au repos. Le mouvement arrive derrière, sans rien y changer.
import { calme, mouvements } from './mouvement/registre';
import type { Contexte } from './page';
import type { Point } from './souris';
import { AMBRE, BLANC, ETEINT, grain, trait, type OptionsDeTrait, type Teinte } from './traits';

export { calme } from './mouvement/registre';

/** Les traits de la maquette sont plus fins que ceux de l'app : cette part-là de leur gras. */
export const FIN = 0.6;

/** Un mouvement part, pour tant de secondes ; « force » : son ampleur. Rien, si l'on réduit les animations. */
export function lancer(cle: string, duree: number, force = 1): void {
  if (!calme()) mouvements.lancer(cle, duree, force);
}

/** Ce qu'une corde vibre, en secondes. */
export const VIBRE = 1.8;
/** Pince cette corde : on vient de la régler, ou une note la frappe. */
export const pincer = (cle: string, force = 1): void => lancer(cle, VIBRE, force);

export interface OptionsDeCorde extends OptionsDeTrait {
  /** En lecture : depuis quand la note l'a frappée, en secondes, d'après la position du moteur. */
  readonly age?: number;
  /** La force de cette note-là ; d'office 1. */
  readonly force?: number;
}
/** Un trait, de x1 à x2, qui vibre comme une corde quand on l'a pincé. */
export function corde(
  X: Contexte,
  _cle: string,
  x1: number,
  x2: number,
  y: number,
  gris: number,
  o: OptionsDeCorde = {},
): void {
  trait(X.E, [[x1, y], [x2, y]], gris, { gras: FIN, ...o }); // prettier-ignore
}

/** Une note qui court sur le fil : depuis quand elle joue, en secondes ; d'où elle part, son x dans la zone, à la hauteur du
 * premier point du fil ; sa force, de 0 à 1. */
export interface NoteQuiCourt {
  readonly age: number;
  readonly de: number;
  readonly force: number;
}
/** Le fil, d'un point à l'autre, et les notes qui y courent. */
export function courant(
  X: Contexte,
  fil: readonly Point[],
  _notes: readonly NoteQuiCourt[],
  teinte: Teinte | null,
): void {
  trait(X.E, fil.map((p) => [p.x, p.y] as const), 5, { gras: FIN, teinte }); // prettier-ignore
}

/** Ce qui attend la mesure : un trait d'ambre, en tirets qui marchent. */
export function ambre(X: Contexte, x1: number, x2: number, y: number): void {
  trait(X.E, [[x1, y], [x2, y]], BLANC, { gras: FIN, teinte: AMBRE, tirets: [14 / 3, 14 / 3] }); // prettier-ignore
}

/** Où en est ce qui se dessine : de 0 à 1, d'office 1. « rang » : sa place dans la suite ; le premier part d'abord. */
export function trace(_X: Contexte, _cle: string, rang = 0): number {
  return rang < 0 ? 0 : 1;
}

export interface OptionsDeBras {
  /** Ce qu'on entend d'elle, de 0 à 1. */
  readonly niveau: number;
  /** De 0 à 1 : tendu jusqu'à sa piste ; un bras coupé se range à 0,42. */
  readonly long: number;
  /** Sa place, comptée de 0. */
  readonly rang: number;
  /** Combien ils sont ; d'office huit. */
  readonly combien?: number;
  /** Celui qu'on a choisi. */
  readonly la: boolean;
  readonly teinte: Teinte;
}
/** Un bras de la pieuvre, du milieu de son cou à sa main, posée sur sa piste. */
export function bras(X: Contexte, cou: Point, main: Point, { la, long, teinte }: OptionsDeBras): void {
  trait(X.E, [[cou.x, cou.y], [cou.x + (main.x - cou.x) * long, cou.y + (main.y - cou.y) * long]], la ? BLANC : ETEINT, { gras: FIN }); // prettier-ignore
  if (long > 0.97) grain(X.E, main.x, main.y, BLANC, 1, teinte);
}
