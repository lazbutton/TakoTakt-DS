// Les moments cuits : source/moments/films.c. L'outil exécute les dessins de la maquette et relève ce qu'ils demandent à la toile (des
// traits, pas des pixels), une image par pas (neuf par seconde à 140) ; la ROM les rejoue avec le crayon (moments.c).
//   node cuire.mjs             les refait, et dit ce que pèse chacun
//   node cuire.mjs --verifier  échoue si un fichier n'est plus celui que l'outil écrit
//
// Recuire un dessin changé : relancer l'outil. En cuire un de plus : une ligne dans CUITS, une dans l'enum de moments.h (le même ordre),
// ses mots dans moments.c, son état dans essais/references-moments.mjs.
//
// Ce qui dépend de la situation n'est pas cuit : les mots, les nombres, les notes d'un motif s'écrivent par-dessus, en C.
//
// Trois choses que le crayon ferait lentement sont cuites autrement, à l'œil pareilles : un long trait en tirets, chaque tiret d'un trait
// plein ; un point plus gros, un grain ; la boule d'une note de musique, deux grains côte à côte.
//
// Un film :
//   formes   des suites d'octets : [n], puis n - 1 écarts d'un point au suivant, en 1/16 de point (deux octets signés ; -128 : deux
//            nombres de seize bits suivent). Un trait plus gros a son épaisseur devant (PART).
//            Une forme ne dit pas où elle est : la même, posée ailleurs, ne se garde qu'une fois.
//   gestes   une forme, sa place, son gris, ce qu'on en fait (`geste_t`) ; le même geste, d'une image à l'autre, ne se garde qu'une fois.
//   suites   une image est une suite de gestes : le premier (dix bits) et combien de plus à sa suite (six bits).
import { Fine } from '../maquette/dessins/toile-hd.js';
import { borne, lisse, mel, L, H } from '../maquette/dessins/toile.js';
import { NOTES, secondes } from '../maquette/dessins/musique.js';
import { ecrireOuVerifier } from './ecrire.mjs';

NOTES.RIEN = [];                                          // un motif sans notes : celles de la vraie piste s'écrivent en C
const EAU = 50;
/** L'eau de carton-drop, là où ses lettres flottent : ce qu'elle monte au-dessus de son niveau. La même formule que `eau` du dessin. */
const houle = (x, p) => { const d = Math.abs(x - 64); let y = 0.8 * Math.sin(x * 0.16 + p * 0.39); for (let k = 4; k <= p; k += 4) { const a = p - k, f = k === 4 ? 8 : 2.4; if (a < 10) y -= f * lisse(a / 0.8) * Math.exp(-a * 0.24) * Math.exp(-(((d - a * 9) / 8) ** 2)); } if (p > 4) y += 9 * Math.exp(-(p - 4) * 0.8) * Math.exp(-((d / 13) ** 2)); return Math.max(0, -y); };

/** La boule d'une note (une petite ellipse, puis un gros trait dedans) : deux grains, un peu écartés. */
function boules(G) {
  for (let i = 0; i + 1 < G.length; i++) {
    const a = G[i], b = G[i + 1]; if (a.sorte !== 'trait' || b.sorte !== 'trait' || b.P.length !== 2 || Math.abs(b.e - 1.9) > 0.01) continue;
    const [[x, y], [u, v]] = b.P, m = [(x + u) / 2, (y + v) / 2], r = 1 + mel(0.56, 0.84, a.v / 15) * 0.56; G.splice(i, 2, ...[-1, 1].map((s) => ({ sorte: 'grain', P: [[m[0] + (s * (u - x)) / 4, m[1] + (s * (v - y)) / 4]], v: a.v, r: r / (0.52 * 1.12) })));
  }
}
/** Dans l'ordre de l'enum de moments.h. `dure` : en pas, ce que lui donne `pages.js` ; `boucle` : au bout de combien il se répète (sinon,
 *  il reste sur sa dernière image) ; `etat` : ce qu'il faut pour que rien n'y soit cuit de la situation ; `plus` : des nombres de chaque
 *  image, pour ce que le C écrit par-dessus ; `ote` : des gestes qui dépendaient d'un mot, ou qui se cuisent autrement ;
 *  `finesse` : la sienne, quand une longue onde coûterait trop. */
