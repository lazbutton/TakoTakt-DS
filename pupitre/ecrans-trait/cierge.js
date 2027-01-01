// EXCITER : un cierge magique, tenu en biais. La fréquence est l'endroit où il brûle : en bas dans les médiums, tout en
// haut dans l'air. La dose, la gerbe ; les harmoniques, son dessin (paires : des traits qui se répondent de part et
// d'autre ; impaires : des fourches ; toutes : les deux). L'air, les étincelles qui s'en échappent et montent.
// Il crépite au charley.
import { bezier, borne, grille, hasard, lisse, mel, sur, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { frappe, pas, secondes } from './musique.js';
import { pieuvre } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · EXCITER', figure: 'un cierge magique',
  molettes: [
    { nom: 'FREQ', de: 500, a: 16000, app: 'exciteur.frequence, en Hz (exponentiel)', clic: 'revient à 3 kHz' },
    { nom: 'AMOUNT', de: 0, a: 100, app: 'exciteur.quantite', clic: 'revient à 30' },
    { nom: 'HARM', choix: ['EVEN', 'ODD', 'ALL'], app: 'exciteur.harmoniques', clic: 'revient à EVEN' },
    { nom: 'AIR', de: 0, a: 12, app: 'exciteur.air, en dB', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'eclat', quoi: 'le niveau de l’aigu de la piste, au-dessus de la fréquence choisie, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (les étincelles se renouvellent)', quand: 'message position' },
  ],
  repos: { v: [3600, 62, 2, 7], t: secondes(10.1) },
  tourne: { actif: 0, v: [9500, 62, 2, 7], t: secondes(10.1) },
  boucle: 32,
};
// la tige, un peu cintrée ; les places des textes, où aucune étincelle ne va
const TIGE = bezier([42, 66], [60, 52], [96, 30], [116, -2], 60);
const TEXTES = [[0, 0, 70, 15], [0, 16, 32, 36], [33, 16, 63, 36], [66, 45, 94, 64], [97, 45, 127, 64]];
const libre = (x, y) => TEXTES.every(([a, b, c, d]) => x < a - 1 || x > c + 1 || y < b - 1 || y > d + 1);
const place = (u) => { const f = borne(u) * 60, i = Math.min(59, Math.floor(f)), k = f - i; return [mel(TIGE[i][0], TIGE[i + 1][0], k), mel(TIGE[i][1], TIGE[i + 1][1], k)]; };
/** Un trait qui s'arrête avant un texte. */
function rayon(T, a, b, n) { const pts = []; for (let i = 0; i <= 20; i++) { const q = [mel(a[0], b[0], i / 20), mel(a[1], b[1], i / 20)]; if (!libre(...q)) break; pts.push(q); } if (pts.length > (T.hd ? 14 : 1)) T.trait(pts, n); }

