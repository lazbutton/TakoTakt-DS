// SATURATION : une ampoule à filament, pendue au bord de l'écran. Son filament a le dessin de la courbe : un ressort
// (lampe), une onde (bande), des bosses d'un seul côté (diode), des créneaux (net). Le gain le tend et le fait
// rougeoyer, le biais écrase ses creux et étire ses bosses, la part est la lumière qui sort du verre.
// Il chauffe à chaque note.
import { arc, bezier, borne, grille, lisse, mel, sur, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';
import { place, regard, souple, tete } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · SATURATION', figure: 'une ampoule à filament',
  molettes: [
    { nom: 'TYPE', choix: ['TUBE', 'TAPE', 'DIODE', 'HARD'], app: 'saturation.genre', clic: 'revient à TUBE' },
    { nom: 'GAIN', de: 0, a: 24, app: 'saturation.gain, en dB', clic: 'revient à +6' },
    { nom: 'BIAS', de: 0, a: 100, app: 'saturation.biais', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'saturation.melange', clic: 'éteint l’effet, le rallume' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'force', quoi: 'le niveau de la piste, de 0 à 1 (le filament chauffe)', quand: '25 fois par seconde' },
  ],
  repos: { v: [0, 14, 20, 80], t: secondes(8.15) },
  tourne: { actif: 1, v: [0, 22, 20, 80], t: secondes(8.15) },
  boucle: 16,
};
const C = [96, 24], R = 18, B = 10; // le milieu du verre, son rayon ; la demi-largeur du filament

/** Le filament, de -B à B : (x, y), y vers le haut, avant le biais. */
function filament(type) {
  const pts = [], suivre = (f) => { for (let i = 0; i <= 120; i++) pts.push(f(i / 120)); };
  if (type === 0) suivre((u) => [mel(-B, B, u) - 2.6 * Math.sin(u * 3 * TOUR), -Math.cos(u * 3 * TOUR)]);
  else if (type === 1) suivre((u) => [mel(-B, B, u), Math.sin(u * 2 * TOUR)]);
  else if (type === 2) { for (const x of [-9, 1]) { pts.push([x, 0]); for (let i = 0; i <= 24; i++) pts.push([x + i / 3, Math.sin((i / 48) * TOUR)]); } pts.unshift([-B, 0]); pts.push([B, 0]); }
  else pts.push([-B, 0], [-8, 0], [-8, 1], [-4, 1], [-4, -1], [0, -1], [0, 1], [4, 1], [4, -1], [8, -1], [8, 0], [B, 0]);
  return pts;
}

