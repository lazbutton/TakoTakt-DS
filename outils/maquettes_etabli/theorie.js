// L'oreille de l'app : la gamme, la tension d'un accord, l'accord qui irait mieux, la fin d'une mélodie, une idée, une
// variation, une réponse, la partie d'après. Tout est calculé d'après ce qui est écrit ; rien n'est tiré d'une liste de réponses.
export const mod = (a, b) => ((a % b) + b) % b;
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
export const NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nomDeNote = (n) => NOMS[mod(n, 12)] + (Math.floor(n / 12) - 2);
const MINEUR = [0, 2, 3, 5, 7, 8, 10];
/** Une hauteur est un degré de la gamme mineure ; 0, la maison : la tonique, autour du do 3. */
export const hauteur = (d, ton) => 60 + ton + 12 * Math.floor(d / 7) + MINEUR[mod(d, 7)];
/** Un hasard qui se répète : la même graine, la même idée. */
export const hasard = (graine) => { let g = (graine * 2654435761) >>> 0; return () => { g = (Math.imul(g ^ (g >>> 15), 2246822519) + 3266489917) >>> 0; return ((g ^ (g >>> 13)) >>> 0) / 4294967296; }; };

// --- Les accords --------------------------------------------------------------------------------------------------------
/** Ceux d'un ton mineur : le degré de leur fondamentale, leurs notes ; et la vraie dominante, avec sa sensible. */
export const ACCORDS = [{ r: 0, s: 'm', i: [0, 3, 7, 10] }, { r: 5, s: '', i: [0, 4, 7, 11] }, { r: 2, s: '', i: [0, 4, 7, 14] }, { r: 3, s: 'm', i: [0, 3, 7, 10] }, { r: 4, s: 'm', i: [0, 3, 7, 10] }, { r: 6, s: '', i: [0, 4, 7, 14] }, { r: 4, s: '7', i: [0, 4, 7, 10] }];
const fond = (a, ton) => mod(ton + MINEUR[a.r], 12), triade = (a, ton) => a.i.slice(0, a.s === '7' ? 4 : 3).map((x) => mod(fond(a, ton) + x, 12));
export const nomDe = (a, ton) => NOMS[fond(a, ton)] + a.s;
/** De 0, la maison, à 1 : ce qu'un accord a perdu de la tonique, plus la sensible et la septième, qui veulent rentrer. */
export function tension(a) { if (!a.r) return 0; const chez = [0, 3, 7], c = triade(a, 0), perdu = 3 - chez.filter((x) => c.includes(x)).length; return Math.min(1, (perdu + (c.includes(11) ? 1 : 0) + (a.s === '7' ? 1 : 0)) / 4 + (a.r === 4 && a.s === 'm' ? 0.08 : a.r === 2 ? 0.05 : 0)); }
/** De combien de demi-tons les voix bougent, au plus court. */
const trajet = (a, b) => { const x = triade(a, 0).slice(0, 3), y = triade(b, 0).slice(0, 3); let r = 99; for (let s = 0; s < 3; s++) r = Math.min(r, x.reduce((q, c, i) => { const d = mod(y[(i + s) % 3] - c, 12); return q + Math.min(d, 12 - d); }, 0)); return r; };
/** Ce que vaut un accord à cette place : il bouge peu, il porte la mélodie, et il mène à celui qui suit. */
function valeur(a, avant, apres, place, notes) {
  if (a === avant || a === apres) return -1; const c = triade(a, 0), porte = notes.length ? notes.reduce((s, q) => s + (c.includes(mod(MINEUR[mod(q.d, 7)] + (a.s === '7' && mod(q.d, 7) === 6 ? 1 : 0), 12)) ? q.l : 0), 0) / notes.reduce((s, q) => s + q.l, 0) : 0.5;
  const rentre = apres.r === 0 ? { '4-7': 1, '6-': 0.72, '4-m': 0.6, '3-m': 0.55, '5-': 0.35, '2-': 0.1 }[`${a.r}-${a.s}`] ?? 0 : mod(a.r - apres.r, 7) === 4 ? 0.75 : 0.5; return 0.3 * (1 - (trajet(avant, a) + trajet(a, apres)) / 14) + 0.2 * porte + 0.4 * rentre + (place === 0 && a.r === 0 ? 0.6 : 0);
}
/** L'accord que l'app essaierait à cette place, s'il est nettement meilleur ; sinon rien. */
export function mieux(suite, k, notes) {
  const n = suite.length, avant = suite[mod(k - 1, n)], apres = suite[(k + 1) % n], v = ACCORDS.map((a) => ({ a, v: valeur(a, avant, apres, k, notes) })).sort((x, y) => y.v - x.v), la = v.find((q) => q.a === suite[k]); return v[0].a !== suite[k] && v[0].v > la.v + 0.06 ? v[0].a : null;
}
/** Les notes d'un accord, la plus haute au plus près de ce degré. */
export function plaque(a, d, ton) { const C = a.i.map((x) => mod(fond(a, ton) + x, 12)), R = []; let n = hauteur(d, ton) + 1; while (R.length < 4) { if (C.includes(mod(n, 12))) R.push(n); n--; } return R; }
/** Sur la vraie dominante, le mi devient mi dièse : la sensible. */
export const sensible = (n, a, ton) => (a.s === '7' && mod(n - ton, 12) === 10 ? n + 1 : n);
/** De combien de degrés un accord déplace la basse et l'arpège, au plus court. */
export const deplacement = (a) => mod(a.r + 3, 7) - 3;

