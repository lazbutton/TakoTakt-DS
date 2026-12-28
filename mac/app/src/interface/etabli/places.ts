// Ce qu'une section donne au socle : ses places, et les écrans de chacune. Le socle (Lieu.svelte) en fait la page, à
// toutes les tailles : les noms au-dessus, deux écrans par rangée, l'un sous l'autre debout, la ligne des noms et deux
// écrans à la fois sur un téléphone. Une section ne mesure rien et ne range rien.
import type { Section } from '../etat/etabli.svelte';

/** Un mot dans un cadre, à droite du nom d'un écran : ce qu'on fait de cet écran sans toucher à ses molettes. */
export interface Acte {
  /** Ce qui s'écrit dans le cadre, en anglais (interface/textes/etabli-<fiche>.ts). */
  readonly mot: string;
  /** Ce qu'en dit un lecteur d'écran ; sans rien : le mot. */
  readonly dire?: string;
  readonly faire: () => void;
  /** La chose est en marche (le clic, la boucle) : le mot est allumé. */
  readonly allume?: boolean;
  /** C'est l'app qui propose : le cadre est en pointillé. */
  readonly propose?: boolean;
}

/** Un écran d'une place. */
export interface Ecran {
  /** Son nom sur la page : celui de sa brique, de l'état (etabli.quelDe), des essais (data-ecran). Unique dans la page. */
  readonly id: string;
  /**
   * Ce qu'on lit au-dessus. Un seul : son nom (« SPACE »). Plusieurs : lequel on règle (« OSC 1 », « OSC 2 », « OSC 3 »),
   * et l'état garde lequel (etabli.quelDe(id)). Des noms qui commencent par le même mot s'écrivent en série sur un
   * téléphone (« OSC 1 2 3 »).
   */
  readonly noms: readonly string[];
  readonly actes?: readonly Acte[];
  /** Sur un téléphone, il vient avec son voisin sans que la ligne des noms le nomme (les quatre demandes d'ASK TAKO). */
  readonly sansNom?: boolean;
}

/**
 * Une place de la page. Un écran : il y est seul. Plusieurs : ils se la partagent, leurs noms au-dessus, celui qu'on
 * voit en blanc ; on en touche un autre pour l'amener (etabli.voletDe), et rien d'autre ne bouge sur la page.
 */
export interface Place {
  readonly ecrans: readonly Ecran[];
  /** Elle prend toute la largeur (la grille de COMPOSE), la place d'après en colonne à sa droite. */
  readonly large?: boolean;
}

/** Ce que le socle dit à l'écran qu'il pose : sa largeur en points de la page (il est deux fois moins haut), et où il est. */
export interface Pose {
  readonly largeur: number;
  readonly hauteur: number;
  readonly ou: 'etabli' | 'etagere' | 'petite';
  /** Lequel de sa série il montre : etabli.quelDe(id). */
  readonly quel: number;
}

/** La clé d'une place : celle de sa page, un point, son rang. C'est sous elle que l'état garde son volet. */
export const cleDeLaPlace = (page: string, rang: number): string => `${page}.${rang}`;

/** Ce que porte la bande du bas : un clavier, ou huit ronds (les fûts d'un kit, les scènes, les pistes qu'on coupe). */
export type EnBas = 'touches' | 'futs' | 'scenes' | 'pistes';
export const enBas = (section: Section, kit: boolean): EnBas =>
  section === 'mix' ? 'pistes' : section === 'live' || section === 'song' ? 'scenes' : kit ? 'futs' : 'touches';

/** Une place n'en montre qu'un : celui de son volet. */
export const ecranVu = (place: Place, volet: number): Ecran | undefined =>
  place.ecrans[Math.min(Math.max(volet, 0), place.ecrans.length - 1)];

/** Les mêmes noms, en série : le mot qu'ils partagent, puis ce qui les distingue. null : ce n'est pas une série. */
export function serieDe(noms: readonly string[]): { readonly mot: string; readonly suites: readonly string[] } | null {
  if (noms.length < 2) return null;
  const m = noms.map((n) => /^(\S+) (.+)$/.exec(n));
  const mot = m[0]?.[1];
  if (mot === undefined || !m.every((x) => x !== null && x[1] === mot)) return null;
  return { mot, suites: m.map((x) => x?.[2] ?? '') };
}
