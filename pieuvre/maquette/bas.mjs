// Des pages en grille : node bas.mjs <sortie.png> <agrandissement> <colonnes> <page…> [--deux]
// L'écran du bas seul ; avec --deux, les deux écrans l'un sur l'autre, comme sur la console, et le nom de l'état au-dessus.
import { Ecran } from './ecran.js';
import { mot } from './outils.js';
import { Image, imageDe } from './png.mjs';
import { preparer } from './pages.js';
import { PAGES, ecransDe } from './planche.mjs';
const [, , f, k, c, ...R] = process.argv, deux = R.includes('--deux'), N = R.filter((n) => !n.startsWith('--')), K = +k, C = +c, m = 8, T = deux ? 12 * K : 0, H = deux ? 192 * 2 * K + 3 * K + T : 192 * K; await preparer();
const I = new Image(C * (256 * K + m) + m, Math.ceil(N.length / C) * (H + m) + m, deux ? [30, 30, 34] : [70, 70, 76]);
N.forEach((n, i) => {
  const E = ecransDe(n), x = m + (i % C) * (256 * K + m), y = m + Math.floor(i / C) * (H + m);
  if (!deux) { I.poser(imageDe(E.bas), x, y, K); return; }
  const L = new Ecran(256, 12); mot(L, 2, 2, PAGES[n].titre.replace(/^(COMPO|LIVE) · /, ''), { n: 9, z: 1.5 }); I.poser(imageDe(L), x, y, K); I.poser(imageDe(E.haut), x, y + T, K); I.poser(imageDe(E.bas), x, y + T + 195 * K, K);
});
I.ecrire(f);
