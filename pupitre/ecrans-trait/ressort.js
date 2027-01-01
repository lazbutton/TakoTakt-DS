// VIBRATO : un poids au bout d'un ressort. Il monte et descend, et sa trace s'en va vers la droite : elle a la vitesse,
// la course et la forme du vibrato. La part de l'effet est la lumière de cette trace.
import { arc, borne, mel, TOUR } from './toile.js';
import { finADroite, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const FORMES = ['SINE', 'TRI', 'SQUARE', 'SAW', 'DOWN'];
export const FICHE = {
  titre: 'EFFECT · VIBRATO', figure: 'un poids au bout d’un ressort',
  molettes: [
    { nom: 'RATE', de: 0.01, a: 20, app: 'la vitesse, en Hz (exponentielle)', clic: 'revient à 5 Hz' },
    { nom: 'DEPTH', de: 0, a: 200, app: 'la profondeur, en centièmes de demi-ton', clic: 'revient à 0' },
    { nom: 'SHAPE', choix: FORMES, app: 'la forme', clic: 'revient à SINE' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'l’allume, l’éteint' },
  ],
  donnees: [{ cle: 't', quoi: 'la position du morceau (le poids oscille, ralenti : au plus trois fois par seconde)', quand: 'message position' }],
  repos: { v: [5.2, 120, 0, 80], t: secondes(5.3) },
  tourne: { actif: 1, v: [5.2, 190, 0, 80] },
  boucle: 32,
};
const X = 48, Y = 27;
const onde = (f, p) => { p = ((p % 1) + 1) % 1; return [Math.sin(p * TOUR), p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4, p < 0.5 ? 1 : -1, 2 * p - 1, 1 - 2 * p][f]; };

export function dessiner(T, { v, actif }, t) {
  const libre = actif < 0, f = Math.round(v[2]), k = pas(t) / 32;
  const vite = borne(Math.log(v[0] / 0.01) / Math.log(2000)), course = (v[1] / 200) * 11, tours = Math.max(1, Math.round(vite * 10)), long = mel(90, 9, vite ** 1.6), p = k * tours;
  const haut = (q) => Y - course * onde(f, q), y = haut(p);
  // la trace : ce que le poids vient de faire
  const pts = []; for (let x = X + 9; x <= 127; x += 0.5) pts.push([x, haut(p - (x - X - 9) / long)]);
  T.trait(pts, (u) => mel(15, 4, u) * mel(0.28, 1, v[3] / 100));
  // le ressort, accroché plus haut que l'écran : ses tours se serrent ou s'étirent ; et le poids
  const n = libre || actif === 1 ? 15 : 7, bas = y - 8, S = [], N = 5;
  for (let i = 0; i <= N * 24; i++) { const a = i / 24; S.push([X + 6 * Math.sin(a * TOUR) * (T.hd ? borne((N - a) * 2.4) : 1), mel(-18, T.hd ? y - 5 : bas, a / N)]); }
  S.push([X, y - 5]); T.trait(S, n * 0.75); T.cacher(arc(X, y, 6)); T.rond(X, y, 5, n); T.pt(X, y, n);
  // les textes : la vitesse à côté du ressort, le reste en bas
  const r = v[0] < 1 ? v[0].toFixed(2) : v[0] < 10 ? v[0].toFixed(1) : String(Math.round(v[0]));
  petitAuCentre(T, 16, 17, 'RATE', grisMot(actif, 0)); finAuCentre(T, 16, 24, r, 3, grisNombre(actif, 0));
  finADroite(T, 126, 1, 'VIBRATO', 2, libre ? 15 : 7);
  [[1, String(Math.round(v[1]))], [2, FORMES[f]], [3, String(Math.round(v[3]))]].forEach(([i, s]) => { petitAuCentre(T, 16 + 32 * i, 48, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + 32 * i, 55, s, 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle descend le long du ressort et s'assied sur le poids ; quand il replonge, elle reste un instant en l'air. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return; const f = Math.round(v[2]), vite = borne(Math.log(v[0] / 0.01) / Math.log(2000)), tours = Math.max(1, Math.round(vite * 10)), haut = (q) => Y - (v[1] / 200) * 11 * onde(f, (pas(t) / 32) * tours - q);
  const y = haut(0), saut = Math.max(0, y - Math.min(haut(0.07), haut(0.13))) * 0.7; T.fenetre(33, 0, 63, 46);
  const p = mel(-4, y - 5 - saut, vie); if (T.hd) { // le ressort se resserre au-dessus de sa tête, au lieu d'être coupé
    if (vie > 0.55) { const S = [], h = p - 12.6; T.cacher([[X - 8, -2], [X + 8, -2], [X + 8, y - 4.6], [X - 8, y - 4.6]]); T.rond(X, y, 5, 15); for (let i = 0; i <= 120; i++) { const a = i / 24; S.push([X + 6 * Math.sin(a * TOUR) * borne((5 - a) * 2.4), mel(-18, h, a / 5)]); } if (h > 0) T.trait(S, 11); }
  } else T.cacher([[X - 8, p - 13], [X + 8, p - 13], [X + 8, p - 1], [X - 8, p - 1]]); // le ressort s'arrête à sa tête
  mini(T, X, p, { pose: 'assise', r: 3.4, temps: pas(t) / 4, dv: saut > 1 ? 0.3 : 0 }); T.fenetre();
}