// --- Une ligne de notes : ce qu'elle est, ce qu'elle pourrait être --------------------------------------------------------
const trier = (l) => [...l].sort((a, b) => a.p - b.p), CALMES = [0, 2, 3, 4, 6], poids = (p) => (p % 16 === 0 ? 4 : p % 8 === 0 ? 3 : p % 4 === 0 ? 2 : p % 2 === 0 ? 1 : 0);
/** Un degré de la gamme à cinq notes, qui sonne juste sur tous les accords, au plus près. */
export const calme = (d) => { for (let e = 0; e < 4; e++) for (const s of [1, -1]) if (CALMES.includes(mod(d + s * e, 7))) return d + s * e; return d; };
const maison = (d) => 7 * Math.round(d / 7);
export const FORMES = ['ARCH', 'RISE', 'FALL', 'WAVE'], COURBES = [(u) => Math.sin(Math.PI * u), (u) => u, (u) => 1 - u, (u) => 0.5 + 0.5 * Math.sin(2 * Math.PI * u)];
/** Ce que montrent les quatre molettes : lu dans la ligne, pas retenu à côté. */
export function lireLigne(notes, n) {
  const l = trier(notes); if (!l.length) return [0, 0, 0, 100]; const D = l.map((q) => q.d), m = D.reduce((a, b) => a + b, 0) / D.length; let forme = 0, r = -9;
  COURBES.forEach((c, i) => { const y = l.map((q) => c(q.p / n)), my = y.reduce((a, b) => a + b, 0) / y.length; let s = 0, u = 0, v = 0; l.forEach((q, k) => { s += (q.d - m) * (y[k] - my); u += (q.d - m) ** 2; v += (y[k] - my) ** 2; }); const c2 = s / Math.sqrt(u * v || 1); if (c2 > r + 0.02) { r = c2; forme = i; } });
  const sauts = l.slice(1).reduce((s, q, i) => s + Math.abs(q.d - l[i].d), 0) / Math.max(1, l.length - 1); return [forme, Math.round(borne(sauts / 6, 0, 1) * 100), l.length, Math.round(borne(1 - l.reduce((s, q) => s + q.l, 0) / n, 0, 1) * 100)];
}
/** Donner une forme : le rythme reste, les hauteurs suivent la courbe. */
export function former(notes, n, forme) { const l = trier(notes), D = l.map((q) => q.d), a = Math.min(...D), b = Math.max(...D, a + 4); return l.map((q) => ({ ...q, d: calme(Math.round(a + COURBES[forme](q.p / n) * (b - a))) })); }
/** Des sauts plus petits, plus grands : autour de son milieu. */
export function etirer(notes, x) { const l = trier(notes); if (l.length < 2) return l; const m = l.reduce((s, q) => s + q.d, 0) / l.length, la = lireLigne(l, 16)[1], k = la ? x / la : 1; return l.map((q) => ({ ...q, d: calme(Math.round(borne(m + (q.d - m) * k, m - 9, m + 9))) })); }
/** Plus ou moins de notes : la meilleure place libre, ou celle qui compte le moins. */
export function peupler(notes, n, combien) {
  let l = trier(notes); while (l.length > Math.max(1, combien)) { let k = 0, r = 99; l.forEach((q, i) => { const v = poids(q.p) + q.l * 0.2 + (i ? 0 : 3); if (v < r) { r = v; k = i; } }); l.splice(k, 1); }
  while (l.length < Math.min(n, combien)) { let k = -1, r = -9; for (let p = 0; p < n; p++) { if (l.some((q) => q.p === p)) continue; const v = poids(p) + Math.min(4, ...l.map((q) => Math.abs(q.p - p))); if (v > r) { r = v; k = p; } } if (k < 0) break; const a = l.filter((q) => q.p < k).at(-1), b = l.find((q) => q.p > k), d = a && b ? (a.d + b.d) / 2 : (a ?? b ?? { d: 0 }).d; if (a) a.l = Math.min(a.l, k - a.p); l = trier([...l, { p: k, d: calme(Math.round(d)), l: Math.min(2, (b?.p ?? n) - k), f: 0.75 }]); }
  return l;
}
/** Plus ou moins d'air : chaque note tient une part de la place qu'elle a. */
export function aerer(notes, n, espace) { const l = trier(notes); return l.map((q, i) => ({ ...q, l: Math.max(0.5, Math.round(((l[i + 1]?.p ?? n) - q.p) * (1 - espace / 100) * 2) / 2) })); }

