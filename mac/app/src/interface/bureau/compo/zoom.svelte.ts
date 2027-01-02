// Ce qu'on voit de la phrase : de quel pas, sur combien, et combien de lignes. À l'écran, jamais au morceau : chaque bras a le
// sien tant qu'on reste dans ce morceau, et une phrase qui change de longueur se revoit entière.
//
//   ⌘ molette   de côté, autour de la souris ; ⌥ molette   en hauteur ; la molette de côté   glisse, une fois grossi
//
// La petite carte de la phrase (reperes/carte.ts) ne se montre qu'une fois grossi.
import { atelier } from '../../etat/atelier.svelte';

/** En pas, avec leurs fractions : le premier qu'on voit, et combien. */
export interface Fenetre {
  readonly de: number;
  readonly large: number;
}
/** Jamais moins de huit pas ; un cran de molette ; une ligne, jamais plus basse que cela, ni moins de cinq, ni plus de trente-six. */
const [PAS_MINI, CRAN, LIGNE_MINI, LIGNES_MINI, LIGNES_MAXI] = [8, 1.12, 6.5, 5, 36] as const;

const borner = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);
export const entiere = (n: number): Fenetre => ({ de: 0, large: n });
/** La même, sans passer les bouts d'une phrase de « n » pas. */
export function tenir(f: Fenetre, n: number): Fenetre {
  const large = borner(f.large, Math.min(PAS_MINI, n), n);
  return { de: borner(f.de, 0, n - large), large };
}
/** « crans » vers le haut : on s'approche. « part » : où est la souris, de 0 à 1 ; le pas qui est dessous y reste. */
export function grossir(f: Fenetre, n: number, crans: number, part: number): Fenetre {
  const { large } = tenir({ de: 0, large: f.large / CRAN ** crans }, n);
  return tenir({ de: f.de + part * (f.large - large), large }, n);
}
export const glisser = (f: Fenetre, n: number, pas: number): Fenetre => tenir({ ...f, de: f.de + pas }, n);
/** Combien de lignes, d'après ce qu'on demande : elles restent lisibles. */
export const enLignes = (voulues: number, h: number): number =>
  Math.round(borner(voulues, LIGNES_MINI, borner(Math.floor(h / LIGNE_MINI), LIGNES_MINI, LIGNES_MAXI)));
/** Un cran de moins ou de plus : une ligne au moins, un dixième d'elles s'il y en a beaucoup. */
export const lignesApres = (nb: number, crans: number, h: number): number =>
  enLignes(nb - crans * Math.max(1, Math.round(nb / 10)), h);

interface Garde {
  readonly morceau: string;
  readonly n: number;
  readonly f: Fenetre | null;
  readonly lignes: number | null;
}
class Zoom {
  private gardes = $state.raw<Readonly<Record<number, Garde | undefined>>>({});
  private readonly morceau = $derived(atelier.fichier?.chemin ?? '');

  private du(tranche: number, n: number): Garde {
    const g = this.gardes[tranche];
    if (g?.morceau !== this.morceau) return { morceau: this.morceau, n, f: null, lignes: null };
    return g.n === n ? g : { ...g, n, f: null };
  }
  private garder(tranche: number, g: Garde): void {
    this.gardes = { ...this.gardes, [tranche]: g };
  }
  fenetre(tranche: number, n: number): Fenetre {
    return this.du(tranche, n).f ?? entiere(n);
  }
  montrer(tranche: number, n: number, f: Fenetre): void {
    const t = tenir(f, n);
    this.garder(tranche, { ...this.du(tranche, n), f: t.large >= n ? null : t });
  }
  /** null : autant qu'il en tient d'office. */
  lignes(tranche: number, n: number): number | null {
    return this.du(tranche, n).lignes;
  }
  mettreLesLignes(tranche: number, n: number, lignes: number | null): void {
    this.garder(tranche, { ...this.du(tranche, n), lignes });
  }
  grossi(tranche: number, n: number): boolean {
    const g = this.du(tranche, n);
    return g.f !== null || g.lignes !== null;
  }
  toutMontrer(tranche: number, n: number): void {
    this.garder(tranche, { ...this.du(tranche, n), f: null, lignes: null });
  }
}
export const zoom = new Zoom();
