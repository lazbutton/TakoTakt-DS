// Regarder des pages de près : node voir.mjs <sortie.png> <agrandissement> <page> [page…] ; les deux écrans côte à côte, une page par rangée.
import { Image, imageDe } from './png.mjs';
import { preparer } from './pages.js';
import { ecransDe } from './planche.mjs';
const [, , sortie, k = '3', ...noms] = process.argv, K = +k; await preparer();
const I = new Image(256 * K * 2 + 8, noms.length * (192 * K + 8), [60, 60, 66]);
noms.forEach((nom, i) => { const { haut, bas } = ecransDe(nom); I.poser(imageDe(haut), 0, i * (192 * K + 8), K); I.poser(imageDe(bas), 256 * K + 8, i * (192 * K + 8), K); });
I.ecrire(sortie);
