// Les cinq mouvements de la fenêtre : la corde, le courant, l'ambre, le trait, les bras. Chacun dit quelque chose, aucun
// n'est un décor ; leurs durées et leurs ampleurs sont celles de la maquette (outils/maquette_compose/vivant.js). Le mode
// d'emploi : mouvement/LISEZMOI.md.
//
// Rien ne tourne quand rien ne bouge : une zone ne se refait que tant que ce qu'elle a lu d'un mouvement vit (Contexte.age),
// ou que la lecture tourne. « Réduire les animations » les arrête tous : chacun est alors à sa forme au repos.
import { couder, couleur, peindre, suivre } from './mouvement/crayon';
import * as loi from './mouvement/lois';
import { calme, heure, mouvements } from './mouvement/registre';
import type { Contexte } from './page';
import type { Point } from './souris';
import { AMBRE, BLANC, CLAIR, pave, trait, voile, type OptionsDeTrait, type Teinte } from './traits';

export { calme } from './mouvement/registre';
export {
  ACCORDS,
  ageEnLecture,
  COURT,
  debord,
  eclat,
  EVEIL,
  NOTES,
  RANGE,
  SECTIONS,
  tempsAvant,
  VIBRE,
} from './mouvement/lois';
export type { Allure } from './mouvement/lois';

/** Les traits de la maquette sont plus fins que ceux de l'app : cette part-là de leur gras. */
export const FIN = 0.6;

/** L'âge de ce mouvement, et la zone se refait tant qu'il vit ; null : au repos. Elle le demande même au calme : on peut
 * rendre ses animations à macOS app ouverte, et la corde suivante doit la trouver. */
function ageDe(X: Contexte, cle: string, duree: number): number | null {
  const a = X.age(cle, duree);
  return calme() ? null : a;
}
const montre = new loi.Montre();

/** Un mouvement part, pour tant de secondes ; « force » : son ampleur. Rien, si l'on réduit les animations. */
export function lancer(cle: string, duree: number, force = 1): void {
  if (!calme()) mouvements.lancer(cle, duree, force);
}

// --- La corde : on vient de régler ce trait, ou une note le frappe -----------------------------------------------------

/** Pince cette corde. */
export const pincer = (cle: string, force = 1): void => lancer(cle, loi.VIBRE, force);

export interface OptionsDeCorde extends OptionsDeTrait {
  /** En lecture : depuis quand la note l'a frappée, en secondes, d'après la position du moteur (ageEnLecture). */
  readonly age?: number;
  /** La force de cette note-là ; d'office 1. */
  readonly force?: number;
}
/** Ce qui la fait vibrer : le plus récent, de la main ou de la lecture. */
function frappe(X: Contexte, cle: string, o: OptionsDeCorde): { age: number; force: number } | null {
  const a = ageDe(X, cle, loi.VIBRE);
  const b = calme() || o.age === undefined || o.age < 0 || o.age >= loi.VIBRE ? null : o.age;
  if (b !== null && (a === null || b < a)) return { age: b, force: o.force ?? 1 };
  return a === null ? null : { age: a, force: mouvements.force(cle) };
}
const vibre = (X: Contexte, cle: string, o: OptionsDeCorde): number => {
  const f = frappe(X, cle, o);
  return f === null ? 0 : loi.elan(f.age, f.force);
};
/** Un trait, de x1 à x2, qui vibre comme une corde quand on l'a pincé. */
export function corde(
  X: Contexte,
  cle: string,
  x1: number,
  x2: number,
  y: number,
  gris: number,
  o: OptionsDeCorde = {},
): void {
  trait(X.E, loi.pointsDeLaCorde(x1, x2, y, vibre(X, cle, o)), gris, { gras: FIN, ...o });
}
/** La même, debout : le fil d'un fader. */
export function cordeDebout(
  X: Contexte,
  cle: string,
  x: number,
  y1: number,
  y2: number,
  gris: number,
  o: OptionsDeCorde = {},
): void {
  const points = loi.pointsDeLaCorde(y1, y2, x, vibre(X, cle, o)).map(([v, u]) => [u, v] as const);
  trait(X.E, points, gris, { gras: FIN, ...o });
}
/** Celle qui n'est là que le temps de sonner : la ligne d'une grille, sous la note qui la frappe. */
export function cordeFrappee(
  X: Contexte,
  cle: string,
  x1: number,
  x2: number,
  y: number,
  teinte: Teinte | null,
  o: OptionsDeCorde = {},
): void {
  const f = frappe(X, cle, o);
  if (f === null) return;
  voile(X.E, loi.reste(f.age), () =>
    trait(X.E, loi.pointsDeLaCorde(x1, x2, y, loi.elan(f.age, f.force)), BLANC, { gras: FIN, teinte, ...o }),
  );
}