// --- Ce qu'elle propose ---------------------------------------------------------------------------------------------------
/** La fin qui manque : la ligne redescend à la maison, pas à pas. Rien si elle y est déjà. */
export function finir(notes, n) {
  const l = trier(notes); if (!l.length) return null; const q = l.at(-1), fin = Math.ceil(q.p + Math.min(q.l, 4)), but = maison(q.d - 1) > q.d ? maison(q.d - 1) - 7 : maison(q.d - 1); if (mod(q.d, 7) === 0) return null;
  const R = n - fin; if (R < 2) return { mot: 'ENDS HOME', ote: q, notes: [{ ...q, d: maison(q.d) }] }; const m = Math.min(3, Math.abs(q.d - but), Math.floor(R / 1)), pas = Math.max(1, Math.min(2, Math.floor(R / (m + 0.5)))); return { mot: 'ENDS HOME', notes: Array.from({ length: m }, (_, i) => ({ p: fin + i * pas, d: i === m - 1 ? but : Math.round(q.d + ((but - q.d) * (i + 1)) / m), l: i === m - 1 ? Math.min(4, n - fin - i * pas) : pas, f: i === m - 1 ? 0.9 : 0.7 })) };
}
/** Répondre : la même ligne une seconde fois, dont la fin change de direction et rentre. */
export function repondre(notes, n) { const l = trier(notes), t = Math.max(1, Math.round(l.length * 0.6)), haut = l.slice(t).map((q, i, r) => ({ ...q, p: q.p + n, d: i === r.length - 1 ? maison(q.d) : calme(q.d + (i % 2 ? -2 : 2)) })); return { mot: 'ANSWER', n: 2 * n, notes: [...l.slice(0, t).map((q) => ({ ...q, p: q.p + n })), ...haut] }; }
/** La basse qui tombe sur le kick le brouille : la décaler dans le creux d'après. */
export function degager(notes, coups) { const sur = notes.filter((q) => coups[0][q.p % coups[0].length] !== '.' && q.p % 4 === 0); if (sur.length < 2) return null; const pris = new Set(notes.map((q) => q.p)), bouge = sur.filter((q) => !pris.has(q.p + 2)); return bouge.length ? { mot: 'CLEARS KICK', ote: bouge, notes: bouge.map((q) => ({ ...q, p: q.p + 2, l: Math.max(0.5, Math.min(q.l, 2, ...notes.filter((x) => x.p > q.p + 2).map((x) => x.p - q.p - 2))) })) } : null; }

