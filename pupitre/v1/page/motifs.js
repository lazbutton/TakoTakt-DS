'use strict';
// Ce que jouent les bras de la maquette : leurs variations, les accords, l'arpège, les idées. Sans la page ni l'écran.
// Une note : p son pas, n sa hauteur, l sa durée en pas, f sa force ; et ce que STEP et WHEN y ajoutent : c la chance, r les
// répétitions, d le décalage (centièmes de pas), g le glissé, q sa condition, e l'élan, w la part tenue. Un kit garde ses huit
// lignes de seize forces, comme `musique.js`, et le reste par case (« fût-pas »).
const LETTRES = 'ABCDEFGH', PAS_DE = [4, 2, 4 / 3, 1, 0.5], RESTE = { c: 100, r: 1, d: 0, g: 0, q: 0, e: 0, w: 100 };
const GAMMES = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 9, 10], [0, 1, 3, 5, 7, 8, 10], [0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10], [0, 2, 3, 5, 7, 8, 11], [0, 1, 4, 5, 7, 8, 10]];
const SORTES_D_ACCORD = [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 4, 7, 11], [0, 3, 7, 10], [0, 3, 6], [0, 4, 8], [0, 2, 7], [0, 5, 7], [0, 4, 7, 9], [0, 4, 7, 14], [0, 4, 7, 10, 14]];
const REGLES = { long: 16, vite: 3, swing: 50, octave: 0, tr: 0, strum: 0, humain: 0 };
const deNotes = (...l) => ({ ...REGLES, arp: null, notes: l.map(([p, n, l, f]) => ({ p, n, l, f })) }), deLignes = (rythme, cases = {}, q = {}) => ({ ...REGLES, rythme, cases, energie: 0, relance: 0, ...q }), RIEN_DU_TOUT = '................';
/** Les quatre premières variations de chaque bras ; A est le morceau de démonstration. Les quatre autres sont à écrire. */
function motifsNeufs() {
  const { NOTES, RYTHME } = M.musique, A = (nom) => ({ ...REGLES, arp: null, notes: NOTES_DU_DEPART[nom].map((x) => ({ ...x })) }), roule = [2, 3, 6, 7, 10, 11, 14, 15], monte = [66, 73, 78, 81, 78, 73];
  return [
    [A('CHORDS'), deNotes([0, 66, 1.5, 0.9], [3, 69, 1.5, 0.6], [6, 73, 1.5, 0.8], [10, 69, 1.5, 0.7], [13, 73, 1.5, 0.6]), deNotes([0, 66, 16, 0.8]), deNotes(...[2, 6, 10, 14].map((p) => [p, 69, 1.6, 0.85]))],
    [A('BASS'), deNotes(...roule.map((p, i) => [p, 42, 0.9, i % 2 ? 0.95 : 0.7])), deNotes([0, 42, 6, 1], [8, 40, 5, 0.9]), deNotes([0, 42, 2, 1], [2, 54, 1, 0.7], [3, 42, 1, 0.5], [5, 45, 1, 0.6], [6, 57, 1, 0.8], [8, 42, 2, 1], [10, 49, 1, 0.7], [11, 52, 1, 0.6], [13, 42, 1, 0.6], [14, 54, 2, 0.9])],
    [A('ARP'), deNotes(...Array.from({ length: 16 }, (_, p) => [p, monte[p % 6], 0.8, p % 4 ? 0.55 : 0.9])), deNotes([0, 78, 3, 0.8], [6, 73, 3, 0.7], [12, 69, 3, 0.75]), deNotes([0, 66, 1, 0.9], [3, 78, 1, 0.7], [6, 69, 1, 0.85], [9, 81, 1, 0.7], [12, 73, 1, 0.9], [14, 85, 1, 0.6])],
    [A('MELODY'), deNotes([0, 73, 2, 0.8], [3, 76, 1, 0.6], [4, 78, 4, 0.9], [10, 81, 2, 0.8], [12, 80, 4, 0.9]), deNotes([0, 81, 8, 0.7], [8, 78, 8, 0.8]), deNotes([0, 78, 1, 0.9], [2, 78, 1, 0.6], [3, 81, 1, 0.8], [6, 76, 1, 0.7], [8, 78, 1, 0.9], [10, 73, 1, 0.6], [11, 76, 1, 0.7], [14, 78, 1, 0.8])],
    [deLignes([...RYTHME_DU_DEPART]), deLignes(['9...9...9...9.7.', '....9..4....9...', '..75..75..75..75', '..........7.....', '....8.......8...', '...............7', '...6..5...6..5..', '5.5.5.5.5.5.5.5.'], { '2-15': { r: 3 }, '1-7': { r: 2 } }),
      deLignes(['9...9...9...9...', RIEN_DU_TOUT, '..7...7...7...7.', RIEN_DU_TOUT, RIEN_DU_TOUT, RIEN_DU_TOUT, RIEN_DU_TOUT, RIEN_DU_TOUT]), deLignes([RIEN_DU_TOUT, '....7.......7...', '7.5.7.5.7.5.7.5.', RIEN_DU_TOUT, '............8...', '9..7..5.9..7..5.', '...6..5....6....', RIEN_DU_TOUT])],
  ].map((l) => [...l, null, null, null, null]);
}
const NOTES_DU_DEPART = copieDe(M.musique.NOTES), RYTHME_DU_DEPART = [...M.musique.RYTHME];
function copieDe(x) { return JSON.parse(JSON.stringify(x)); }
/** La variation de chaque bras dans chacune des huit scènes. */
const VARIATIONS = [[2, 0, 2, 0, 0], [0, 0, 0, 0, 2], [1, 0, 1, 0, 3], [0, 0, 0, 0, 0], [2, 0, 0, 2, 0], [3, 0, 1, 1, 2], [1, 3, 1, 3, 1], [2, 0, 0, 0, 2]];

