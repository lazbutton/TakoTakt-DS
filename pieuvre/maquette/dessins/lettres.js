// Les lettres du Pupitre. Les petites capitales : cinq points de haut, posées point par point. Les grandes : un trait d'un
// point, faites de deux cercles posés l'un sur l'autre ; leur rayon `r` dit tout (2r + 1 de large, 4r + 1 de haut).
import { arc, TOUR } from './toile.js';

const POINTS = {
  A: '.##.|#..#|####|#..#|#..#', B: '###.|#..#|###.|#..#|###.', C: '.###|#...|#...|#...|.###', D: '###.|#..#|#..#|#..#|###.',
  E: '###|#..|##.|#..|###', F: '###|#..|##.|#..|#..', G: '.###|#...|#.##|#..#|.###', H: '#..#|#..#|####|#..#|#..#', I: '#|#|#|#|#',
  J: '..#|..#|..#|#.#|.#.', K: '#..#|#.#.|##..|#.#.|#..#', L: '#..|#..|#..|#..|###', M: '#...#|##.##|#.#.#|#...#|#...#',
  N: '#..#|##.#|#.##|#..#|#..#', O: '.##.|#..#|#..#|#..#|.##.', P: '###.|#..#|###.|#...|#...', Q: '.##.|#..#|#..#|#.#.|.#.#',
  R: '###.|#..#|###.|#.#.|#..#', S: '.###|#...|.##.|...#|###.', T: '###|.#.|.#.|.#.|.#.', U: '#..#|#..#|#..#|#..#|.##.',
  V: '#.#|#.#|#.#|#.#|.#.', W: '#...#|#...#|#.#.#|##.##|#...#', X: '#.#|#.#|.#.|#.#|#.#', Y: '#.#|#.#|.#.|.#.|.#.', Z: '###|..#|.#.|#..|###',
  0: '###|#.#|#.#|#.#|###', 1: '.#|##|.#|.#|.#', 2: '###|..#|###|#..|###', 3: '###|..#|###|..#|###', 4: '#.#|#.#|###|..#|..#',
  5: '###|#..|###|..#|###', 6: '###|#..|###|#.#|###', 7: '###|..#|..#|..#|..#', 8: '###|#.#|###|#.#|###', 9: '###|#.#|###|..#|###',
  '+': '...|.#.|###|.#.|...', '-': '...|...|###|...|...', '.': '.|.|.|.|#', ',': '..|..|..|.#|#.', ':': '.|#|.|#|.', '/': '..#|..#|.#.|#..|#..', '%': '#.#|..#|.#.|#..|#.#',
  '#': '.#.#.|#####|.#.#.|#####|.#.#.', '&': '.#..|#.#.|.#.#|#.#.|.#.#', '?': '##.|..#|.#.|...|.#.', '!': '#|#|#|.|#', "'": '#|#|.|.|.', '(': '.#|#.|#.|#.|.#', ')': '#.|.#|.#|.#|#.', '·': '.|.|#|.|.',
  '>': '..#..|...#.|#####|...#.|..#..', '<': '..#..|.#...|#####|.#...|..#..', '×': '...|#.#|.#.|#.#|...', '∞': '.......|.##.##.|#..#..#|.##.##.|.......',
};
/** Les noms viennent de l'app comme on les a écrits : « Piano élec. », « Rëd Blue ». Ici, des capitales sans accent ; un signe qu'on n'a pas devient le plus proche. */
const PROCHES = { '’': "'", '‘': "'", '“': "'", '”': "'", '«': '<', '»': '>', '–': '-', '—': '-', _: '-', '…': '.', '[': '(', ']': ')', '{': '(', '}': ')', ';': ',', '*': '×', '♯': '#', '♭': 'B', Œ: 'OE', Æ: 'AE', ß: 'SS' };
const simple = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^ -Z]/g, (c) => PROCHES[c] ?? c);
/** Un nom qui tient partout : douze signes au plus, coupé au dernier mot entier. L'app y passe tous ceux qu'elle met dans `etat`. */
export function court(nom, n = 12) {
  let s = simple(nom).trim(); if (s.length <= n) return s;
  s = s.replace(/\s*\(.*$/, ''); if (s.length <= n && s) return s;
  const mots = s.slice(0, n + 1).replace(/[\s-]+\S*$/, ''); return mots.length > 2 && mots.length <= n ? mots : s.slice(0, n).trim();
}
/** En grand, un « m » seul reste petit : l'accord F#m7. */
const grandes = (s) => (/^[ -Zm×]*$/.test(String(s)) ? String(s) : simple(s));
const large = (c) => (c === ' ' ? 2 : (POINTS[c] ?? POINTS['?']).indexOf('|'));
export const largeurPetit = (s, e = 1) => [...simple(s)].reduce((l, c) => l + large(c) + e, -e);
/** Le gris d'un libellé et celui d'un nombre, pour la molette i : au repos ; celle qu'on tourne ; les autres pendant ce temps. */
export const grisMot = (actif, i) => (actif < 0 ? 7 : actif === i ? 15 : 3);
export const grisNombre = (actif, i) => (actif < 0 || actif === i ? 15 : 6);
/** Noter la place d'un texte : `rendre.mjs` vérifie qu'il tient à l'écran et qu'aucun dessin ne passe dessous. */
const noter = (T, x, y, l, h, s, n) => { if (n >= 1) T.textes.push({ x, y, l, h, s: String(s) }); };
/** En haute définition, les petites capitales prennent la forme des grandes, à leur taille et à leur place. */
function petitFin(T, x, y, s, n, e) {
  for (const c of simple(s)) { const w = large(c); if (c !== ' ') { const [lignes, l = 7] = signe(c, 3), k = l > 1 ? (w - 1) / (l - 1) : 1; for (const t of lignes) T.trait(t.map(([a, b]) => [x + a * k, y + b / 3]), n, { e: 0.94 }); } x += w + e; }
}
/** Un mot en petites capitales : (x, y), son coin d'en haut à gauche. Rend sa largeur. */
export function petit(T, x, y, s, n = 15, e = 1) {
  const x0 = x; noter(T, x, y, largeurPetit(s, e), 5, s, n); if (T.sansTexte) return largeurPetit(s, e);
  if (T.hd) { petitFin(T, x, y, s, n, e); return largeurPetit(s, e); }
  for (const c of simple(s)) { if (c !== ' ') (POINTS[c] ?? POINTS['?']).split('|').forEach((l, j) => [...l].forEach((q, i) => q === '#' && T.pt(x + i, y + j, n))); x += large(c) + e; }
  return x - x0 - e;
}
export const petitADroite = (T, x, y, s, n, e) => petit(T, x - largeurPetit(s, e) + 1, y, s, n, e);
export const petitAuCentre = (T, x, y, s, n, e) => petit(T, Math.round(x - (largeurPetit(s, e) - 1) / 2), y, s, n, e);

/** Les traits d'un signe de rayon r, dans sa case ; `l` : sa largeur. */
function signe(c, r) {
  // les bouts ouverts s'arrêtent juste sur un point : `q`, un point au-dessus ou au-dessous du milieu du cercle
  const X = 2 * r, Y = 4 * r, m = 2 * r, b = 3 * r, q = Math.asin(1 / r) / TOUR, A = (cy, de, a) => arc(r, cy, r, r, de, a), v = (x, y0 = 0, y1 = Y) => [[x, y0], [x, y1]];
  // la droite d'un 2 quitte sa boucle en tangente, vers le coin d'en bas à gauche
  const tangente = () => { const d = Math.hypot(r, b), a = Math.atan2(-r, -b) / TOUR; return ((a + 1) % 1) - Math.acos(r / d) / TOUR; };
  const venu = (y0, y1) => [[0, y0], [r, y0], ...arc(r, (y0 + y1) / 2, r, (y1 - y0) / 2, 0, 0.5), [0, y1]];
  switch (c) {
    case '0': case 'O': return [[[...A(r, 0.75, 1.25), ...A(b, 0.25, 0.75), [0, r]]]];
    case '1': { const h = Math.max(2, Math.round(r * 0.75)); return [[[[0, h], [h, 0], [h, Y]]], h + 1]; }
    case '2': return [[[...A(r, 0.75, 1 + tangente()), [0, Y], [X, Y]]]];
    case '3': return [[[[0, 0], [X, 0], [r, m], ...A(b, 0, 0.75 - q)]]];
    case '4': { const s = Math.round(1.45 * r); return [[[[s, Y], [s, 0], [0, 2 * s], [X, 2 * s]]]]; }
    case '5': return [[[[X - (r > 2 ? 1 : 0), 0], [0, 0], [0, m], [r, m], ...A(b, 0, 0.75 - q)]]];
    case '6': return [[[...A(r, 1.25 - q, 0.75), [0, b]], A(b, 0, 1)]];
    case '7': return [[[[0, 0], [X, 0], [Math.round(r / 2), Y]]]];
    case '8': return [[A(r, 0, 1), A(b, 0, 1)]];
    case '9': return [[A(r, 0, 1), [[X, r], ...A(b, 0.25, 0.75 - q)]]];
    case '-': { const h = Math.max(3, r); return [[[[0, m], [h, m]]], h + 1]; }
    case '+': { const h = Math.max(2, 2 * Math.round(r / 2)); return [[[[0, m], [h * 2, m]], [[h, m - h], [h, m + h]]], h * 2 + 1]; }
    case '/': return [[[[r, 0], [0, Y]]], r + 1];
    case 'A': return [[[[0, Y], [0, r], ...A(r, 0.75, 1.25), [X, Y]], [[0, m + 1], [X, m + 1]]]];
    case 'B': return [[v(0), venu(0, m), venu(m, Y)]];
    case 'C': return [[[...A(r, 1.25 - q, 0.75), ...A(b, 0.75, 0.25 + q)]]];
    case 'D': return [[[[0, 0], [r, 0], ...A(r, 0, 0.25), ...A(b, 0.25, 0.5), [0, Y], [0, 0]]]];
    case 'E': return [[[[X - 1, 0], [0, 0], [0, Y], [X - 1, Y]], [[0, m], [X - 2, m]]], X];
    case 'F': return [[[[X - 1, 0], [0, 0], [0, Y]], [[0, m], [X - 2, m]]], X];
    case 'G': return [[[...A(r, 1.25 - q, 0.75), ...A(b, 0.75, 0.25), [X, m], [r, m]]]];
    case 'H': return [[v(0), v(X), [[0, m], [X, m]]]];
    case 'I': return [[v(0)], 1];
    case 'J': return [[[[X, 0], [X, b], ...A(b, 0.25, 0.75 - q)]]];
    case 'K': return [[v(0), [[X, 0], [0, m + 1]], [[1, m], [X, Y]]]];
    case 'L': return [[[[0, 0], [0, Y], [X - 1, Y]]], X];
    case 'M': return [[[[0, Y], [0, 0], [r + 1, m], [X + 2, 0], [X + 2, Y]]], X + 3];
    case 'N': return [[[[0, Y], [0, 0], [X, Y], [X, 0]]]];
    case 'P': return [[v(0), venu(0, m + 1)]];
    case 'Q': return [[[...A(r, 0.75, 1.25), ...A(b, 0.25, 0.75), [0, r]], [[r, b], [X, Y]]]];
    case 'R': return [[v(0), venu(0, m), [[r, m], [X, Y]]]];
    case 'S': return [[[...A(r, 1.25 - q, 0.5), ...A(b, 0, 0.75 - q)]]];
    case 'T': return [[[[0, 0], [X, 0]], v(r)]];
    case 'U': return [[[[0, 0], [0, b], ...A(b, 0.75, 0.25), [X, 0]]]];
    case 'V': return [[[[0, 0], [r, Y], [X, 0]]]];
    case 'W': return [[[[0, 0], [r / 2 + 0.5, Y], [r + 1, m], [X + 1.5 - r / 2, Y], [X + 2, 0]]], X + 3];
    case 'X': return [[[[0, 0], [X, Y]], [[X, 0], [0, Y]]]];
    case 'Y': return [[[[0, 0], [r, m], [X, 0]], v(r, m)]];
    case 'Z': return [[[[0, 0], [X, 0], [0, Y], [X, Y]]]];
    case 'm': return [[[[0, Y], [0, m], [r, m], [r, Y]], [[r, m], [X, m], [X, Y]]]];
    case ':': return [[[[0, r]], [[0, b]]], 1];
    case '.': case ',': return [[[[0, Y]]], 1];
    case '%': { const u = Math.max(1, Math.round(r / 2)); return [[[[X, 0], [0, Y]], arc(u, u, u), arc(X - u, Y - u, u)]]; }
    case '#': { const u = Math.max(1, Math.round(r / 2)); return [[v(u, r, b), v(X - u, r, b), [[0, m - u], [X, m - u]], [[0, m + u], [X, m + u]]]]; }
    case '×': return [[[[0, b - r], [r, b]], [[r, b - r], [0, b]]], r + 1];
    case '!': return [[v(0, 0, b), [[0, Y]]], 1];
    case "'": return [[v(0, 0, r)], 1];
    case '>': case '<': { const g = (t) => t.map(([a, b]) => [c === '>' ? a : X + 2 - a, b]), p = r * 0.95; return [[g([[0, m], [X + 2, m]]), g([[X + 2 - p, m - p], [X + 2, m], [X + 2 - p, m + p]])], X + 3]; }
    case '·': return [[[[0, m]]], 1];
    case '∞': return [[Array.from({ length: 49 }, (_, i) => { const u = (i / 48) * TOUR; return [X + X * Math.sin(u), m - r * 0.8 * Math.sin(2 * u)]; })], 2 * X + 1];
    case '(': return [[[[Math.ceil(r / 2), 0], [0, r], [0, b], [Math.ceil(r / 2), Y]]], Math.ceil(r / 2) + 1];
    case ')': return [[[[0, 0], [Math.ceil(r / 2), r], [Math.ceil(r / 2), b], [0, Y]]], Math.ceil(r / 2) + 1];
    case '&': return [[[[X, Y], [1, r], ...arc(r, r / 2 + 0.5, r - 1, r / 2 + 0.5, 0.75, 1.25), [0, b], ...A(b, 0.75, 0.25)]]];
    case '?': return [[[...A(r, 0.75, 1.5), [r, b]], [[r, Y]]]];
    default: return signe('?', r);
  }
}
const espace = (r) => (r <= 2 ? 2 : r <= 5 ? 3 : 4);
export function largeurFin(s, r, q = espace(r)) { let l = 0; for (const c of grandes(s)) l += (c === ' ' ? r + 1 : signe(c, r)[1] ?? 2 * r + 1) + q; return l - q; }
/** Un nombre ou un mot en trait fin : (x, y), son coin d'en haut à gauche ; `q` : l'écart entre deux signes. Rend sa largeur. */
export function fin(T, x, y, s, r = 4, n = 15, q = espace(r)) {
  const x0 = x; noter(T, x, y, largeurFin(s, r, q), 4 * r + 1, s, n); if (T.sansTexte) return largeurFin(s, r, q);
  for (const c of grandes(s)) {
    if (c === ' ') { x += r + 1 + q; continue; }
    const [lignes, l = 2 * r + 1] = signe(c, r);
    for (const t of lignes) T.trait(t.map(([a, b]) => [a + x, b + y]), n);
    x += l + q;
  }
  return x - x0 - q;
}
export const finADroite = (T, x, y, s, r, n) => fin(T, x - largeurFin(s, r) + 1, y, s, r, n);
export const finAuCentre = (T, x, y, s, r, n) => fin(T, Math.round(x - (largeurFin(s, r) - 1) / 2), y, s, r, n);
/** Un nom en petites capitales, pour une place de `l` points : coupé au dernier mot entier, sinon à la lettre. */
export function bref(nom, l) {
  const s = simple(nom).trim(), m = s.split(' '); while (m.length > 1 && largeurPetit(m.join(' ')) > l) m.pop();
  let q = m.join(' '); while (q.length > 1 && largeurPetit(q) > l) q = q.slice(0, -1); return q.trim();
}
/** Un nom au plus grand qui tienne dans `l` points, sur treize de haut : en trait fin, sinon en petites capitales, sur deux lignes s'il a deux mots. */
export function auPlusGrand(T, x, y, nom, l, n = 15, q = espace(3)) {
  const s = grandes(nom).trim(); if (largeurFin(s, 3, q) <= l) return fin(T, x, y, s, 3, n, q); if (largeurFin(s, 2) <= l) return fin(T, x, y, s, 2, n);
  const haut = bref(s, l), reste = simple(s).slice(haut.length); petit(T, x, y, haut, n); if (reste[0] === ' ') petit(T, x, y + 8, bref(reste, l), n); return l;
}
