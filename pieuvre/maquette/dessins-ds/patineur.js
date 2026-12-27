// Fabriqué par adapter.mjs à partir de dessins/patineur.js : ne pas modifier à la main.
// LA VOIX : un patineur. La glace est la partition, l'aigu en haut : sa trace est la hauteur qu'on vient d'entendre.
// GLIDE arrondit le chemin d'une note à l'autre ; MONO le coupe entre deux notes, LEGATO jamais, POLY trace tout l'accord.
// VELO fait pâlir la trace des notes douces. Devant lui, les deux chemins que la molette de hauteur peut lui faire prendre.
import { bezier, borne, grille, mel } from '../dessins/toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from '../dessins/lettres.js';
import { pas, secondes, TEMPO } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const MODES = ['POLY', 'MONO', 'LEGATO'];
export const FICHE = {
  titre: 'SOUND · VOICE', figure: 'un patineur et sa trace',
  molettes: [
    { nom: 'MODE', choix: MODES, app: 'voix.mode', clic: 'poly, mono' },
    { nom: 'GLIDE', de: 0, a: 5000, app: 'voix.glisse, en ms (exponentiel)', clic: 'revient à 0' },
    { nom: 'VELO', de: 0, a: 100, app: 'voix.velocite', clic: 'revient à 100' },
    { nom: 'BEND', de: 0, a: 24, app: 'voix.pitchbend, en demi-tons', clic: 'revient à 2' },
  ],
  donnees: [
    { cle: 'notes', quoi: 'les dernières notes de la piste : p le pas, n la note, l la durée, f la force', quand: 'à chaque note' },
    { cle: 't', quoi: 'la position', quand: 'message position' },
  ],
  repos: { v: [2, 240, 60, 7], notes: [{ p: 0, n: 78, l: 3, f: 0.95 }, { p: 4, n: 71, l: 2.5, f: 0.5 }, { p: 7, n: 74, l: 4, f: 0.8 }, { p: 12, n: 68, l: 3, f: 1 }], t: secondes(1.6) },
  tourne: { actif: 1, v: [2, 700, 60, 7], t: secondes(16.6) },
  boucle: 16,
};
const TETE = 86, VITE = 5.2; // où il est, et ce que fait un pas de seize en points
/** Le patineur en haute définition : la jambe d'appui, le dos, la jambe levée, le bras devant, celui de derrière, l'avant de la lame. */
const FIN = [[[0, 0], [-0.9, -3.6], [-1.9, -7], [1, -11]], [[1, -11], [2.4, -13.4], [4.4, -15.2], [6.5, -17]], [[1, -11], [-4.4, -9.6], [-8.4, -12], [-13.4, -14]], [[6.2, -16.8], [9, -14.8], [12, -15.6], [15, -14.6]], [[6.2, -16.8], [1.4, -16.6], [-2.4, -18.6], [-5, -22.4]], [[3, 0], [3.6, 0], [4, -0.4], [4, -1]]];
/** Le patineur, la lame en (0, 0). */
const CORPS = [[[0, 0], [-1, -6], [1, -11]], [[1, -11], [6, -17]], [[1, -11], [-6, -11], [-13, -14]], [[6, -17], [14, -15]], [[5, -16], [-1, -18], [-5, -22]]], LAMES = [[[-3, 0], [3, 0]], [[-15, -12], [-12, -16]]];
const temps = (ms) => (ms < 1000 ? [String(ms), ''] : [(ms / 1000).toFixed(1), 'S']);