export function dessiner(T, { v, actif, force }, t) {
  const [type, gain, biais, mix] = v, repos = actif < 0, f = force ?? borne(niveau(1, t)), g = gain / 24, m = mix / 100, b = biais / 100;
  const part = (...q) => (repos || q.includes(actif) ? 1 : 0.42), verre = part();
  // le culot, coupé par le bord ; le verre
  for (const y of [0, 2]) T.trait([[C[0] - 5, y], [C[0] + 5, y]], 7 * verre);
  const a = 0.115, d = sur(...C, R, a), e = sur(...C, R, -a), cou = [...bezier([C[0] + 5, 3], [C[0] + 5, 6], [d[0] - 2, d[1] - 2], d, 12), ...arc(...C, R, R, a, 1 - a), ...bezier(e, [e[0] + 2, e[1] - 2], [C[0] - 5, 6], [C[0] - 5, 3], 12)];
  T.trait(cou, mel(7, 12, m) * verre);
  // la lumière qui sort : douze rayons, sauf vers le culot
  const l = m * mel(3, 9, g) * mel(0.6, 1, f);
  if (m > 0) for (let k = 2; k <= 10; k++) { const r = R + 3; if (l > 0.4) T.trait([sur(...C, r, k / 12), sur(...C, r + (k === 5 || k === 7 ? Math.min(3, l * 0.6) : k % 2 ? l * 0.6 : l), k / 12)], mel(6, 15, m * (0.4 + 0.6 * f)) * part(3)); }
  // le filament et ses deux fils
  const h = mel(0, 7, g) * mel(0.92, 1.08, f), chaud = mel(6, 15, borne(g * 0.8 + 0.35 * f + 0.1)) * mel(0.45, 1, m) * part(0, 1, 2);
  const plie = ([x, y]) => [C[0] + x, C[1] + 1 - grille((y > 0 ? y * (1 + 0.6 * b) : y * (1 - b)) * h * 2) / 2], F = filament(type).map(plie);
  T.trait(F, chaud);
  for (const [c, p] of [[-1, F[0]], [1, F[F.length - 1]]]) T.trait(T.hd ? [[C[0] + c * 2, 4.4], [C[0] + c * 2, 8], [p[0], C[1] - 8], p] : [[C[0] + c * 2, 5], [C[0] + c * 2, 8], [C[0] + c * 12, C[1] - 6], [C[0] + c * 12, p[1]], p], 6 * verre);

  petitAuCentre(T, 16, 2, 'TYPE', grisMot(actif, 0)); finAuCentre(T, 16, 9, FICHE.molettes[0].choix[type], 2, grisNombre(actif, 0));
  petitAuCentre(T, 48, 2, 'GAIN', grisMot(actif, 1)); finAuCentre(T, 48, 9, (gain > 0 ? '+' : '') + Math.round(gain), 2, grisNombre(actif, 1));
  petitAuCentre(T, 80, 48, 'BIAS', grisMot(actif, 2)); finAuCentre(T, 80, 55, String(Math.round(biais)), 2, grisNombre(actif, 2));
  petitAuCentre(T, 112, 48, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 55, String(Math.round(mix)), 2, grisNombre(actif, 3));
  fin(T, 1, 32, 'SATURATION', 2, repos ? 15 : 6);
}

/** La pieuvre cachée : elle bronze sous l'ampoule, dans son transat, avec ses lunettes. Éteinte, elle les range et s'endort. */
export function cachette(T, { v, force }, t, vie) {
  if (vie <= 0) return;
  const bas = 22 * (1 - lisse(vie)), jour = (v[3] / 100) * (0.4 + (v[1] / 24) * 0.6) > 0.12, p = pas(t), bat = Math.max(0, Math.sin((p / 4) * TOUR)), P = (l) => l.map(([x, y]) => [x, y + bas]);
  for (const l of [[[13, 47], [27, 60], [54, 60]], [[20, 63], [28, 60]], [[47, 60], [51, 63]]]) T.trait(P(l), 6); // le transat
  const C = { x: 28, y: 56 + bas, r: 6, rot: -0.055, ey: 1 + 0.03 * bat }, h = tete(C);
  if (T.hd) { // le cou, sans cassure ; les lunettes, penchées comme elle
    T.cacher(h); T.trait([...souple([[21.4, 56.4 + bas], [22.6, 59.4 + bas], [25, 59 + bas], h[0]], 12), ...h.slice(1), ...souple([h[h.length - 1], [31.4, 58.6 + bas], [37, 58.9 + bas], [44, 57.8 + bas], [50, 58.4 + bas], [54, 56.4 - 2.6 * bat + bas]], 12).slice(1)], 15);
    if (!jour) { regard(T, C, 'clos', { du: 0.4, ecart: 5 }); return; }
    const Q = [-4.6, 5.4].map((u) => place(C, u, 15)), w = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), d = [(Q[1][0] - Q[0][0]) / w, (Q[1][1] - Q[0][1]) / w];
    T.trait(Q, 15); for (const [x, y] of Q) T.trait([[x - d[0] * 0.75, y - d[1] * 0.75], [x + d[0] * 0.75, y + d[1] * 0.75]], 15, { e: 2.9 });
    return;
  }
  T.cacher(h); T.trait([...P(souple([[22, 57], [23.5, 59.5], [26.6, 56.5]])), ...h, ...P(souple([[29.6, 56.8], [36, 58], [44, 57], [50, 57.8], [54, 56.4 - 2.6 * bat]]))], 15);
  regard(T, C, jour ? 'lunettes' : 'clos', { du: 0.4, ecart: 5 });
}