const CELLULES = [[[0, 3], [3, 1], [4, 6], [12, 2], [14, 2]], [[0, 4], [4, 2], [6, 4], [10, 6]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[2, 2], [4, 2], [6, 5], [12, 4]], [[0, 6], [6, 2], [8, 6], [14, 2]], [[0, 1], [3, 1], [6, 3], [10, 2], [12, 3]]];
const COURBES_IDEE = [0, 0, 1, 2, 3], BASSES = [[[2, 1.5], [6, 1.5], [10, 1.5], [14, 1.5]], [[0, 2], [3, 1], [4, 1], [6, 2], [8, 2], [11, 1], [12, 1], [14, 2]], [[2, 1], [3, 1], [6, 1], [7, 1], [10, 1], [11, 1], [14, 1], [15, 1]], [[0, 3], [7, 2], [10, 3]], [[0, 1], [2, 1], [3, 1], [5, 1], [8, 1], [10, 1], [11, 1], [13, 2]]], ARPEGES = [[0, 2, 4, 7, 4, 2, 0, 4], [0, 2, 4, 6, 7, 6, 4, 2], [7, 4, 2, 0, 7, 4, 2, 4], [0, 4, 2, 7, 4, 9, 7, 4], [0, 7, 4, 7, 2, 7, 4, 7]], PLAQUES = [[[0, 6], [6, 4], [10, 6]], [[2, 1], [6, 1], [10, 1], [14, 1]], [[0, 15]], [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 2], [6, 2], [12, 3]]];
const RYTHMES = [['9...9...9...9...', '....9.......9...', '..7...7...7...7.', '..........7.....', '............8...', '..............67', '...6..5....6....', '5...5...5...5...'], ['9...9...9...9...', '....8.......8...', '4.7.4.7.4.7.4.7.', '..............6.', '....7.......7...', '................', '......5.......5.', '................'], ['9..7..9...9..7..', '....9.......9..4', '7.5.7.5.7.5.7.5.', '..............6.', '................', '.............56.', '...5......5.....', '................'], ['9...9...9...9.7.', '....9.......9...', '..8...8...8...8.', '......6.......6.', '................', '................', '.5..5..5..5..5..', '6...6...6...6...'], ['9.....7.9.......', '....9.......9...', '6.6.6.6.6.6.6.6.', '................', '............7...', '..........5..5..', '................', '................']];
/** Une idée neuve pour cette piste, dans son rôle. */
export function idee(role, graine) {
  const h = hasard(graine + 3), un = (l) => l[Math.floor(h() * l.length)], f = (p) => (p % 4 === 0 ? 0.95 : p % 2 === 0 ? 0.8 : 0.65);
  if (role === 'DRUMS') return { n: 16, coups: [...un(RYTHMES)] };
  if (role === 'BASS') return { n: 16, notes: un(BASSES).map(([p, l], i) => ({ p, l, f: f(p), d: -14 + (i === 0 ? 0 : un([0, 0, 0, 7, 7, 4, 6, 2])) })) };
  if (role === 'ARP') { const l = un(ARPEGES), pas = un([2, 2, 1]); return { n: 16, notes: Array.from({ length: 16 / pas }, (_, i) => ({ p: i * pas, l: pas * 0.8, f: f(i * pas), d: l[i % 8] })) }; }
  if (role === 'CHORDS') { const d = un([4, 6, 7]); return { n: 16, notes: un(PLAQUES).map(([p, l], i) => ({ p, l, f: f(p), d: d + (i % 3 === 2 ? un([0, -2]) : 0) })) }; }
  const c = un(CELLULES), courbe = COURBES[un(COURBES_IDEE)], bas = un([0, 2]), large = un([4, 5, 7]); return { n: 16, notes: c.map(([p, l]) => ({ p, l, f: f(p), d: calme(Math.round(bas + courbe(p / 15) * large + (h() - 0.5) * 2.4)) })) };
}
/** Une variation : deux ou trois notes changent, le reste ne bouge pas. `de` : le chiffre du dé. */
export function varier(notes, n, graine, de) {
  const h = hasard(graine + 11), l = trier(notes).map((q) => ({ ...q })), k = Math.max(1, Math.min(Math.ceil(l.length / 2), de)); const ordre = l.map((_, i) => i).sort((a, b) => poids(l[a].p) - poids(l[b].p) + (h() - 0.5) * 2).slice(0, k);
  for (const i of ordre) { const q = l[i], c = h(); if (c < 0.62 || q.l < 2) { const d = calme(q.d + (h() < 0.5 ? -1 : 1) * (1 + Math.floor(h() * 3))); q.d = d === q.d ? calme(d + 2) : d; q.neuf = true; } else { const m = Math.max(1, Math.floor(q.l / 2)); l.push({ p: q.p + m, d: calme(q.d + (h() < 0.5 ? 2 : -2)), l: q.l - m, f: 0.65, neuf: true }); q.l = m; } } return trier(l);
}
export function varierRythme(coups, graine, de) { const h = hasard(graine + 17), R = coups.map((c) => [...c]); for (let i = 0; i < de + 1; i++) { const f = [1, 2, 3, 5, 6, 7][Math.floor(h() * 6)], s = Math.floor(h() * R[f].length); if (f === 1 && s % 8 === 4) continue; R[f][s] = R[f][s] === '.' ? String(4 + Math.floor(h() * 4)) : '.'; } return R.map((r) => r.join('')); }

