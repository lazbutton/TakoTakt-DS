// CHORDS, un degré qu'on vient de poser : un poteau indicateur, à un carrefour. L'accord où l'on est, en grand ; sur le
// poteau, une flèche par accord qui viendrait bien après lui. Blanche : celui qui est déjà écrit à la place suivante, et sa
// pointe bat avec la mesure. Porté de outils/maquettes_bras/emprunts/dessins-neufs/poteau.js, sans rien y changer.
import type { Fine } from '../../pupitre/ecrans/toile-hd.js';
import type { Ecran, Fiche } from '../../pupitre/ecrans/tous.js';
import { pas, secondes } from '../../pupitre/lecture';
import { fin, largeurFin, largeurPetit, petit } from '../../etabli/lettres';

const FICHE: Fiche = {
  titre: 'CHORDS · NEXT',
  figure: 'un poteau indicateur',
  molettes: [{ nom: 'NEXT', de: 1, a: 4 }, {}, {}, {}],
  repos: { v: [1, 0, 0, 0], accord: '', degre: '', suites: [], vient: -1, t: secondes(2) },
};
const MAT = 76;
const HAUTS = [16, 29, 42, 55] as const;
const LONGS = [47, 44, 39, 32] as const;
const GRIS = [11, 9, 8, 7] as const;

interface Etat {
  readonly accord: string;
  /** Son degré dans la tonalité (I, II, V…) ; vide s'il n'en est pas. */
  readonly degre: string;
  /** Jusqu'à quatre accords, le plus attendu d'abord : [nom, degré]. */
  readonly suites: readonly (readonly [nom: string, degre: string])[];
  /** Celui des quatre qui est déjà écrit à la place suivante ; −1 : aucun. */
  readonly vient: number;
}
function dessiner(T: Fine, { accord, degre, suites, vient }: Etat, t: number): void {
  const S = suites.slice(0, HAUTS.length);
  const battue = 0.5 + 0.5 * Math.cos((pas(t) % 4) * Math.PI * 0.5);
  T.trait([[MAT, S.length > 0 ? HAUTS[0] - 9 : 30], [MAT, 63]], 9); // prettier-ignore
  T.trait([[MAT - 9, 63], [MAT + 9, 63]], 5); // prettier-ignore
  for (const [k, [nom, deg]] of S.entries()) {
    const c = k % 2 === 0 ? 1 : -1;
    const [y, long, gris] = [HAUTS[k] ?? 0, LONGS[k] ?? 0, GRIS[k] ?? 7];
    const bout = MAT + c * long;
    const la = k === vient;
    const n = la ? 15 : gris;
    const w = largeurFin(nom, 2);
    const e = { e: la ? 1.25 : 1 };
    T.trait([[MAT, y], [bout, y]], n, e); // prettier-ignore
    T.trait([[bout - c * 3, y - 3], [bout, y], [bout - c * 3, y + 3]], n * (la ? 0.7 + 0.3 * battue : 1), e); // prettier-ignore
    const x = c > 0 ? MAT + 5 : MAT - 4 - w;
    fin(T, x, y - 11, nom, 2, n);
    if (deg !== '') petit(T, c > 0 ? x + w + 3 : x - largeurPetit(deg) - 2, y - 10, deg, la ? 9 : 5);
  }
  fin(T, 1, 1, accord, 4, 15);
  if (degre !== '') petit(T, 2, 22, `DEGREE ${degre}`, 6);
}
export const POTEAU: Ecran = {
  FICHE,
  dessiner: (toile, etat, t) => dessiner(toile, etat as unknown as Etat, t),
};
/** La flèche sous ce point de la dalle ; null : aucune. */
export function flecheSous(x: number, y: number, combien: number): number | null {
  const pres = HAUTS.slice(0, combien).flatMap((h, k) => {
    const cote = k % 2 === 0 ? x >= MAT - 4 : x <= MAT + 4 && x > 24;
    return cote && y > h - 13 && y < h + 7 ? [{ k, d: Math.abs(y - (h - 4)) }] : [];
  });
  return pres.sort((a, b) => a.d - b.d)[0]?.k ?? null;
}