// --- Le courant : le bras choisi sonne, et son son va jusqu'à la sortie ------------------------------------------------

/** Une note qui court sur le fil : depuis quand elle joue, en secondes ; d'où elle part, son x dans la zone, à la hauteur du
 * premier point du fil ; sa force, de 0 à 1. */
export interface NoteQuiCourt {
  readonly age: number;
  readonly de: number;
  readonly force: number;
}
/** Le fil, d'un point à l'autre, et les notes qui y courent : d'un bout à l'autre en une demi-seconde. Une note plus
 * vieille n'y est plus. */
export function courant(
  X: Contexte,
  fil: readonly Point[],
  notes: readonly NoteQuiCourt[],
  teinte: Teinte | null,
): void {
  peindre(X.E, (c) => {
    c.strokeStyle = couleur(teinte);
    c.globalAlpha = 0.45;
    c.lineWidth = 1.2 * loi.PT;
    couder(c, fil, 8 * loi.PT);
    c.stroke();
  });
  traines(X, fil, notes, teinte);
}
/** Les notes seules, sur un chemin qu'on ne trace pas : celles qui rejoignent le fil en route. */
export function traines(
  X: Contexte,
  fil: readonly Point[],
  notes: readonly NoteQuiCourt[],
  teinte: Teinte | null,
): void {
  if (calme() || notes.length === 0) return;
  peindre(X.E, (c) => {
    c.fillStyle = couleur(teinte);
    for (const { age, de, force } of notes)
      for (const { u, r, o } of loi.traine(age, force)) {
        const [x, y] = loi.surLeFil(fil, de, u);
        c.globalAlpha = o;
        c.beginPath();
        c.arc(x, y, r, 0, 2 * Math.PI);
        c.fill();
      }
  });
}

// --- L'ambre : il attend la mesure -------------------------------------------------------------------------------------

/** Ce qui attend la mesure : un trait d'ambre, en tirets qui marchent vers la droite tant que la lecture tourne. */
export function ambre(X: Contexte, x1: number, x2: number, y: number): void {
  let avance = 0;
  if (!calme() && X.joue) {
    void X.pas; // à chaque image
    avance = loi.marche(montre.lire(heure()));
  }
  trait(X.E, [[x1, y], [x2, y]], BLANC, { gras: FIN, teinte: AMBRE, tirets: [loi.TIRET, loi.TIRET, avance] }); // prettier-ignore
}

// --- Le trait : rien n'apparaît d'un coup ------------------------------------------------------------------------------

/** Ce nom se dessine, de gauche à droite : on vient d'ouvrir la section, de la varier. « combien » : le rang du dernier. */
export const tracer = (cle: string, combien = 0, allure: loi.Allure = loi.NOTES): void =>
  lancer(cle, loi.entier(combien, allure));
/** Où en est ce qui se dessine : de 0 à 1, d'office 1. « rang » : sa place dans la suite ; le premier part d'abord. */
export function trace(X: Contexte, cle: string, rang = 0, allure: loi.Allure = loi.NOTES): number {
  const a = ageDe(X, cle, loi.entier(rang, allure));
  return a === null ? 1 : loi.avance(a, rang, allure);
}
/** Une note qu'on vient de poser, et de combien elle est grande : elle pousse, dépasse un peu, et se pose à 1. */
export const poser = (cle: string): void => lancer(cle, loi.POUSSE);
export function pousse(X: Contexte, cle: string): number {
  const a = ageDe(X, cle, loi.POUSSE);
  return a === null ? 1 : loi.rebond(a / loi.POUSSE);
}