export function dessiner(T, { v, actif, notes, dit }, t) {
  const [mode, glisse, velo, bend] = v, libre = actif < 0, p = pas(t), tour = 16, part = (i, a = 15, b = 6) => (libre || actif === i ? a : b);
  const yDe = (n) => 26 + (78 - n) * 1.2, tau = ((glisse / 1000) * TEMPO) / 15 / 3;
  // la hauteur à chaque instant : chaque note part de là où la précédente est arrivée
  const N = []; const c0 = Math.floor((p - 30) / tour) - 2; let y = yDe(notes[notes.length - 1].n), fini = null;
  for (let c = c0; c * tour <= p; c++) for (const q of notes) { const d = c * tour + q.p; if (d > p) break; if (fini !== null) y = N[N.length - 1].b + (y - N[N.length - 1].b) * (tau > 0.01 ? Math.exp(-(d - fini) / tau) : 0); N.push({ d, a: y, b: yDe(q.n), l: q.l, f: q.f }); fini = d; }
  const au = (i, q) => { const n = N[i]; return n.b + (n.a - n.b) * (tau > 0.01 ? Math.exp(-(q - n.d) / tau) : 0); };
  let ici = 0;
  N.forEach((n, i) => {
    const fin = Math.min(p, N[i + 1]?.d ?? p), tenue = mode === 2 ? fin : Math.min(fin, n.d + n.l), P = []; if (fin < p - TETE / VITE - 1) return;
    if (mode === 2 && tau <= 0.01 && i) P.push([TETE - (p - n.d) * VITE, n.a]);
    for (let q = n.d; q < tenue; q += T.hd ? 0.05 : 0.15) P.push([TETE - (p - q) * VITE, au(i, q)]); P.push([TETE - (p - tenue) * VITE, au(i, tenue)]);
    const g = mel(12, 2.5 + 12.5 * n.f ** 1.6, velo / 100) * (libre || actif <= 2 ? 1 : 0.5);
    const voile = (u, x) => g * borne(0.25 + x / 50);
    T.trait(P, voile); if (mode === 0) for (const k of [4, 8]) T.trait(P.map(([a, b]) => [a, b + k]), (u, x) => voile(u, x) * 0.75);
    ici = au(i, fin);
  });
  // les deux chemins de la molette de hauteur
  if (bend) for (const s of [-1, 1]) {
    const Y = Math.round(ici), h = Math.min(45, Math.round(Y + s * bend * 0.55)), F = bezier([TETE + 8, Y], [TETE + 17, Y], [TETE + 14, h], [TETE + 21, h], 60); let X = TETE + 6, W = Y; if (T.hd) { let l = 0; for (let i = 1; i < F.length; i++) { l += Math.hypot(F[i][0] - F[i - 1][0], F[i][1] - F[i - 1][1]); if (l >= 1.9) { l = 0; if (s < 0 || F[i][1] - Y > 1.1) T.rond(...F[i], 0.14, part(3, 9, 4)); } } T.trait([[109, h], [115, h]], part(3, 13)); continue; }
    for (const [a, b] of F) if (Math.hypot(a - X, b - W) >= 2) { T.pt(a, b, part(3, 9, 4)); X = Math.round(a); W = Math.round(b); }
    T.trait([[109, h], [115, h]], part(3, 13));
  }
  // lui
  const n = N[N.length - 1], Y = grille(ici), la = (P) => P.map(([a, b]) => [TETE + a, Y + b]), age = p - n.d, g = libre || actif <= 1 ? 15 : 8;
  if (T.hd) for (const [a, b, c, d] of FIN) T.trait(bezier(...la([a, b, c, d]), 24), g);
  else for (const q of CORPS) T.trait(la(q), g);
  for (const q of LAMES) T.trait(la(q), g); T.rond(TETE + 9, Y - 20, 2, g);
  if (age < 1) for (const [a, b, k] of [[-4, -2, 1], [-7, -1, 0.7], [-6, -4, 0.8]]) T.pt(TETE + a - age * 6, Y + b - age * 3 + age * age * 5, 14 * k * (1 - age * 0.6) * n.f);

  const [ms, unite] = dit !== undefined ? [dit, ''] : temps(glisse), l = largeurFin(ms, 3) + (unite ? 6 : 0), x = 48 - Math.floor(l / 2);
  petitAuCentre(T, 48, 1, 'GLIDE', grisMot(actif, 1)); fin(T, x, 8, ms, 3, grisNombre(actif, 1)); if (unite) petit(T, x + l - 4, 16, unite, grisMot(actif, 1));
  petit(T, 1, 48, 'MODE', grisMot(actif, 0)); fin(T, 1, 55, MODES[mode], 2, grisNombre(actif, 0));
  [[2, velo], [3, bend]].filter(([i]) => FICHE.molettes[i].nom).forEach(([i, s]) => { petitAuCentre(T, 16 + i * 32, 48, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 55, String(s), 2, grisNombre(actif, i)); });
}

/** Où il en est, pour elle : la hauteur de sa lame, comme `dessiner` la trouve. */
function hauteurIci(glisse, notes, p) {
  const tau = ((glisse / 1000) * TEMPO) / 15 / 3, k = (d) => (tau > 0.01 ? Math.exp(-d / tau) : 0), yDe = (n) => 26 + (78 - n) * 1.2; let y = yDe(notes[notes.length - 1].n), but = y, fini = null;
  for (let c = Math.floor((p - 30) / 16) - 2; c * 16 <= p; c++) for (const q of notes) { const d = c * 16 + q.p; if (d > p) break; if (fini !== null) y = but + (y - but) * k(d - fini); but = yDe(q.n); fini = d; }
  return grille(but + (y - but) * k(p - fini));
}
/** La pieuvre cachée : elle s'est accrochée à la jambe levée du patineur, et se laisse tirer sur la glace. */
export function cachette(T, { v, notes }, t, vie) {
  if (!vie) return; const Y = hauteurIci(v[1], notes, pas(t)), x = TETE - 14; // elle sort de la glace, derrière lui
  T.fenetre(0, 0, 127, vie < 1 ? Y : 63); mini(T, x, Y - 13 + (1 - vie) * 15, { pose: 'pend', r: 2.9, temps: pas(t) / 4, cache: vie === 1 }); T.fenetre();
}
