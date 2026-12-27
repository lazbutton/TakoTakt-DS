// Les écrans du bas seuls, en grille : node bas.mjs <sortie.png> <agrandissement> <colonnes> <page…>
import { Image, imageDe } from './png.mjs';
import { preparer } from './pages.js';
import { ecransDe } from './planche.mjs';
const [, , f, k, c, ...N] = process.argv, K=+k, C=+c, m=8; await preparer();
const I = new Image(C*(256*K+m)+m, Math.ceil(N.length/C)*(192*K+m)+m, [70,70,76]);
N.forEach((n,i)=>I.poser(imageDe(ecransDe(n).bas), m+(i%C)*(256*K+m), m+Math.floor(i/C)*(192*K+m), K)); I.ecrire(f);