/** Un panneau s'ouvre : son contour se trace. */
export const ouvrir = (cle: string): void => lancer(cle, loi.ARRIVE * loi.OUVRE);
/** Où en est ce panneau, de 0 à 1 : la clarté de ce qu'il porte. */
export function ouvert(X: Contexte, cle: string): number {
  const a = ageDe(X, cle, loi.ARRIVE * loi.OUVRE);
  return a === null ? 1 : loi.rejoint(0, 1, a, loi.OUVRE);
}
export function contour(
  X: Contexte,
  cle: string,
  x: number,
  y: number,
  l: number,
  h: number,
  gris: number = CLAIR,
  { r = 5, ...o }: OptionsDeTrait & { readonly r?: number } = {},
): void {
  const tour = [[x + r, y] as const, ...pave(x, y, l, h, r).slice(0, -1)];
  trait(X.E, loi.jusquA(tour, ouvert(X, cle)), gris, { gras: FIN, ...o });
}

const places = new Map<string, { de: number; a: number }>();
const PLEIN = 2048;
/** Une valeur qui rejoint la sienne au lieu d'y sauter : le cadre qui glisse d'une case à l'autre, un bras qui se range. La
 * première fois, elle y est. « tau » : en secondes, petit, c'est vite. */
export function vers(X: Contexte, cle: string, cible: number, tau = 0.1): number {
  const nom = `vers ${cle}`;
  const duree = loi.ARRIVE * tau;
  const p = places.get(cle);
  const a = p === undefined ? null : ageDe(X, nom, duree);
  const ici = p === undefined || calme() ? cible : a === null ? p.a : loi.rejoint(p.de, p.a, a, tau);
  if (p?.a === cible) return ici;
  if (places.size >= PLEIN) places.clear();
  places.set(cle, { de: ici, a: cible });
  if (ici === cible) return cible;
  lancer(nom, duree);
  return ageDe(X, nom, duree) === null ? cible : ici;
}

// --- Les bras : elle tient chaque piste --------------------------------------------------------------------------------

export interface OptionsDeBras {
  /** Ce qu'on entend d'elle, de 0 à 1. */
  readonly niveau: number;
  /** De 0 à 1 : tendu jusqu'à sa piste ; un bras coupé se range à 0,42 (RANGE). */
  readonly long: number;
  /** Sa place, comptée de 0. */
  readonly rang: number;
  /** Combien ils sont ; d'office huit. */
  readonly combien?: number;
  /** Celui qu'on a choisi. */
  readonly la: boolean;
  readonly teinte: Teinte;
}
/** Un bras de la pieuvre, du milieu de son cou à sa main, posée sur sa piste : il ondule, grossit avec le niveau, et sa main
 * tombe à chaque note. Il ne demande aucune image : qui lit X.niveau en a déjà une à chaque fois. */
export function bras(X: Contexte, cou: Point, main: Point, o: OptionsDeBras): void {
  const fige = calme();
  const niveau = fige ? 0 : o.niveau;
  const { long, rang, combien = 8, la, teinte } = o;
  const g: loi.Geste = { niveau, long, rang, combien, joue: X.joue, n: fige ? null : montre.lire(heure()) };
  peindre(X.E, (c) => {
    const v = loi.clarte(niveau, long);
    c.strokeStyle = la ? couleur(null) : `rgb(${v},${v},${v})`;
    c.lineWidth = loi.grosseur(niveau, la);
    c.lineCap = 'round';
    suivre(c, loi.filDuBras(cou, main, g));
    c.stroke();
    if (long <= loi.TENDU) return;
    const { r, o: clair } = loi.paume(niveau);
    c.fillStyle = couleur(teinte);
    c.globalAlpha = clair;
    c.beginPath();
    c.arc(main.x, main.y - loi.leve(g), r, 0, 2 * Math.PI);
    c.fill();
  });
}
