// LA LUMIÈRE DE L'ÉCRAN : une rue, la nuit. Le réverbère de devant est l'écran quand on s'en sert (BRIGHT) ; ceux qui le
// suivent, l'écran au repos (DIM) ; et la rue est allumée aussi loin que dure la veille (SLEEP).
import { bezier, borne, grille, mel, sur, TOUR } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'SONG · SCREEN', figure: 'un réverbère',
  molettes: [
    { nom: 'BRIGHT', de: 0, a: 100, app: 'la lumière de la dalle, du Pupitre', clic: 'revient à 80' },
    { nom: 'DIM', de: 0, a: 100, app: 'sa lumière au repos', clic: 'revient à 20' },
    { nom: 'SLEEP', de: 1, a: 60, app: 'les minutes avant qu’il s’éteigne', clic: 'revient à 10' },
    { nom: '' },
  ],
  donnees: [{ cle: 'v', quoi: 'les trois réglages, gardés par l’app', quand: 'quand on les change' }],
  repos: { v: [80, 40, 20, 0], t: secondes(3) }, tourne: { actif: 0, v: [100, 40, 20, 0], t: secondes(3) }, boucle: 32,
};
/** Ceux de la rue : leur place, leur taille. */
const RUE = [[50, 0.64], [71, 0.48], [86, 0.36], [97, 0.28], [106, 0.22], [113, 0.18], [119, 0.15]];
/** Un réverbère : (x, y) son pied, `k` sa taille ; `c` le gris de son corps, `l` celui de sa lampe. */
function lampe(T, x, y, k, c, l) {
  const P = (q) => q.map(([a, b]) => [x + a * k, y + b * k]);
  if (k > 0.5) { T.trait(P([[0, 0], [0, -24]]), c); T.trait(P([[-3, 0], [3, 0]]), c); T.trait(P([[-3, -21], [3, -21]]), c); T.trait(P([[-1.6, -1], [-1.6, -5]]), c * 0.5); T.trait(P([[1.6, -1], [1.6, -5]]), c * 0.5); }
  else { T.trait([[x, y], [x, y - grille(24 * k)]], c); if (k > 0.3) T.trait(P([[-2, 0], [2, 0]]), c); }
  const verre = P([[-2, -24], [-4, -33], [4, -33], [2, -24], [-2, -24]]), toit = P([[-5, -33], [0, -37], [5, -33], [-5, -33]]);
  if (k > 0.3) { T.trait(verre, Math.max(c, l)); T.trait(toit, c); if (k > 0.5) T.trait(P([[0, -37], [0, -39]]), c); } else T.trait([[x, y - 28 * k]], Math.max(c, l), { e: mel(1.4, 2.6, k / 0.3) });
  return [x, y - 28 * k];
}
export function dessiner(T, { v, actif }, t) {
  const [clair, repos, veille] = v, libre = actif < 0, part = (i, b = 0.42) => (libre || actif === i ? 1 : b), p = pas(t), f = clair / 100;
  // la rue, du fond vers nous ; chaque pied est sur la ligne qui fuit
  const sol = (x) => 41 - ((x - 18) * 10) / 109, jusque = (veille / 60) * RUE.length;
  T.trait([[0, sol(0)], [127, sol(127)]], 4);
  for (let i = RUE.length - 1; i >= 0; i--) {
    const [X, z] = RUE[i], on = i ? borne(jusque - i) : 1, g = part(i ? 2 : 1), d = repos / 100;
    const [a, b] = lampe(T, X, grille(sol(X)), z, mel(3, 9 * g, on), mel(3, mel(i ? 9 : 6, 15, d) * g, on));
    if (i || !repos) continue;
    for (const q of [0.25, 0.75, 0.375, 0.625, 0.17, 0.83]) { const r0 = 6 * z + 2.5, [x0, y0] = sur(a, b, r0, q), [x1, y1] = sur(a, b, r0 + mel(0.5, 7, d) * 0.9, q); T.trait([[x0, y0], [x1, y1]], mel(5, 15, d) * part(1)); }
  }
  // celui de devant, et sa lumière
  const [x, y] = lampe(T, 18, 41, 1, 14 * part(0), 15 * part(0));
  if (clair) {
    if (T.hd) { const h = mel(3, 6.5, f); T.trait([...bezier([x, y + 2.6 - h], [x + 0.4, y + 3 - h * 0.5], [x + 1.7, y + 2.4 - h * 0.1], [x, y + 2.6], 10), ...bezier([x, y + 2.6], [x - 1.7, y + 2.4 - h * 0.1], [x - 0.4, y + 3 - h * 0.5], [x, y + 2.6 - h], 10)], 15 * part(0)); }
    else { T.trait([[x, y + 2], [x, y - 1]], 15 * part(0)); T.pt(x, y - 2, mel(4, 15, f) * part(0)); }
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10; if (Math.abs(a - 0.5) < 0.07 || a < 0.1 || a > 0.9) continue; const l = mel(1, 8, f) * (i % 2 ? 0.75 : 1), [x0, y0] = sur(x, y, 8, a), [x1, y1] = sur(x, y, 8 + l, a); T.trait([[x0, y0], [x1, y1]], mel(6, 15, f) * part(0)); }
  }
  // un papillon de nuit
  if (clair) { const a = (p / 16) * TOUR, mx = x + Math.cos(a) * 9 + Math.sin(a * 3) * 2, my = y + 16 + Math.sin(a * 2) * 4, b = Math.floor(p * 2) % 2;
    if (T.hd) { const h = 1.3 * Math.sin(p * 2 * TOUR); T.trait([[mx, my - 0.6], [mx, my + 0.8]], 13); for (const c of [-1, 1]) T.trait([...bezier([mx, my], [mx + c * 0.8, my - 2.2 - h], [mx + c * 2.6, my - 1.8 - h], [mx + c * 1.9, my - 0.2 - h * 0.4], 8), [mx, my + 0.2]], 10); }
    else { T.pt(mx, my, 13); T.pt(mx - 1, my - 1 + b, 9); T.pt(mx + 1, my - 1 + b, 9); } }
  [0, 1, 2].forEach((i) => { const X = 16 + i * 32 + (i ? 0 : 2); petitAuCentre(T, X, 45, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, X, 51, String(v[i]), 3, grisNombre(actif, i)); });
  petit(T, 92, 59, 'MIN', grisMot(actif, 2));
}

/** La pieuvre cachée : elle arrive par la gauche, grimpe au réverbère, et suit des yeux le papillon de nuit. */
export function cachette(T, _, t, vie) {
  if (!vie) return;
  const p = pas(t), a = (p / 16) * TOUR;
  if (vie < 0.5) { mini(T, mel(-8, 8, vie * 2), 41, { pose: 'marche', temps: vie * 8 }); return; }
  mini(T, 18, mel(41, 35, vie * 2 - 1), { pose: 'monte', temps: p / 4, du: Math.cos(a) * 0.6 + 0.3, dv: -Math.sin(a * 2) * 0.4 });
}