export const CUITS = [
  { nom: 'annonce-coffre', dure: 12 }, { nom: 'annonce-carillon', dure: 16, boucle: 16, repos: true }, { nom: 'annonce-balai', dure: 14, ote: boules },
  { nom: 'annonce-etire', dure: 16, etat: { piste: 'RIEN' }, plus: (p) => { // le cadre du motif (sa demi-largeur), un pas (1/64 de point), ce qui est tiré (256 pour 1)
    const tire = lisse((p - 2.5) / 3) * (1 - lisse((p - 14) / 1.8)), l = Math.round(mel(28, 59, tire) - 2 * lisse(p / 2) * (p < 2.5)) + (p > 2 && p < 6 ? Math.round(Math.sin(p * 14) * 0.6) : 0); return [l, ((2 * l - 6) / mel(16, 32, tire)) * 64, tire * 256]; } },
  { nom: 'annonce-copie', dure: 12 }, { nom: 'annonce-oups', dure: 12 }, { nom: 'annonce-oeuf', dure: 12 }, { nom: 'annonce-casque', dure: 16, boucle: 16, repos: true, etat: { piste: 'PHONES' } },
  { nom: 'annonce-loupe', dure: 32, boucle: 32, repos: true }, { nom: 'pieuvre-enregistre', dure: 16, boucle: 16, etat: { piste: 0 }, finesse: 0.14 }, { nom: 'pieuvre-attend', dure: 12, boucle: 8 },
  { nom: 'pieuvre-chut', dure: 10, finesse: 0.12 }, { nom: 'pieuvre-tape', dure: 8 }, { nom: 'bocal', dure: 8 },
  { nom: 'carton-intro', dure: 16 }, { nom: 'carton-verse', dure: 16 }, { nom: 'carton-break', dure: 16, ote: (G) => G.splice(G.findLastIndex((g) => g.sorte === 'cache'), 1) },
  { nom: 'carton-drop', dure: 16, plus: (p) => { // les deux moitiés du nom s'écartent, leur bond (1/64 de point), ce qu'elles rebondissent ; puis l'eau, tous les deux points
    const k = borne((p - 0.9) / 1.3); return [lisse(k) * 256, p < 4 ? 16 * k * (1 - k) * 64 : 0, 1.6 * Math.exp(-(p % 4) * 0.8) * 64, ...Array.from({ length: 64 }, (_, i) => houle(i * 2, p) * 64)]; } },
  { nom: 'carton-outro', dure: 16 },
];

// --- Relever ce qu'un dessin demande à la toile --------------------------------------------------------------------------------------
class Releve extends Fine {
  _effacer() { this.gestes = []; }
  _fenetre(r) { this.gestes?.push({ sorte: 'fenetre', r: r ? [r[0], r[1], r[2] - 1, r[3] - 1] : [0, 0, L - 1, H - 1] }); }
  _ligne(P, v, w, tirets) { this.gestes.push({ sorte: 'trait', P: P.map(([x, y]) => [x - 0.5, y - 0.5]), v, e: w / mel(0.56, 0.84, borne(v / 15)), tirets }); }
  _grain(x, y, r, v) { this.gestes.push({ sorte: 'grain', P: [[x - 0.5, y - 0.5]], v }); }
  _pave(x, y, l, h, r, v) { this.gestes.push({ sorte: 'carre', P: [[x + l / 2 - 0.5, y + h / 2 - 0.5]], l, h, v }); }
  _cache(P) { this.gestes.push({ sorte: 'cache', P: P.map(([x, y]) => [x - 0.5, y - 0.5]) }); }
  _voile() { throw new Error('un voile ne se cuit pas : à porter en C'); }
}
const MODULES = {}; for (const { nom } of CUITS) MODULES[nom] = await import(`../maquette/dessins/${nom}.js`);
/** Les gestes d'un dessin au pas `p`. */
export function relever(C, p) { const T = new Releve(), M = MODULES[C.nom]; T.effacer(); T.gestes = []; T.sansTexte = true; M.dessiner(T, { ...M.FICHE.repos, nom: '', ...C.etat }, secondes(p)); T.finir(); C.ote?.(T.gestes); return T.gestes; }

