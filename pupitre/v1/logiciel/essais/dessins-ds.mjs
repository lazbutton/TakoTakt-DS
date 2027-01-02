// Les pages de la DS telles que les dessins d'origine (../../../ecrans-trait ; le bateau : ../../../../pieuvre/maquette/dessins-ds) les
// feraient, sur la toile rentrée de la maquette : la carte les retrace en C (src/coeur/dessins.c), ./ds compare point par point.
//   node dessins-ds.mjs <sortie> [combien par page]
// Par image : la page, la molette (255 : aucune), les 23 valeurs (l'ordre de son.h), celles dont on est sûr puis celles que la DS comprend
// (quatre octets chacun), le bras (5 : pas su), ce que mène le LFO ; puis 8192 gris.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
const ICI = import.meta.dirname, V1 = `${ICI}/../..`, DS = `${ICI}/../../../../pieuvre/maquette/dessins-ds`, lire = (f) => readFileSync(f, 'utf8');
if (!existsSync(`${V1}/sortie/ecrans.js`)) execFileSync('node', [`${V1}/construire.mjs`]);
const MARGE = +/#define MARGE (\d+)/.exec(lire(`${ICI}/../pupitre/src/coeur/ecran.h`))[1];
const { M, ToileRentree } = vm.runInNewContext(`${lire(`${V1}/sortie/ecrans.js`)}\n${lire(`${V1}/page/marge.js`)}\n({ M, ToileRentree })`, { performance });
const { petitAuCentre, petitADroite, petit, finAuCentre, fin, finADroite, largeurFin, largeurPetit } = M.lettres, { cadre, mel } = M.toile, secondes = M.musique.secondes;
// Le bateau ne connaît que neuf vitesses, rangées dans deux tables : les mêmes, lues aussi entre deux rangs.
const LONGUES = [120, 106, 94, 82, 70, 58, 48, 40, 34, 34]; globalThis.longueur = (r) => mel(LONGUES[Math.floor(r)], LONGUES[Math.floor(r) + 1], r - Math.floor(r)); globalThis.duPas = (r) => 128 / 2 ** r;
let B = lire(`${DS}/bateau.js`); const remplacer = (a, b) => { if (!B.includes(a)) throw new Error(`bateau.js : ${a}`); B = B.replace(a, b); };
remplacer('[120, 106, 94, 82, 70, 58, 48, 40, 34][r], phase = pas(t) / PAS[r]', 'longueur(r), phase = pas(t) / duPas(r)'); B = B.replace(/from '\.\.\//g, `from '${pathToFileURL(`${DS}/../`)}`);
M.bateau = await import(`data:text/javascript,${encodeURIComponent(B)}`);

// l'ordre de son.h : coupure, résonance, vibrato, volume, pano, attaque, déclin, relâche, écho, mordant, bruit, maintien, stéréo, LFO : forme, vitesse, temps, filtre, volume, timbre ; ce que mène le timbre ; écho : temps, retour, niveau
const NOMS = ['CUTOFF', 'RESO', 'VIBRATO', 'VOLUME', 'PAN', 'ATTACK', 'DECAY', 'RELEASE', 'ECHO', 'DRIVE', 'NOISE', 'SUSTAIN', 'STEREO', 'SHAPE', 'RATE', 'RATE', 'DEPTH', 'DEPTH', 'DEPTH', '', 'TIME', 'RETURN', 'LEVEL'];
const HAUT = [127, 127, 127, 127, 127, 127, 127, 127, 127, 127, 127, 127, 127, 7, 127, 13, 127, 127, 127, 2, 16, 127, 127], BAS = NOMS.map((_, k) => (k === 20 ? 1 : 0)), VERS = [2, 16, 17, 18], BRAS = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'];
const FORMES = ['TRI', 'SQUARE', 'SAW', 'RANDOM', 'SINE', 'RAMP', 'DRIFT', 'PUMP'], RANG_FORME = [1, 2, 4, 5, 0, 3, 7, 8], TEMPOS = ['FREE', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4.', '1/4', '1/8.', '1/4 T', '1/8', '1/8 T', '1/16', '1/16 T', '1/32'], TOURS = [0, 3, 6, 12, 24, 32, 48, 64, 72, 96, 144, 192, 288, 384];
const duree = (p) => 10000 ** (p / 127), vitesse = (p) => 0.05 * 400 ** (p / 127), cent = (p) => (p * 100) / 127, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const dixiemes = (d) => (d >= 100 ? String(Math.floor((d + 5) / 10)) : `${Math.floor(d / 10)}.${d % 10}`);
/** Comme la DS les écrit : le nombre, et son unité : K pour des milliers, S pour des secondes, /16. */
function dit(k, p) {
  if (k === 0) { const hz = Math.floor(440 * 2 ** ((20 + (p * 112) / 127 - 69) / 12) + 0.5); return hz < 1000 ? [String(hz), ''] : [dixiemes(Math.floor(hz / 100)), 'K']; }
  if (k >= 5 && k <= 7) { const d = Math.floor(duree(p) * 10 + 0.5); return d >= 10000 ? [dixiemes(Math.floor(d / 1000)), 'S'] : [dixiemes(d), '']; }
  if (k === 4) return [p === 64 ? 'C' : p < 64 ? `L${64 - p}` : `R${p - 64}`, '']; if (k === 13) return [FORMES[p], '']; if (k === 15) return [TEMPOS[p], '']; if (k === 20) return [String(p), '/16'];
  if (k === 14) { const c = Math.floor(vitesse(p) * 100 + 0.5); return [c < 100 ? `0.${String(c).padStart(2, '0')}` : dixiemes(Math.floor(c / 10)), '']; } return [String(p), ''];
}
const quatre = (y) => [0, 1, 2, 3].map((i) => [16 + 32 * i, y, 0]), RIEN = -1, TO = -2;
const PAGES = [
  { f: 'iris', k: () => [0, 1, 9, 10], v: [cent, cent, cent, cent], repos: [0, 0, 0, 0], e: { nom: '', piste: '' }, t: 0, ou: [[16, 24, 0], [43, 44, -7], [85, 44, 7], [112, 24, 0]], n: 7 },
  { f: 'diapason', k: () => [2, 6, 12, 8], v: [cent, cent, cent, cent], repos: [0, 0, 55, 0], e: { nom: '', piste: 'BASS' }, t: secondes(8.45), ou: quatre(18), n: 33 },
  { f: 'montagnes', k: () => [5, 6, 11, 7], v: [duree, duree, cent, duree], repos: [0, 0, 55, 0], e: {}, t: secondes(4.4), ou: [16, 48, 79, 112].map((x) => [x, 0, 0]), n: 7 },
  { f: 'bateau', k: (v, vers) => [13, v[15] ? 15 : 14, VERS[vers], TO], v: [(p) => RANG_FORME[p], null, cent, () => 0], repos: [0, 5, 0, 0], e: { lfo: 1 }, t: secondes(1.1), ou: quatre(50), n: 8 },
  { f: 'phare', k: () => [4, 12, 8, 3], v: [(p) => ((p - 64) * 100) / 64, (p) => (p * 200) / 127, cent, cent], repos: [0, 100, 0, 0], e: { piste: '', force: 0.67 }, t: secondes(16.7), ou: quatre(59), n: 0 },
  { f: 'ricochets', k: () => [20, 21, RIEN, 22], v: [(p) => p * 125, cent, () => 0, cent], repos: [750, 0, 0, 0], e: { mot: 'x' }, t: secondes(8.2), ou: quatre(44), n: 7 },
];
function image(p, v, actif, su, connus, bras, vers) {
  const P = PAGES[p], nom = BRAS[bras] ?? '', T = new ToileRentree(), libre = actif < 0; T.marge = MARGE; T.effacer(); T.sansTexte = true;
  const k = P.k(v, vers).map((x, i) => { const sait = x === TO || (p === 3 && i === 2) ? 16 : p === 3 && i === 1 ? 14 : x; return x === RIEN || !((connus >>> sait) & 1) || (bras === 4 && sait < 20) ? RIEN : x; });
  const rang = (x) => (x === 15 ? borne(Math.log2((128 * TOURS[v[15]]) / 192), 0, 8) : borne(Math.log2(16 * vitesse(v[14])), 0, 8));
  M[P.f].dessiner(T, { ...P.e, v: k.map((x, i) => (x === RIEN ? P.repos[i] : x === TO ? 0 : p === 3 && i === 1 ? rang(x) : P.v[i](v[x]))), actif }, P.t); T.sansTexte = false;
  // ce que la carte ne trace pas : l'aplomb d'une molette sans réglage (l'iris), le cartouche de la piste
  const ote = (x0, y0, x1, y1) => T.faire(() => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) T.vrais[y * 128 + x] = 0; }); if (p === 0) { ote(110, 0, 127, 16); if (k[3] === RIEN) ote(104, 44, 127, 63); if (k[0] === RIEN) ote(0, 44, 30, 63); } if (p === 1) ote(92, 0, 127, 16);
  k.forEach((x_, i) => {
    if (x_ === RIEN) return; const [x, y, dx] = P.ou[i], mot = libre ? 7 : actif === i ? 15 : 3, e = x_ === TO || (su >>> x_) & 1, n = libre ? (e ? 15 : 6) : actif === i ? (e ? 15 : 9) : e ? 6 : 4;
    if (x_ === TO) { petitADroite(T, 126, 1, 'LFO 1 TO', mot); finADroite(T, 126, 8, vers < 3 ? ['PITCH', 'FILTER', 'VOLUME'][vers] : ['WIDTH', 'FM', 'PAN'][v[19]], 3, n); return; }
    const [s, u] = dit(x_, v[x_]); petitAuCentre(T, x + dx, y, p === 3 && i === 2 ? 'DEPTH' : NOMS[x_], mot);
    if (p === 3) petitAuCentre(T, x, 58, s, n); else if (p === 4) { if (actif === i) finADroite(T, 126, 1, s, 3, n); } else if (!u) finAuCentre(T, x, y + P.n, s, 3, n); else { const w = largeurFin(s, 3), g = Math.round(x - (w + 2 + largeurPetit(u) - 1) / 2); fin(T, g, y + P.n, s, 3, n); petit(T, g + w + 2, y + P.n + 8, u, mot); }
  });
  // en haut : la DS et le bras dans son cadre ; sur le phare, le bras aussi grand qu'il tient (ecrireNom, phare.js)
  if (p < 2) { fin(T, 1, 1, 'DS', 3, libre ? 15 : 8, 2); if (nom) { const l = largeurPetit(nom) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, nom, 7); } }
  if (p === 4) fin(T, 1, 1, nom || 'DS', largeurFin(nom || 'DS', 3, 2) <= 44 ? 3 : 2, libre ? 15 : 6, 2);
  if (p === 5) finADroite(T, 126, 1, 'ECHO', 3, libre ? 15 : 6);
  return T.gris();
}
let graine = 7; const h = (n) => { graine = Math.imul(graine ^ (graine >>> 15), 2246822519) + 1013904223; return ((graine ^ (graine >>> 13)) >>> 0) % n; };
const combien = +(process.argv[3] ?? 90), S = [], TOUT = 2 ** 23 - 1, DEPART = [76, 10, 20, 96, 64, 0, 74, 62, 45, 40, 30, 80, 60, 4, 60, 6, 30, 0, 0, 0, 6, 60, 80], quatreOctets = (x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255];
for (let p = 0; p < 6; p++) for (let j = 0; j < combien; j++) {
  // au départ, tout au plus bas, tout au plus haut, puis au hasard ; une DS sur six est d'avant : elle ne comprend que les neuf premiers
  const v = j === 0 ? DEPART : j === 1 ? BAS : j === 2 ? HAUT : HAUT.map((m, k) => BAS[k] + h(m - BAS[k] + 1)), bras = j < 3 ? j : h(6), connus = j < 3 || p === 3 || p === 5 || h(6) ? TOUT : 511, vers = j < 3 ? j : h(4), su = j < 3 ? TOUT : h(TOUT + 1);
  const actif = j < 3 || (bras === 4 && p !== 5) ? -1 : h(5) - 1; S.push(Buffer.from([p, actif & 255, ...v, ...quatreOctets(su), ...quatreOctets(connus), bras, vers]), Buffer.from(image(p, v, actif, su, connus, bras, vers)));
}
writeFileSync(process.argv[2], Buffer.concat(S)); console.log(`${6 * combien} images de référence`);
