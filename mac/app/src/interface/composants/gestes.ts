// Les gestes qui règlent, sans écran : ce que devient une valeur quand on glisse, quand on tourne la
// molette de la souris ou quand on appuie sur une touche. Une cellule, un curseur, une macro et les
// points d'une courbe s'en servent tous : ils se règlent pareil. Essayé dans
// essais/unitaires/gestes.test.ts.
//
// La place sur la jauge (0 à 1) et le retour à la valeur viennent du registre fabriqué (versNorme,
// deNorme) : rien n'est recalculé ici.
import { borner, type Reglage } from '../../gen/registre';
import { deNorme, versNorme } from '../etendue';

/**
 * Ce qu'un composant appelle quand on le règle. « geste » : un numéro, le même pour tous les
 * changements d'un même geste (un glissé, une touche tenue) ; il change au geste suivant. C'est ce
 * qu'il faut pour qu'un glissé ne fasse qu'une annulation.
 */
export type Changer = (valeur: number, geste: number) => void;

let gestes = 0;

/** Le numéro d'un geste qui commence. */
export function nouveauGeste(): number {
  return ++gestes;
}

/** Avec Maj, dix fois plus fin. */
export const FIN = 0.1;

/** En pixels : ce qu'il faut bouger avant qu'un appui devienne un glissé. */
export const SEUIL = 3;

/** Un réglage par crans : un entier, un choix, une bascule. */
export function parCrans(r: Reglage): boolean {
  return r.genre !== 'continu';
}

/** Les pixels à parcourir pour toute la jauge : au moins 6 par cran, 24 quand il y en a peu. */
export function course(r: Reglage): number {
  if (!parCrans(r)) return 200;
  const crans = r.max - r.min;
  return Math.min(Math.max(crans * 6, Math.min(crans * 24, 200)), 800);
}

/** Sans le bruit des derniers chiffres binaires : 35, pas 35,000000000000004. */
function net(v: number): number {
  return Number(v.toPrecision(12));
}

/** La valeur à cette place de la jauge. */
export function aLaPlace(r: Reglage, place: number): number {
  return borner(r, net(deNorme(r, place)));
}

/**
 * Un glissé : il tient sa place sur la jauge entre deux mouvements, pour qu'un réglage par crans ne
 * perde pas les petits pas, et pour que Maj (fin) se prenne ou se lâche en route sans saut.
 */
export class Glissement {
  readonly geste = nouveauGeste();
  private place: number;
  private readonly depart: number;

  constructor(
    private readonly r: Reglage,
    private readonly valeur: number,
    private readonly pixels: number = course(r),
  ) {
    this.place = this.depart = versNorme(r, valeur);
  }

  /** Avance de tant de pixels (vers la droite ou vers le haut : plus), rend la valeur. */
  avancer(pixels: number, fin: boolean): number {
    const pas = (pixels / this.pixels) * (fin ? FIN : 1);
    this.place = Math.min(Math.max(this.place + pas, 0), 1);
    // Revenu à son départ, ou pas parti : la valeur exacte. Un temps sous 1 ms n'a pas de place à lui sur sa jauge, et
    // reviendrait à zéro.
    return this.place === this.depart ? this.valeur : aLaPlace(this.r, this.place);
  }
}

/** Un cran de plus ou de moins au clavier : un centième de la jauge, ou le cran suivant. */
export function avancerDe(r: Reglage, valeur: number, crans: number, fin: boolean): number {
  if (parCrans(r)) return borner(r, borner(r, valeur) + crans);
  return aLaPlace(r, versNorme(r, valeur) + crans * 0.01 * (fin ? FIN : 1));
}

/** Ce que devient la valeur à cette touche ; null : la touche ne règle rien. */
export function parTouche(r: Reglage, valeur: number, touche: string, fin: boolean): number | null {
  const page = parCrans(r) ? Math.max(1, Math.round((r.max - r.min) / 10)) : 10;
  switch (touche) {
    case 'ArrowRight':
    case 'ArrowUp':
      return avancerDe(r, valeur, 1, fin);
    case 'ArrowLeft':
    case 'ArrowDown':
      return avancerDe(r, valeur, -1, fin);
    case 'PageUp':
      return avancerDe(r, valeur, page, fin);
    case 'PageDown':
      return avancerDe(r, valeur, -page, fin);
    case 'Home':
      return r.min;
    case 'End':
      return r.max;
    case 'Delete':
    case 'Backspace':
      return r.defaut;
    default:
      return null;
  }
}

/** Dans une rangée de n choix, celui où mène cette touche ; null : elle n'y fait rien. On tourne en rond. */
export function choixParTouche(i: number, n: number, touche: string): number | null {
  if (n === 0) return null;
  switch (touche) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (i + 1) % n;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (i - 1 + n) % n;
    case 'Home':
      return 0;
    case 'End':
      return n - 1;
    default:
      return null;
  }
}

/** Dans une liste de n lignes, celle où mène cette touche ; null : elle n'y fait rien. On s'arrête au bout. */
export function ligneParTouche(i: number, n: number, touche: string): number | null {
  if (n === 0) return null;
  const pas = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -n, End: n }[touche];
  return pas === undefined ? null : Math.min(Math.max(i + pas, 0), n - 1);
}
