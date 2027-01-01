// LA SCÈNE BREAK : tout s'arrête ; une seule plume descend en se balançant, et se pose sur le nom, sans bruit.
import { bezier, borne, lisse, mel } from './toile.js';
import { finAuCentre, largeurFin } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · BREAK', figure: 'une plume de duvet',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (la plume se balance, deux temps d’un bord à l’autre)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'BREAK', t: secondes(17.4) }, tourne: { t: secondes(30) }, boucle: 32,
};
const POSEE = 28;
/** La plume, couchée, sa hampe courbée vers le haut ; centrée en (x, y), penchée de `a` radians : des barbes, pas de contour. */
function plume(T, x, y, a) {
  const c = Math.cos(a), s = Math.sin(a), M = (P) => P.map(([u, w]) => [x + u * c - w * s, y + u * s + w * c]);
  const hampe = bezier([-23, -3], [-10, 3], [8, 2], [20, -5], 40), at = (k) => { if (!T.hd) return hampe[Math.round(k * 40)]; const i = Math.min(39, Math.floor(k * 40)), u = k * 40 - i; return [mel(hampe[i][0], hampe[i + 1][0], u), mel(hampe[i][1], hampe[i + 1][1], u)]; };
  // en haute définition, elle a plus de barbes, et du duvet à la naissance
  if (T.hd) { for (const cote of [-1, 1]) for (let i = 0; i < 17; i++) { const z = i / 16, k = 0.22 + z * 0.74, [u, w] = at(k), l = (cote < 0 ? 8.6 : 6.6) * Math.sin(Math.PI * (0.14 + 0.8 * z)) ** 0.7, avance = mel(0.6, 6.4, z); T.trait(M(bezier([u, w], [u + avance * 0.15, w + cote * l * 0.55], [u + avance * 0.45, w + cote * l * 0.9], [u + avance + 1, w + cote * l], 12)), (q) => mel(8, 13, q), { e: 0.8 }); } for (const [u, w, e, f] of [[-14.5, -0.4, -16.4, 2.6], [-13.6, -0.1, -14, 3.6], [-14.4, -0.5, -15.6, -4], [-13.4, -0.2, -13, -5]]) T.trait(M(bezier([u, w], [u, mel(w, f, 0.5)], [mel(u, e, 0.6), f], [e, f], 8)), 7, { e: 0.8 }); }
  else for (const cote of [-1, 1]) for (let i = 0; i < 10; i++) {
    const k = 0.24 + i * 0.076, [u, w] = at(k), l = (cote < 0 ? 8.5 : 6.5) * Math.sin(Math.PI * (0.17 + 0.78 * (i / 9))) ** 0.7, avance = mel(1, 6, i / 9);
    T.trait(M(bezier([u, w], [u + avance * 0.3, w + cote * l * 0.6], [u + avance * 0.6, w + cote * l * 0.85], [u + avance + 1, w + cote * l], 5)), (q) => mel(9, 13, q));
  }
  T.trait(M(T.hd ? [...hampe, [21.5, -5.9]] : hampe), 15);
}

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= 112) ?? 2, sol = 61 - 4 * r - 11;
  // un balancier qui descend : en haut à chaque bord, au plus vite et au plus bas au milieu ; il s'amortit en se posant
  const place = (q) => { q = Math.min(q, POSEE); const k = q / POSEE, f = (q / 8) * Math.PI + Math.PI / 2, A = 40 * (1 - k ** 3) ** 0.9, x = 64 + A * Math.sin(f), haut = A * 0.24 * Math.sin(f) ** 2; return [x, mel(13, sol, 1 - (1 - k) ** 1.25) - haut, f, A]; };
  const [x, y, f, A] = place(p);
  let vu = null; for (let q = p - 1.6, i = 0; q > 0 && i < (T.hd ? 15 : 24); q -= 0.6, i++) { const [a, b] = place(q); if (b > 1 && b < sol - 2 && Math.hypot(a - x, b - y) > 25 && !(T.hd && vu && Math.hypot(a - vu[0], b - vu[1]) < 2.4)) { T.pt(a, b, mel(7, 3, i / (T.hd ? 15 : 24))); vu = [a, b]; } }
  const penche = -Math.sin(f) * (A / 40) * 0.55 * 1, souffle = p > POSEE ? 0.03 * Math.sin(((p - POSEE) / 4) * 2 * Math.PI) : 0;
  plume(T, x, y, penche + souffle);
  finAuCentre(T, 64, 61 - 4 * r, nom, r, 15);
}
