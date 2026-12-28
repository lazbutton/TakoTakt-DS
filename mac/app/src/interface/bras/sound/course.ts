// Ce que fait un doigt d'un réglage, sans écran. Une place va de 0 à 1 le long de la course ; pour un choix, c'est son
// rang. La place avance du chemin du doigt, à droite et vers le haut ; la valeur, elle, suit la courbe du registre : des
// hertz et des millisecondes avancent donc par rapports, sans que rien ici ait à le savoir.

/** Un doigt qui traverse le dessin, d'un bord à l'autre, fait une demi-course. */
export const PAR_TRAVERSEE = 0.5;
/** Et huit choix : un choix se laisse viser, et les seize divisions d'un LFO tiennent en deux traversées. */
export const CHOIX_PAR_TRAVERSEE = 8;

/** Ce qu'il faut savoir d'un réglage pour le glisser : combien il a de choix, null si c'est un nombre. */
export interface Course {
  readonly choix: number | null;
}
/** Un doigt posé sur un réglage. */
export interface Prise {
  /** Où il en était quand le doigt s'est posé. */
  readonly depart: number;
  /** Où le doigt l'a mené, avec la fraction : un choix ne change qu'une fois son cran passé. */
  readonly ici: number;
}
export const saisir = (place: number): Prise => ({ depart: place, ici: place });

const PRES = 1e-9;
/**
 * Le doigt avance de « traversees » largeurs de dessin depuis la dernière fois. Au bout de sa course le réglage attend le
 * doigt : revenir en arrière le bouge tout de suite, sans repasser par ce qu'on a glissé dans le vide.
 */
export function glisser(c: Course, p: Prise, traversees: number): Prise {
  const [haut, pas] = c.choix === null ? [1, PAR_TRAVERSEE] : [Math.max(c.choix - 1, 0), CHOIX_PAR_TRAVERSEE];
  const ici = Math.min(Math.max(p.ici + traversees * pas, 0), haut);
  return { ...p, ici: Math.abs(ici - p.depart) < PRES ? p.depart : ici };
}
/** La place à écrire : celle du départ, à l'unité près, quand le doigt y est revenu. */
export const placeDe = (c: Course, p: Prise): number => (c.choix === null ? p.ici : Math.round(p.ici));

/** Un toucher sur un choix déjà pris : le suivant, et le premier après le dernier. */
export const suivante = (c: Course, place: number): number =>
  c.choix === null ? place : (Math.round(place) + 1) % Math.max(c.choix, 1);
