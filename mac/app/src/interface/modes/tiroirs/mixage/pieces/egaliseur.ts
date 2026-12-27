// La courbe des Égaliseurs d'une tranche, d'après leurs réglages : les lois du tableau de
// moteur/src/effets/couleur/LISEZMOI.md (s = i f / fréquence, A = 10^(gain / 40)), telles quelles. Une
// courbe calculée, pas une mesure du son. essais/unitaires/mixage-courbe.test.ts.
import { reglage, type IdReglage } from '../../../../../gen/registre';
import { valeurParmi, type Effet, type Reglages } from '../../../../../modele';

type C = readonly [number, number];
const fois = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const par = (a: C, b: C): C => {
  const m = b[0] ** 2 + b[1] ** 2;
  return [(a[0] * b[0] + a[1] * b[1]) / m, (a[1] * b[0] - a[0] * b[1]) / m];
};
const plus = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const reel = (x: number): C => [x, 0];
const UN = reel(1);

/** Les rangs du choix « Type » d'une bande. */
export const SORTE = { plateauBas: 0, cloche: 1, plateauHaut: 2, coupeBas: 3, coupeHaut: 4 } as const;

/** La réponse d'une bande à la fréquence f. */
export function bande(sorte: number, hz: number, gain: number, largeur: number, f: number): C {
  const s: C = [0, f / hz];
  const s2 = fois(s, s);
  const A = 10 ** (gain / 40);
  if (sorte === SORTE.cloche) {
    const Q = 1 / (2 * Math.sinh((Math.LN2 / 2) * largeur));
    const x = fois(s, reel(A / Q));
    const y = fois(s, reel(1 / (A * Q)));
    return par(plus(plus(s2, x), UN), plus(plus(s2, y), UN));
  }
  const Q = 1 / Math.sqrt(2 * largeur);
  if (sorte === SORTE.coupeBas || sorte === SORTE.coupeHaut) {
    const d = plus(plus(s2, fois(s, reel(1 / Q))), UN);
    return par(sorte === SORTE.coupeBas ? s2 : UN, d);
  }
  const r = fois(s, reel(Math.sqrt(A) / Q));
  const haut = plus(plus(fois(s2, reel(A)), r), UN);
  const bas = plus(plus(s2, r), reel(A));
  return sorte === SORTE.plateauBas ? fois(reel(A), par(bas, haut)) : fois(reel(A), par(haut, bas));
}

/** La réponse d'un Égaliseur entier : ses quatre bandes, son coupe-bas, sa sortie et son mélange. */
export function reponse(reglages: Reglages, f: number): C {
  const v = (id: string): number => valeurParmi(reglages, reglage(`egaliseur.${id}` as IdReglage));
  let h: C = UN;
  for (const n of [1, 2, 3, 4]) {
    const gain = v(`bande${n}_gain`);
    const sorte = Math.round(v(`bande${n}_type`));
    // Une cloche ou un plateau à 0 dB ne fait rien ; une coupe agit quel que soit son gain.
    if (gain === 0 && sorte !== SORTE.coupeBas && sorte !== SORTE.coupeHaut) continue;
    h = fois(h, bande(sorte, v(`bande${n}_frequence`), gain, v(`bande${n}_largeur`), f));
  }
  const coupeBas = v('coupe_bas');
  if (coupeBas > 20) h = fois(h, bande(SORTE.coupeBas, coupeBas, 0, 1, f));
  const melange = v('melange') / 100;
  const sortie = 10 ** (v('sortie') / 20);
  return plus(reel(1 - melange), fois(h, reel(melange * sortie)));
}

/** La fréquence du point i d'une courbe de n points : de 40 Hz à 16 kHz, à intervalles égaux en octaves. */
export const frequenceDuPoint = (i: number, n: number): number => 40 * 400 ** (i / (n - 1));

/**
 * La courbe, en dB, des Égaliseurs allumés d'une chaîne ; rien si elle n'en a pas ou s'ils ne changent rien
 * (une ligne plate n'apprend rien et cacherait le spectre).
 */
export function courbeEgaliseur(
  effets: readonly (Effet | null)[],
  allume: (rang: number) => boolean,
  n = 61,
): number[] | undefined {
  const actifs = effets.flatMap((e, rang) => (e?.sorte === 'egaliseur' && allume(rang) ? [e.reglages] : []));
  if (actifs.length === 0) return undefined;
  const points = Array.from({ length: n }, (_, i) => {
    const f = frequenceDuPoint(i, n);
    return actifs.reduce((s, r) => {
      const [x, y] = reponse(r, f);
      return s + 20 * Math.log10(Math.max(Math.hypot(x, y), 1e-6));
    }, 0);
  });
  return points.some((db) => Math.abs(db) > 0.05) ? points : undefined;
}
