// Le dessin d'une variation sur son pad : une onde faite de ses huit macros, pour les distinguer d'un coup d'œil. Ce
// n'est pas son onde (le moteur ne la rend pas sans la jouer) : deux sons différents n'ont pas le même dessin.
import type { FichierSon } from '../../../modele';
import { valeurDeMacro } from './melangeurs';

const POINTS = 54;
const COTE = 58;

export function dessinVariation(son: FichierSon): string {
  const m = son.son.macros.map((x) => valeurDeMacro(x) / 100);
  const y = Array.from({ length: POINTS }, (_, k) => {
    const t = (k / (POINTS - 1)) * 1.5;
    return m.reduce(
      (s, v, i) => s + ((0.25 + v) * Math.sin(2 * Math.PI * (i + 1) * t + i * 1.9 + v * 5)) / (1 + 0.45 * i),
      0,
    );
  });
  const haut = Math.max(...y.map(Math.abs), 1e-6);
  return y
    .map((v, k) => {
      const x = 5 + ((COTE - 10) * k) / (POINTS - 1);
      return `${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${(COTE / 2 - (17 * v) / haut).toFixed(1)}`;
    })
    .join('');
}
