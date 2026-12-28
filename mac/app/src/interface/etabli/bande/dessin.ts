// Ce que montre la bande : un clavier, ou jusqu'à huit ronds (dessinerBande() de la maquette, au même trait). Des
// fonctions pures ; « k » : combien de points de l'écran fait un point de dessin.
import { bref } from '../../pupitre/ecrans/lettres.js';
import type { Touche } from '../../modes/tiroirs/son/sculpter/clavier';
import { largeurPetit, petitAuCentre } from '../ecrans/outils.js';
import type { ToileLibre } from '../ecrans/toile-libre';
import { NOIRE } from './clavier';

/** Un carré plein aux coins adoucis ; (x, y), son milieu. `Fine` sait le faire, ses types ne le disent pas. */
type AvecCarre = ToileLibre & { carre(x: number, y: number, cote: number, gris: number): void };

export interface EtatDesTouches {
  readonly touches: readonly Touche[];
  /** Les demi-tons de la gamme du morceau, de 0 (do) à 11, et sa tonique : un point sur chacune. */
  readonly gamme: ReadonlySet<number>;
  readonly tonique: number;
  /** Les notes qui sonnent. */
  readonly tenues: readonly number[];
}

export function dessinerTouches(T: ToileLibre, e: EtatDesTouches, hauteur: number, k: number): void {
  const H = hauteur / k;
  const point = (x: number, y: number, note: number): void => {
    const demi = note % 12;
    if (e.gamme.has(demi)) (T as AvecCarre).carre(x - 0.5, y, 1.7, demi === e.tonique ? 15 : 7);
  };
  const blanches = e.touches.filter((t) => !t.noire);
  const l = (blanches[0]?.l ?? 0) / k;
  for (const [i, t] of blanches.entries()) {
    if (i > 0)
      T.trait(
        [
          [i * l - 0.5, 0],
          [i * l - 0.5, H],
        ],
        5,
      );
    if (e.tenues.includes(t.note))
      T.trait(
        [
          [i * l + 0.8, H - 1.6],
          [(i + 1) * l - 1.8, H - 1.6],
        ],
        15,
        { e: 2.2 },
      );
    point((i + 0.5) * l, H - 7, t.note);
  }
  const bas = H * NOIRE.haut;
  const d = (l * NOIRE.dessin) / 2;
  for (const t of e.touches) {
    if (!t.noire) continue;
    const x = (t.x + t.l / 2) / k - 0.5;
    const tour = [
      [x - d, -3],
      [x + d, -3],
      [x + d, bas],
      [x - d, bas],
      [x - d, -3],
    ] as const;
    const tenue = e.tenues.includes(t.note);
    T.cacher(tour);
    T.trait(tour, tenue ? 15 : 8);
    if (tenue)
      T.trait(
        [
          [x - d + 1.6, bas - 2],
          [x + d - 1.6, bas - 2],
        ],
        15,
        { e: 2.2 },
      );
    point(x + 0.5, bas - 5.5, t.note);
  }
  T.finir();
}

export interface Rond {
  readonly nom: string;
  /** Choisi, ou en marche : clair. */
  readonly la: boolean;
  /** Il sonne, il joue : un second rond dedans. */
  readonly plein: boolean;
  /** Il vient ensuite : en pointillé. */
  readonly suite?: boolean;
  /** Barré : la piste est coupée. */
  readonly coupe?: boolean;
}

/** L'échelle qui fait tenir les noms côte à côte : ils se coupent d'abord à neuf signes environ. */
const NOM_MAX = 44;
const nomDuRond = (r: Rond): string => bref(r.nom, NOM_MAX);
export function echelleDesRonds(l: readonly Rond[], largeur: number, k: number): number {
  const plusLarge = Math.max(0, ...l.map((r) => largeurPetit(nomDuRond(r))));
  return Math.min(k, largeur / (Math.max(l.length, 1) * (plusLarge + 3)));
}

export function dessinerRonds(T: ToileLibre, l: readonly Rond[], largeur: number, hauteur: number, k: number): void {
  const [L, H] = [largeur / k, hauteur / k];
  const u = L / Math.max(l.length, 1);
  const r = Math.max(Math.min((H - 15) / 2, u * 0.3, H * 0.29), 1);
  const y = (H - 12) / 2 + 0.5;
  for (const [i, e] of l.entries()) {
    const x = (i + 0.5) * u;
    T.rond(x, y, r, e.la ? 15 : e.suite === true ? 13 : 6, e.suite === true ? { tirets: [2, 2] } : {});
    if (e.plein) T.rond(x, y, r * 0.55, e.la ? 15 : 9);
    if (e.coupe === true)
      T.trait(
        [
          [x - r * 0.7, y + r * 0.7],
          [x + r * 0.7, y - r * 0.7],
        ],
        6,
      );
    petitAuCentre(T, x, Math.round(H - 10), nomDuRond(e), e.la ? 15 : 8);
  }
  T.finir();
}
