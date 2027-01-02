// Qui court sur le fil du son à cet instant, sans écran ni moteur : des frappes, et la place de la lecture. Essayé par
// essais/unitaires/compose-mouvement.test.ts.
import { ageEnLecture, COURT } from '../../mouvement/lois';

/** Ce qui joue à un pas de la phrase. */
export interface Frappe {
  readonly k: number;
  /** Au bout de combien de pas il rejoue : la phrase, ou la longueur de son fût. */
  readonly longueur: number;
}
export interface EnRoute<F extends Frappe> {
  readonly frappe: F;
  /** Depuis quand, en secondes, et en pas. */
  readonly age: number;
  readonly pas: number;
}
/** Au plus : un roulement de huit fûts ne fait pas un trait plein. */
const AU_PLUS = 14;

/** Celles qui jouent depuis moins d'une demi-seconde, la plus récente d'abord. « ici » : la lecture, en pas de la phrase
 * depuis que les motifs ont commencé ; « pas » : ce qu'en dure un, en secondes ; « depuis » : combien ont passé depuis qu'on lit. */
export function enRoute<F extends Frappe>(
  frappes: readonly F[],
  ici: number,
  pas: number,
  depuis: number,
): EnRoute<F>[] {
  return frappes
    .flatMap((frappe) => {
      const age = ageEnLecture(ici, frappe.k, frappe.longueur, pas, depuis);
      return age === null || age >= COURT ? [] : [{ frappe, age, pas: age / pas }];
    })
    .sort((a, b) => a.age - b.age)
    .slice(0, AU_PLUS);
}

/** Depuis quand on lit, en pas du morceau : un saut (une autre section, un retour au début) recommence. Ce qui précède n'a pas
 * joué. */
export class Parti {
  private de: number | null = null;
  private vu = 0;
  arreter(): void {
    this.de = null;
  }
  /** Combien de pas ont passé. Le moteur ne parle qu'un peu après le premier : on compte du pas entier. */
  lire(ici: number): number {
    if (this.de === null || ici < this.vu - 0.5 || ici > this.vu + 2) this.de = Math.floor(ici);
    this.vu = ici;
    return ici - this.de;
  }
}