// --- Les réduire ---------------------------------------------------------------------------------------------------------------------
const FINESSE = 0.1, BORD = 2;                           // en points : ce qu'une ligne simplifiée peut s'écarter ; ce qu'on garde hors de la dalle
/** Le moins de points possible, sans s'écarter de plus de FINESSE (Douglas et Peucker). */
function simplifier(P, finesse = FINESSE) {
  if (P.length < 3) return P; const garde = new Set([0, P.length - 1]), S = [[0, P.length - 1]];
  while (S.length) {
    const [a, b] = S.pop(), [x, y] = P[a], dx = P[b][0] - x, dy = P[b][1] - y, d2 = dx * dx + dy * dy; let loin = finesse, k = -1;
    for (let i = a + 1; i < b; i++) { const u = d2 ? borne(((P[i][0] - x) * dx + (P[i][1] - y) * dy) / d2) : 0, d = Math.hypot(P[i][0] - x - u * dx, P[i][1] - y - u * dy); if (d > loin) { loin = d; k = i; } }
    if (k >= 0) { garde.add(k); S.push([a, k], [k, b]); }
  }
  return P.filter((_, i) => garde.has(i));
}
/** Chaque tiret d'une ligne, en traits pleins. Leurs bouts sont ronds, ceux d'un tiret droits : ils s'arrêtent un peu plus tôt. */
function tirets(P, [plein, vide, depart = 0]) {
  const R = [], T = plein + vide, n = P.map((_, i) => (i ? Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) : 0)); let long = 0; const S = n.map((d) => (long += d)); const BOUT = 0.35;
  const a = (s) => { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const u = n[i] ? (s - S[i - 1]) / n[i] : 0; return [mel(P[i - 1][0], P[i][0], u), mel(P[i - 1][1], P[i][1], u)]; };
  for (let k = Math.floor(-depart / T) - 1; depart + k * T < long; k++) { const de = Math.max(0, depart + k * T) + BOUT, au = Math.min(long, depart + k * T + plein) - BOUT; if (au - de < 0.1) continue; R.push([a(de), ...P.filter((_, i) => S[i] > de && S[i] < au), a(au)]); }
  return R;
}
const hors = (P) => P.every(([x]) => x < -BORD) || P.every(([x]) => x > L - 1 + BORD) || P.every(([, y]) => y < -BORD) || P.every(([, y]) => y > H - 1 + BORD);
/** Une ligne sans ce qui passe hors de la dalle : ses morceaux. */
function morceaux(P) {
  if (P.length === 1) return hors(P) ? [] : [P]; const R = []; let M = null;
  for (let i = 1; i < P.length; i++) if (hors([P[i - 1], P[i]])) M = null; else { if (!M) R.push((M = [P[i - 1]])); M.push(P[i]); }
  return R;
}
/** Une forme pleine, coupée au bord (Sutherland et Hodgman). */
function rogner(P) {
  for (const [k, lim, sens] of [[0, -BORD, 1], [0, L - 1 + BORD, -1], [1, -BORD, 1], [1, H - 1 + BORD, -1]]) {
    const R = [], dans = (q) => (q[k] - lim) * sens >= 0;
    P.forEach((b, i) => { const a = P.at(i - 1); if (dans(a) !== dans(b)) { const u = (lim - a[k]) / (b[k] - a[k]); R.push([mel(a[0], b[0], u), mel(a[1], b[1], u)]); } if (dans(b)) R.push(b); }); P = R; if (!P.length) break;
  }
  return P;
}