// --- Les accords --------------------------------------------------------------------------------------------------------------
/** Ses notes : [fondamentale, sorte, renversement, disposition, octave, temps]. */
function notesDeLAccord([fond, sorte, inv, voix = 0, octave = 0], septieme = 0) {
  let L = SORTES_D_ACCORD[sorte].map((d) => d + 60 + fond - (fond > 8 ? 12 : 0)); if (septieme && L.length === 3) L.push(L[0] + ([1, 5].includes(sorte) ? 10 : 11));
  for (let k = 0; k < inv && k < L.length; k++) L[k] += 12; L.sort((a, b) => a - b);
  if (voix === 1 && L.length > 2) L[L.length - 2] -= 12; if (voix === 2 && L.length > 2) L[1] += 12; if (voix === 3) L.push(L[0] - 12 - (L[0] > 60 ? 12 : 0)); return [...new Set(L.map((n) => n + 12 * octave))].sort((a, b) => a - b);
}
/** L'arpège d'un bras, sur toute la suite d'accords : une note par pas choisi, dans l'ordre choisi (`grenouille.js`). */
function arpeger({ ordre, octaves, vit, humain }, accords) {
  const L = [], pasDe = PAS_DE[vit]; let de = 0;
  for (const { notes: N, pas: duree } of accords) {
    const T = Array.from({ length: octaves }, (_, o) => N.map((n) => n + 12 * o)).flat(), n = T.length, aller = [...T.keys()], S = ordre === 1 ? aller.reverse() : ordre === 2 ? [...aller, ...aller.slice(1, -1).reverse()] : ordre === 3 ? aller.map((_, k) => Math.floor(hasard(k, de) * n)) : aller;
    for (let k = 0; k * pasDe < duree - 0.01; k++) { const p = de + k * pasDe, f = 0.6 + 0.3 * (k % 2 === 0) + ((humain / 100) * (hasard(k, de + 9) - 0.5)) * 0.5, d = Math.round((humain / 100) * (hasard(k, de + 3) - 0.5) * 40); if (ordre === 4) for (const x of N) L.push({ p, n: x, l: pasDe * 0.7, f, d }); else L.push({ p, n: T[S[k % S.length]], l: pasDe * 0.8, f: borne(f, 0.1, 1), d }); }
    de += duree;
  }
  return { notes: L, long: de };
}

