// Les pages de la DS telles que les dessins d'origine (../../../ecrans-trait) les feraient, sur la toile rentrée de la maquette : la carte les
// retrace en C (src/coeur/dessins.c), ./ds compare point par point. node dessins-ds.mjs <sortie> [combien par page]
// Par image : la page, la molette (255 : aucune), les neuf valeurs, celles dont on est sûr (deux octets), le bras (5 : pas su), puis 8192 gris.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
const ICI = import.meta.dirname, V1 = `${ICI}/../..`, lire = (f) => readFileSync(f, 'utf8');
if (!existsSync(`${V1}/sortie/ecrans.js`)) execFileSync('node', [`${V1}/construire.mjs`]);
const MARGE = +/#define MARGE (\d+)/.exec(lire(`${ICI}/../pupitre/src/coeur/ecran.h`))[1];
const { M, ToileRentree } = vm.runInNewContext(`${lire(`${V1}/sortie/ecrans.js`)}\n${lire(`${V1}/page/marge.js`)}\n({ M, ToileRentree })`, { performance });
const { petitAuCentre, petit, finAuCentre, fin, finADroite, largeurFin, largeurPetit } = M.lettres, { cadre } = M.toile, secondes = M.musique.secondes;

// l'ordre de son.h : coupure, résonance, vibrato, volume, pano, attaque, déclin, relâche, écho
const BRAS = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'], NOMS = ['CUTOFF', 'RESO', 'VIBRATO', 'VOLUME', 'PAN', 'ATTACK', 'DECAY', 'RELEASE', 'ECHO'];
const duree = (p) => 10000 ** (p / 127), cent = (p) => (p * 100) / 127;
const dixiemes = (d) => (d >= 100 ? String(Math.floor((d + 5) / 10)) : `${Math.floor(d / 10)}.${d % 10}`);
/** Comme la DS les écrit : le nombre, et son unité : K pour des milliers, S pour des secondes. */
function dit(k, p) {
  if (k === 0) { const hz = Math.floor(440 * 2 ** ((20 + (p * 112) / 127 - 69) / 12) + 0.5); return hz < 1000 ? [String(hz), ''] : [dixiemes(Math.floor(hz / 100)), 'K']; }
  if (k === 5 || k === 6 || k === 7) { const d = Math.floor(duree(p) * 10 + 0.5); return d >= 10000 ? [dixiemes(Math.floor(d / 1000)), 'S'] : [dixiemes(d), '']; }
  if (k === 4) return [p === 64 ? 'C' : p < 64 ? `L${64 - p}` : `R${p - 64}`, '']; return [String(p), ''];
}
const PAGES = [
  { f: 'iris', k: [0, 1, -1, -1], etat: (v) => ({ v: [cent(v[0]), cent(v[1]), 0, 0], nom: '', piste: '' }), t: 0, ou: [[16, 24, 0], [43, 44, -7]], n: 7 },
  { f: 'diapason', k: [2, 6, -1, 8], etat: (v) => ({ v: [cent(v[2]), cent(v[6]), 55, cent(v[8])], nom: '', piste: 'BASS' }), t: secondes(8.45), ou: [0, 1, 2, 3].map((i) => [16 + 32 * i, 18, 0]), n: 33 },
  { f: 'montagnes', k: [5, 6, -1, 7], etat: (v) => ({ v: [duree(v[5]), duree(v[6]), 55, duree(v[7])] }), t: secondes(4.4), ou: [16, 48, 79, 112].map((x) => [x, 0, 0]), n: 7 },
  { f: 'phare', k: [4, -1, 8, 3], etat: (v) => ({ v: [((v[4] - 64) * 100) / 64, 100, cent(v[8]), cent(v[3])], piste: '', force: 0.67 }), t: secondes(16.7), ou: [0, 1, 2, 3].map((i) => [16 + 32 * i, 59, 0]), n: 0 },
];
function image(p, v, actif, su, bras) {
  const P = PAGES[p], nom = BRAS[bras] ?? '', kit = bras === 4, T = new ToileRentree(), libre = actif < 0; T.marge = MARGE; T.effacer(); T.sansTexte = true;
  M[P.f].dessiner(T, { ...P.etat(v), ...(kit ? { v: [[0, 0, 0, 0], [0, 0, 55, 0], [0, 0, 55, 0], [0, 100, 0, 0]][p] } : {}), actif }, P.t); T.sansTexte = false;
  // ce que la carte ne trace pas : l'aplomb d'une molette sans réglage (l'iris), le cartouche de la piste
  const ote = (x0, y0, x1, y1) => T.faire(() => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) T.vrais[y * 128 + x] = 0; }); if (p === 0) { ote(104, 44, 127, 63); ote(110, 0, 127, 16); if (kit) ote(0, 44, 30, 63); } if (p === 1) ote(92, 0, 127, 16);
  P.k.forEach((k, i) => {
    if (k < 0 || kit) return; const [x, y, dx] = P.ou[i], [s, u] = dit(k, v[k]), e = (su >> k) & 1, mot = libre ? 7 : actif === i ? 15 : 3, n = libre ? (e ? 15 : 6) : actif === i ? (e ? 15 : 9) : e ? 6 : 4;
    petitAuCentre(T, x + dx, y, NOMS[k], mot);
    if (p === 3) { if (actif === i) finADroite(T, 126, 1, s, 3, n); } else if (!u) finAuCentre(T, x, y + P.n, s, 3, n); else { const l = largeurFin(s, 3) + 6, g = Math.round(x - (l - 1) / 2); fin(T, g, y + P.n, s, 3, n); petit(T, g + l - 4, y + P.n + 8, u, mot); }
  });
  // en haut : la DS et le bras dans son cadre ; sur le phare, le bras aussi grand qu'il tient (ecrireNom, phare.js)
  if (p < 2) { fin(T, 1, 1, 'DS', 3, libre ? 15 : 8, 2); if (nom) { const l = largeurPetit(nom) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, nom, 7); } }
  if (p === 3) fin(T, 1, 1, nom || 'DS', largeurFin(nom || 'DS', 3, 2) <= 44 ? 3 : 2, libre ? 15 : 6, 2);
  return T.gris();
}
let graine = 7; const h = (n) => { graine = Math.imul(graine ^ (graine >>> 15), 2246822519) + 1013904223; return ((graine ^ (graine >>> 13)) >>> 0) % n; };
const combien = +(process.argv[3] ?? 90), S = []; const DEPART = [76, 10, 0, 96, 64, 0, 74, 62, 45];
for (let p = 0; p < 4; p++) for (let j = 0; j < combien; j++) {
  const v = j === 0 ? DEPART : j === 1 ? Array(9).fill(0) : j === 2 ? Array(9).fill(127) : DEPART.map(() => h(128)), sert = [-1, ...PAGES[p].k.flatMap((k, i) => (k < 0 ? [] : [i]))], bras = j < 3 ? j : h(6), actif = j < 3 || bras === 4 ? -1 : sert[h(sert.length)], su = j < 3 ? 511 : h(512);
  S.push(Buffer.from([p, actif & 255, ...v, su >> 8, su & 255, bras]), Buffer.from(image(p, v, actif, su, bras)));
}
writeFileSync(process.argv[2], Buffer.concat(S)); console.log(`${4 * combien} images de référence`);