// --- Écrire --------------------------------------------------------------------------------------------------------------------------
const deux = (v) => [v & 255, (v >> 8) & 255], q16 = (P) => P.map(([x, y]) => [Math.round(x * 16), Math.round(y * 16)]).filter((q, i, R) => !i || q[0] !== R[i - 1][0] || q[1] !== R[i - 1][1]);
function filmer(C, quand) {
  const formes = [], ou = new Map(), gestes = [], rang = new Map(), suites = [], images = [0]; let points = 0;
  const forme = (O) => { const c = O.join(); if (!ou.has(c)) { ou.set(c, formes.length); formes.push(...O); } return ou.get(c); };
  const chemin = (P) => { if (P.length > 255) throw new Error(`${C.nom} : une ligne de ${P.length} points`); points = Math.max(points, P.length); const O = [P.length]; for (let i = 1; i < P.length; i++) { const u = P[i][0] - P[i - 1][0], v = P[i][1] - P[i - 1][1]; if (Math.abs(u) < 128 && Math.abs(v) < 128) O.push(u & 255, v & 255); else O.push(128, ...deux(u), ...deux(v)); } return O; };
  const poser = (sorte, O, [x, y], v, L) => { const g = `{ ${forme(O)}, ${x}, ${y}, ${v}, ${sorte} }`; if (!rang.has(g)) { rang.set(g, gestes.length); gestes.push(g); } L.push(rang.get(g)); };
  for (const p of quand) {
    const L = [];
    for (const g of relever(C, p)) {
      const v = Math.round(borne((g.v ?? 0) * 16, 0, 240));
      if (g.sorte === 'fenetre') { poser('FENETRE', g.r.map(Math.round), [0, 0], 0, L); continue; }
      if (g.sorte === 'grain' || g.sorte === 'carre') { if (hors(g.P)) continue; const [q] = q16(g.P); if (g.sorte === 'grain') poser('GRAIN', [Math.round((g.r ?? 1) * 16)], q, v, L); else poser('CARRE', [Math.round(g.l * 16), Math.round(g.h * 16)], q, v, L); continue; }
      if (g.sorte === 'cache') { const P = q16(simplifier(rogner(g.P))); if (P.length > 2) poser('CACHE', chemin(P), P[0], 0, L); continue; }
      const e = Math.round(g.e * 256);
      for (const m of (g.tirets ? tirets(g.P, g.tirets) : [g.P]).flatMap(morceaux)) {
        const P = q16(simplifier(m, C.finesse)); if (P.length === 1) { poser('GRAIN', [Math.round((g.e * mel(0.56, 0.84, g.v / 15) * 16) / 1.04)], P[0], v, L); continue; }
        if (Math.abs(e - 256) < 4) poser('TRAIT', chemin(P), P[0], v, L); else poser('GROS', [...deux(e), ...chemin(P)], P[0], v, L);
      }
    }
    for (let i = 0; i < L.length;) { let n = 1; while (i + n < L.length && L[i + n] === L[i] + n && n < 64) n++; if (L[i] > 1023) throw new Error(`${C.nom} : plus de mille gestes`); suites.push(L[i] | ((n - 1) << 10)); i += n; }
    images.push(suites.length);
  }
  const plus = C.plus ? quand.flatMap((p) => C.plus(p).map(Math.round)) : []; if (formes.length > 65535) throw new Error(`${C.nom} : trop de formes`);
  return { formes, gestes, suites, images, plus, points, parImage: plus.length / quand.length, octets: formes.length + gestes.length * 8 + (suites.length + images.length + plus.length) * 2 + 32 };
}
const rangs = (T, n) => { let s = ''; for (let i = 0; i < T.length; i += n) s += `    ${T.slice(i, i + n).join(', ')},\n`; return s; };
function ecrire(FILMS, nom, entete) {
  let c = `// Fabriqué par outils/cuire.mjs : ne pas modifier à la main.\n${entete}\n`, t = `const film_t ${nom}[] = {\n`;
  FILMS.forEach(({ C, F, de }, i) => {
    c += `\n// ${C.nom}\nstatic const uint8_t F${i}[] = {\n${rangs(F.formes, 40)}};\nstatic const geste_t G${i}[] = {\n${rangs(F.gestes, 6)}};\nstatic const uint16_t S${i}[] = {\n${rangs(F.suites, 30)}};\nstatic const uint16_t I${i}[] = { ${F.images.join(', ')} };\n`;
    if (F.plus.length) c += `static const int16_t P${i}[] = {\n${rangs(F.plus, 30)}};\n`;
    t += `    { F${i}, G${i}, S${i}, I${i}, ${F.plus.length ? `P${i}` : 0}, ${F.images.length - 1}, ${C.dure ?? 0}, ${C.boucle ?? 0}, ${F.parImage}, ${de} },\n`;
  });
  return `${c}\n${t}};\n`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  // la ROM : une image par pas ; un dessin de page garde en plus son image de repos, la dernière
  const suite = (n) => Array.from({ length: n }, (_, i) => i), pas = (M) => (M.FICHE.repos.t * 140) / 15;
  const FILMS = CUITS.map((C) => ({ C, F: filmer(C, [...suite(C.boucle ?? C.dure), ...(C.repos ? [pas(MODULES[C.nom])] : [])]), de: 0 }));
  const ici = (f) => new URL(f, import.meta.url).pathname; ecrireOuVerifier(ici('../source/moments/films.c'), ecrire(FILMS, 'FILMS', '#include "films.h"'));
  // l'essai : la seule image de repos de chacun, celle que montre maquette/reference/
  ecrireOuVerifier(ici('../essais/films_repos.c'), ecrire(CUITS.map((C) => { const p = pas(MODULES[C.nom]); return { C, F: filmer(C, [p]), de: Math.round(p * 256) }; }), 'REPOS_', '#include "../source/moments/films.h"\nextern const film_t REPOS_[];'));
  if (!process.argv.includes('--verifier')) { for (const { C, F } of FILMS) console.log(`${C.nom.padEnd(20)} ${String(F.images.length - 1).padStart(2)} images ${String(F.octets).padStart(6)} octets, ${F.gestes.length} gestes, ${F.points} points au plus`); const Q = FILMS.map(({ F }) => F); console.log(`en tout ${Q.reduce((s, F) => s + F.octets, 0)} octets ; formes ${Q.reduce((s, F) => s + F.formes.length, 0)}, gestes ${Q.reduce((s, F) => s + F.gestes.length * 8, 0)}, suites ${Q.reduce((s, F) => s + F.suites.length * 2, 0)}`); }
}
