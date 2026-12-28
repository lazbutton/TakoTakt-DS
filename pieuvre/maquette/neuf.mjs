// Regarder un dessin neuf en travaillant : huit états en trait fin, à 2 pixels par point comme sur la DS (agrandis), puis les mêmes
// en points, comme sur le Pupitre.   node neuf.mjs <sortie.png> <nom> [agrandissement] [--cachette]
import { Ecran } from './ecran.js';
import { Image, imageDe } from './png.mjs';
import { Toile, L, H } from './dessins/toile.js';
import { secondes, TEMPO } from './dessins/musique.js';
const [, , sortie, nom, kk = '3'] = process.argv, K = +kk, avecElle = process.argv.includes('--cachette'), D = await import(`./dessins-neufs/${nom}.js`), F = D.FICHE, M = F.molettes;
const etat = (o = {}) => ({ actif: -1, ...F.repos, ...o }), repos = F.repos.t ?? 0, boucle = secondes(F.boucle ?? 32, TEMPO);
const bout = (q) => etat({ v: M.map((s, j) => (s.nom ? q(s) : F.repos.v[j])) }), bas = (s) => s.de ?? 0, haut = (s) => s.a ?? (s.choix ? s.choix.length - 1 : 100);
const E = [[etat(), repos], [etat(F.tourne), F.tourne?.t ?? repos], [bout(bas), repos], [bout(haut), repos], ...[1, 2, 3, 4].map((q) => [etat(), repos + (boucle * q) / 4.6]), ...(F.autres ?? []).map((o) => [etat(o), o.t ?? repos])];
const col = 2, m = 8, lignes = Math.ceil(E.length / col), I = new Image(col * (256 * K + m) + m + col * (128 * 2 * K / 2 + m), lignes * (128 * K + m) + m, [40, 40, 44]);
E.forEach(([e, t], i) => {
  const x = m + (i % col) * (256 * K + m), y = m + Math.floor(i / col) * (128 * K + m), S = new Ecran(256, 128), T = S.vue(2, 0, 0);
  D.dessiner(T, e, t); if (avecElle) { T.fenetre(); D.cachette?.(T, { ...e, ...(F.calme ?? {}) }, t, 1); } T.finir(); I.poser(imageDe(S), x, y, K);
  // le même en points (le Pupitre), à côté, deux fois plus petit
  const P = new Toile(); D.dessiner(P, e, t); if (avecElle) D.cachette?.(P, { ...e, ...(F.calme ?? {}) }, t, 1); const g = P.gris(), x2 = m + col * (256 * K + m) + (i % col) * (128 * K + m), k2 = K;
  for (let j = 0; j < H; j++) for (let ii = 0; ii < L; ii++) { const c = g[j * L + ii] * 17; for (let a = 0; a < k2; a++) for (let b = 0; b < k2; b++) I.point(x2 + ii * k2 + b, y + (128 * K - 64 * k2) / 2 + j * k2 + a, [c, c, c]); }
});
I.ecrire(sortie); console.log(nom, E.length, 'états');