// --- Les idées ------------------------------------------------------------------------------------------------------------------
/** `coups` coups aussi égaux que possible sur `sur` pas, tournés de `tour`. */
const etaler = (coups, sur, tour = 0) => [...new Set(Array.from({ length: Math.min(coups, sur) }, (_, k) => (Math.floor((k * sur) / Math.min(coups, sur)) + tour) % sur))].sort((a, b) => a - b);
const STYLES = [
  ['9...9...9...9...', '....8.......8...', '..7...7...7...7.', '', '', '', '', ''], ['9...9...9...9.6.', '', '..7.5.7...7.5.7.', '', '....7.......7...', '......5.......67', '', ''], ['9...9...9..69...', '....8..5....8..4', '..7...7...7...7.', '..........6.....', '', '', '', '5...5...5...5...'],
  ['9.....7...9.....', '....9..4.4..9..4', '7.5.7.5.7.5.7.5.', '', '', '', '', ''], ['9......5..7.....', '........9.......', '7.5.7.5.7.5.7.55', '', '........6.......', '', '', ''], ['9..7..9...9..7..', '....9.......9...', '5.5.7.5.5.5.7.5.', '......6.........', '', '', '', ''], ['9...9...9...9...', '', '..6...6...6...6.', '', '............7...', '', '', ''],
].map((l) => l.map((s) => s || RIEN_DU_TOUT));
/** Une idée : la même pour le même numéro. `moi` : le motif d'où l'on part ; `fut` : le fût choisi, ou −1 pour tout le kit. */
function idee(n, i, { coups, sur, energie }, moi, { ton, gamme, fut = -1 }) {
  const h = (k) => hasard(n * 13.7 + i * 3.1 + 0.5, k + 0.25), long = 16, E = energie / 100, tour = h(0) < 0.5 || n % 3 === 1 ? 0 : Math.floor(h(1) * sur), places = []; for (let de = 0; de < long; de += sur) for (const p of etaler(coups, sur, tour)) if (de + p < long) places.push(de + p);
  if (moi.rythme) {
    const L = fut >= 0 ? [...moi.rythme] : STYLES[(n - 1) % STYLES.length].map((s) => s), cible = fut >= 0 ? fut : 6, ligne = Array(long).fill('.'); places.forEach((p, k) => { ligne[p] = String(Math.max(1, Math.round((p % 4 === 0 ? 8 : 6) - 3 * h(k + 20)))); }); L[cible] = ligne.join('');
    if (fut < 0) [2, 7].forEach((f) => { L[f] = [...L[f]].map((c, p) => (c === '.' && h(p + 40 + f) < (E - 0.45) * 0.8 ? '4' : c !== '.' && +c < 7 && h(p + 60 + f) < (0.5 - E) * 1.4 ? '.' : c)).join(''); });
    const cases = {}; if (E > 0.6) cases[`${fut < 0 ? 2 : fut}-${places.at(-1) ?? 14}`] = { r: 2 + Math.floor(h(90) * 2) }; return { ...moi, rythme: L, cases, long };
  }
  const G = GAMMES[gamme], bas = [54, 36, 60, 66][i] + ton, air = (d) => bas + 12 * Math.floor(d / 7) + G[boucler(d, 7)]; let d = i === 1 ? 0 : 2 * Math.floor(h(3) * 3);
  return { ...moi, arp: null, long, notes: places.map((p, k) => {
    if (i === 1) d = k && h(k + 5) < 0.3 + E * 0.5 ? [0, 0, 4, 7, 2, 6, 7][Math.floor(h(k + 9) * 7)] : 0; else if (k) d = borne(d + Math.round((h(k + 5) - 0.5) * (2 + 6 * E)), -2, 9);
    const l = borne(((places[k + 1] ?? long + places[0]) - p) * (0.45 + 0.5 * h(k + 15)), 0.8, 8); return { p, n: borne(air(d), 24, 96), l: Math.round(l * 2) / 2, f: +borne((p % 4 === 0 ? 0.92 : 0.66) + (h(k + 25) - 0.5) * (0.2 + 0.5 * E), 0.2, 1).toFixed(2) };
  }) };
}
