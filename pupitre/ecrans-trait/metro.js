// SHIFT TENU : le plan de métro de tout le Pupitre. Cinq lignes, les cinq modes ; une station par page. La ligne où l'on
// est s'allume, sa station bat la mesure ; à gauche la grande correspondance, où l'on change de ligne. Les lignes et les
// stations viennent de `pages.js` : une page de plus s'ajoute seule.
import { arc, cadre, grille, mel } from './toile.js';
import { fin, finADroite, largeurPetit, petit } from './lettres.js';
import { MODES } from './pages.js';
import { pas, PISTES, secondes } from './musique.js';

export const FICHE = {
  titre: 'SHIFT TENU', figure: 'un plan de métro',
  molettes: [
    { nom: 'MODE', choix: MODES.map((m) => m.nom), app: 'à elle : quel écran elle dessine', clic: 'la page d’avant' },
    { nom: 'PAGE', choix: MODES[0].pages.map((p) => p.nom), app: 'à elle ; autant de choix que la ligne a de stations', clic: 'lecture, arrêt' },
    { nom: 'TRACK', choix: PISTES.map((p) => p.nom), app: 'la piste choisie', clic: 'annuler' },
    { nom: 'TEMPO', de: 40, a: 240, app: 'morceau.tempo', clic: 'la page d’après' },
  ],
  donnees: [
    { cle: 'pistes', quoi: 'le nom des huit pistes, et lesquelles sont des kits', quand: 'quand l’une change' },
    { cle: 'fut', quoi: 'le nom du fût choisi dans le kit, s’il y en a un', quand: 'quand il change' },
    { cle: 'page', quoi: 'la dernière page de chaque mode : on y revient en changeant de ligne', quand: 'à elle' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [3, 1, 1, 140], pages: [5, 0, 2, 1, 0], t: secondes(0.6) },
  tourne: { actif: 1, v: [3, 2, 1, 140], pages: [5, 0, 2, 1, 0] },
  boucle: 32,
};
const Y = (i) => 3 + i * 8, QUAI = 30, BAS = 38;
/** Le tracé d'une ligne : tout droit, un coude à 45°, puis elle descend jusqu'au bas du plan. */
const trace = (i) => { const y = Y(i), x = [108, 97, 86, 76, 70][i] ?? 70, d = Math.min(8, BAS - y); return i >= 4 ? [[QUAI, y], [x, y]] : [[QUAI, y], [x, y], [x + d, y + d], [x + d, BAS]]; };
const long = (P) => P.slice(1).reduce((l, [x, y], i) => l + Math.hypot(x - P[i][0], y - P[i][1]), 0);
/** Le point du tracé à la distance `u` du quai, posé sur la grille. */
function place(P, u) { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (u <= l || i === P.length - 1) { const k = Math.min(1, u / (l || 1)); return [grille(a + (c - a) * k), grille(b + (d - b) * k)]; } u -= l; } return P[0]; }
/** Les stations, à pas égal, la dernière au terminus. */
const gares = (P, n) => { const l = long(P), de = Math.min(9, l / n); return Array.from({ length: n }, (_, k) => place(P, n < 2 ? de : de + ((l - de) * k) / (n - 1))); };

export function dessiner(T, { v, actif, pages, fut }, t) {
  const [mode, page, piste, tempo] = v, Q = PISTES[piste] ?? PISTES[0], P = fut ? { nom: fut, kit: Q.kit } : Q, libre = actif < 0, p = pas(t, tempo), bat = Math.exp(-(p % 4) * 0.9);
  const lignes = MODES.map((m) => (P.kit && m.kit ? m.kit : m.pages)), ici = Math.min(page, lignes[mode].length - 1);
  lignes.forEach((stations, i) => {
    const la = i === mode, C = trace(i), G = gares(C, stations.length);
    petit(T, 1, Y(i) - 2, MODES[i].nom, la ? 15 : actif === 0 ? 8 : 6);
    T.trait(C, la ? 15 : 5);
    if (la) return;
    // une rame par ligne, au pas du morceau, qui va et vient
    const l = long(C), u = (p * (2 + i * 0.3) + i * 23) % (2 * l), ou = u < l ? u : 2 * l - u;
    if (T.hd) { // de près : la rame est un trait qui suit la ligne, les stations de petits ronds, posés dessus
      const R = Array.from({ length: 9 }, (_, k) => place(C, Math.min(l, Math.max(3, ou - 2.4 + k * 0.6)))); T.trait(R, 14, { e: 1.7 });
      G.forEach(([x, y], k) => { const la_ = (pages[i] ?? 0) === k, O = arc(x, y, la_ ? 1.15 : 0.95); T.cacher(O); T.trait(O, la_ ? 14 : 9); }); return;
    }
    G.forEach(([x, y], k) => { T.cacher(arc(x, y, 1.6)); T.pt(x, y, (pages[i] ?? 0) === k ? 14 : 9); });
    const [x, y] = place(C, ou); if (x > QUAI + 3) T.pt(x, y, 13);
  });
  gares(trace(mode), lignes[mode].length).forEach(([x, y], k) => { const r = k === ici ? 3 : 2; T.cacher(arc(x, y, r)); T.rond(x, y, r, k === ici ? 15 : 10); if (k === ici) { if (T.hd) T.trait([[x, y]], mel(5, 15, bat), { e: 2 + bat }); else T.pt(x, y, mel(5, 15, bat)); } });
  // la correspondance : on y change de ligne
  T.cacher(cadre(QUAI - 2, 0, 5, 40, 2)); T.trait(cadre(QUAI - 2, 0, 5, 40, 2), actif === 0 ? 15 : 9); T.trait([[QUAI, Y(mode) - 1], [QUAI, Y(mode) + 1]], 15);
  // où l'on va, sur quelle piste, à quelle vitesse
  fin(T, 1, 50, lignes[mode][ici].nom, 3, libre || actif < 2 ? 15 : 6, 2);
  const l = largeurPetit(P.nom) + 6, x = Math.min(80 - (l >> 1), 98 - l); T.trait(cadre(x, 52, l, 9), actif === 2 ? 15 : libre ? 8 : 4); petit(T, x + 3, 54, P.nom, actif === 2 ? 15 : libre ? 11 : 4);
  finADroite(T, 126, 50, String(tempo), 3, libre || actif === 3 ? 15 : 6);
}