// --- La forme ---------------------------------------------------------------------------------------------------------------
const APRES = { INTRO: 'VERSE', VERSE: 'BUILD', BUILD: 'DROP', DROP: 'BREAK', BREAK: 'RISE', RISE: 'PEAK', PEAK: 'OUTRO' }, MODELES = { INTRO: [8, 25], VERSE: [16, 45], BUILD: [8, 70], DROP: [16, 100], BREAK: [8, 30], RISE: [8, 70], PEAK: [16, 100], OUTRO: [8, 25] };
/** La partie d'après, d'après la dernière : ce qui a monté redescend, ce qui s'est vidé remonte. */
export function partieSuivante(parties) { const nom = APRES[parties.at(-1).nom]; return nom ? { nom, mesures: MODELES[nom][0], energie: MODELES[nom][1] } : null; }
const DOUCES = ['INTRO', 'BREAK', 'OUTRO'];
/** Qui joue : de l'énergie qu'elle a, et de ce qu'est la partie. CHORDS, BASS, ARP, MELODY, DRUMS. */
export function quiJoue({ nom, energie }) { const ordre = DOUCES.includes(nom) ? [0, 3, 2, 4, 1] : nom === 'BUILD' || nom === 'RISE' ? [4, 0, 2, 1, 3] : [4, 1, 0, 3, 2], n = borne(Math.ceil(energie / 20), 1, 5); return [0, 1, 2, 3, 4].map((i) => +(ordre.indexOf(i) < n)); }
export const clarte = ({ nom, energie }) => (DOUCES.includes(nom) ? 0.38 + 0.62 * (energie / 100) : 0.62 + 0.38 * (energie / 100));
export const monte = ({ nom }) => nom === 'BUILD' || nom === 'RISE';