export function dessiner(T, { v, actif, eclat }, t) {
  const p = pas(t), [hz, dose, harm, air] = v, repos = actif < 0, part = (i) => (repos || actif === i ? 1 : 0.42);
  const u = mel(0.18, 0.86, Math.log(hz / 500) / Math.log(32)), F = place(u), c = frappe(2, t), feu = eclat ?? borne(0.35 + 0.65 * Math.exp(-c.age * 0.6));
  // ce qui est brûlé : un fil nu ; ce qui reste : la tige enrobée
  const haut = [], bas = []; for (let i = 0; i <= 60; i++) (i / 60 > u ? haut : bas).push(TIGE[i]);
  T.trait([F, ...haut], 4 * (part(0) === 1 ? 1 : 0.8)); T.trait([...bas, F], 13 * part(0), { e: 1 });
  // la gerbe : des rayons droits, des fourches, ou les deux ; leur longueur change deux fois par pas
  const R = mel(5, 22, dose / 100) * mel(0.78, 1.08, feu), g = 15 * Math.max(part(1), part(2)), graine = Math.floor(p * 2) % 64, N = [8, 7, 12][harm], biais = place(u + 0.02), tige = Math.atan2(biais[0] - F[0], F[1] - biais[1]) / TOUR;
  if (dose > 0) for (let i = 0; i < N; i++) {
    const a = i / N + [(graine % 2) / 16, 0.02 + (graine % 2) / 14, 0.02 + (graine % 2) / 12][harm], pres = Math.abs(((a - tige + 0.25) % 0.5) - 0.25) < 0.045, droit = harm === 0 || (harm === 2 && i % 2 === 0), h = hasard((harm === 0 ? i % 4 : i) + graine, 3), r = R * mel(0.68, 1, h), r0 = harm === 2 && !droit ? R * (T.hd ? 0.27 : 0.4) : 2.5 + R * 0.16;
    if (pres) continue;
    if (T.hd && !droit) { // une fourche entière, plus courte s'il le faut, ou un simple trait
      let q = r; const tient = () => [-1, 0, 1].every((s) => libre(...sur(...F, q * 0.98, a + s * 0.045))); while (!tient() && q > R * 0.5) q *= 0.94;
      const m = sur(...F, q * 0.62, a); if (!tient()) { rayon(T, sur(...F, r0, a), m, g); continue; }
      T.trait([sur(...F, Math.min(r0, q * 0.35), a), m], g); T.trait([sur(...F, q * 0.98, a - 0.045), m, sur(...F, q * 0.98, a + 0.045)], g); continue;
    }
    if (droit) { rayon(T, sur(...F, r0, a), sur(...F, r * 0.7, a), g); const q = sur(...F, r, a); if (harm === 0 && libre(...q)) T.pt(...q, g); }
    else { const m = sur(...F, r * 0.62, a); rayon(T, sur(...F, r0, a), m, g); for (const s of [-1, 1]) rayon(T, m, sur(...F, r * 0.98, a + s * 0.045), g); }
  }
  if (T.hd) T.trait([F], 15 * Math.max(part(0), part(1)), { e: 3.1 }); else T.rond(...F, 1, 15 * Math.max(part(0), part(1)));
  // l'air : des points qui montent, de plus en plus haut
  const M = Math.round(air * 4);
  for (let i = 0; i < M; i++) {
    const vie = (hasard(i, 1) + p / 16 * (1 + (i % 2))) % 1, x = F[0] + (hasard(i, 2) - 0.5) * mel(14, 64, vie) + 2 * Math.sin((vie * 2 + i * 0.3) * TOUR), y = F[1] - 6 - vie * mel(10, 46, air / 12);
    if (libre(x, y) && Math.hypot(x - F[0], y - F[1]) > R * 0.8) { const g = mel(15, 6, vie) * part(3); if (T.hd) T.trait([[x, y]], g, { e: mel(1.5, 0.9, vie) }); else T.pt(x, y, g); }
  }
  fin(T, 1, 1, 'EXCITER', 3, repos ? 15 : 6);
  const k = hz >= 1000, mot = k ? (hz / 1000).toFixed(hz >= 9950 ? 0 : 1) : String(Math.round(hz)), l = largeurFin(mot, 2);
  petitAuCentre(T, 16, 19, 'FREQ', grisMot(actif, 0)); const x0 = grille(16 - (l + (k ? 6 : 0) - 1) / 2); fin(T, x0, 26, mot, 2, grisNombre(actif, 0)); if (k) petit(T, x0 + l + 2, 30, 'K', grisMot(actif, 0));
  petitAuCentre(T, 48, 19, 'AMOUNT', grisMot(actif, 1)); finAuCentre(T, 48, 26, String(Math.round(dose)), 2, grisNombre(actif, 1));
  petitAuCentre(T, 80, 48, 'HARM', grisMot(actif, 2)); finAuCentre(T, 80, 55, FICHE.molettes[2].choix[harm], 2, grisNombre(actif, 2));
  petitAuCentre(T, 112, 48, 'AIR', grisMot(actif, 3)); finAuCentre(T, 112, 55, (air > 0 ? '+' : '') + Math.round(air), 2, grisNombre(actif, 3));
}

/** La pieuvre cachée : c'est elle qui tient le cierge. Elle suit le feu des yeux ; s'il descend trop près, elle se recule et ferme les yeux. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const m = lisse(vie), u = mel(0.18, 0.86, Math.log(v[0] / 500) / Math.log(32)), F = place(u), peur = borne((0.36 - u) / 0.15), p = pas(t), y = 55 + 18 * (1 - m) - 0.7 * Math.max(0, Math.sin((p / 4) * TOUR));
  const C = { x: 27 - 5 * peur, y, r: 4.6, rot: -0.06 * peur + 0.012 * Math.sin((p / 8) * TOUR) };
  pieuvre(T, C, { sol: 62 + 18 * (1 - m), g: {}, d: { main: [49, 59.5 + 18 * (1 - m)], coude: 3 }, humeur: peur > 0.4 || p % 16 > 15 ? 'clos' : 'ouverts', du: Math.sign(F[0] - C.x) * 1.8, dv: mel(1, 3.4, borne((50 - F[1]) / 40)), cache: true });
}
