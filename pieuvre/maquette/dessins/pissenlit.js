// GRAINS : un pissenlit, et le vent qui emporte ses graines. Chaque graine est un grain de son : leur taille, combien il
// en part, comme elles se dispersent, et si elles montent ou retombent.
import { arc, bezier, borne, grille, hasard, mel, sur, TOUR } from './toile.js';
import { finADroite, finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from './lettres.js';
import { note, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'EFFECT · GRAINS', figure: 'un pissenlit au vent',
  molettes: [
    { nom: 'SIZE', de: 5, a: 1000, app: 'la durée d’un grain, en ms (exponentielle)', clic: 'revient à 80 ms' },
    { nom: 'DENSITY', de: 1, a: 200, app: 'le nombre de grains par seconde (exponentiel)', clic: 'revient à 20' },
    { nom: 'SPRAY', de: 0, a: 100, app: 'la dispersion des grains', clic: 'revient à 0' },
    { nom: 'PITCH', de: -24, a: 24, app: 'la hauteur des grains, en demi-tons', clic: 'revient à 0' },
  ],
  donnees: [{ cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' }, { cle: 't', quoi: 'la position du morceau (les graines), les notes de la piste (la tige plie)', quand: 'messages position et note_jouee' }],
  repos: { v: [240, 30, 55, 5], piste: 'MELODY', t: secondes(5) },
  tourne: { actif: 1, v: [240, 160, 55, 5] },
  boucle: 32,
};

/** Une graine et son parachute, sur la grille pour rester nette : `r`, de 0 (un point) à 4. */
function graine(T, x, y, r, n) {
  if (T.hd) { // cinq soies en ombelle, un fil un peu courbe, et la graine au bout
    if (r < 0.5) { T.pt(x, y, n); return; } const l = r * 1.35, p = 0.03 * Math.sin(x * 0.21), P = (a, d) => [x + Math.sin((a + p) * TOUR) * d, y - Math.cos((a + p) * TOUR) * d], b = P(0.5, r + 1.4);
    T.trait(bezier([x, y], P(0.47, r * 0.4), P(0.46, r * 0.9), b), n * 0.6); T.trait([b, P(0.5, r + 2.1)], n, { e: 1.7 }); for (const a of r > 1.4 ? [-0.17, -0.085, 0, 0.085, 0.17] : [-0.13, 0, 0.13]) T.trait([[x, y], P(a, l)], n, { e: 0.8 }); return;
  }
  x = grille(x); y = grille(y); if (!r) { T.pt(x, y, n); return; }
  T.trait([[x, y], [x, y + r + 1]], n * 0.6); T.pt(x, y + r + 1, n); for (const z of [-1, 1]) T.trait([[x, y], [x + z * r, y - r]], n);
  if (r > 1) T.trait([[x, y], [x, y - r - 1]], n * 0.8);
}

export function dessiner(T, { v, actif, piste }, t) {
  const libre = actif < 0, k = pas(t) / 32, q = note(piste, t), taille = borne(Math.log(v[0] / 5) / Math.log(200)), dens = borne(Math.log(v[1]) / Math.log(200)), spray = v[2] / 100, pitch = v[3] / 24;
  const n = libre ? 1 : 0.5, plie = 1.6 * q.f * Math.exp(-q.age * 0.6), C = [32 + plie, 17], N = Math.round(mel(2, 12, dens)), r = grille(mel(0, 4, taille));
  // la tige, et le cœur ; il reste d'autant moins de graines qu'il en part
  if (T.hd) { T.trait(bezier([34, 64], [34, 44], [33.8 + plie * 0.3, 30], C), 9 * n); T.cacher(arc(...C, 2)); } else T.trait([[34, 63], [34, 36], [33.3 + plie * 0.4, 27], C], 9 * n);
  T.trait(arc(...C, 2), 15 * n);
  const tous = 18, reste = Math.round(mel(18, 8, dens ** 1.6));
  for (let i = 0; i < tous; i++) {
    const a = (i + 0.5) / tous, court = i % 2 ? 4 : 0; if (Math.abs(((a + 0.23) % 1) - 0.5) * 2 < 1 - reste / tous) { T.pt(...sur(...C, 4, a), 7 * n); continue; }
    if (T.hd) { const e = sur(...C, 12.6 - court, a); T.trait([sur(...C, 3.4, a), e], (court ? 4 : 6) * n, { e: 0.75 }); for (const z of [-1, 0, 1]) { const h = sur(...C, 15.2 - court - Math.abs(z) * 0.7, a + z * (court ? 0.036 : 0.027)); T.trait([e, h], 10 * n, { e: 0.7 }); T.trait([h, [h[0] + 0.01, h[1]]], 15 * n, { e: 1.1 }); } continue; }
    if (!court) T.trait([sur(...C, 4, a), sur(...C, 12, a)], 6 * n); for (const z of [-0.04, 0, 0.04]) T.pt(...sur(...C, 14.5 - court - (z ? 0.5 : 0), a + z), 14 * n);
  }
  // le vent, qui prend d'abord celles de son côté
  T.fenetre(40, 13, 127, 42);
  for (let i = 0; i < N; i++) {
    const u = (k + i / N) % 1, large = (((i * 0.382 + 0.2) % 1) - 0.5) * mel(2, 26, spray);
    graine(T, mel(49, 134, u), 26 + large * Math.min(1, u * 2.4 + 0.1) - pitch * 14 * u ** 1.2 + 1.3 * Math.sin((k * 3 + hasard(i, 6)) * TOUR), r, mel(15, 8, u) * Math.min(1, u * 14));
  }
  T.fenetre();
  const s = Math.round(v[3]); finADroite(T, 126, 1, 'GRAINS', 2, libre ? 15 : 7);
  [v[0] < 1000 ? String(Math.round(v[0])) : '1.0', String(Math.round(v[1])), String(Math.round(v[2])), s > 0 ? '+' + s : String(s)].forEach((z, i) => { const c = i === 1 ? 50 : 16 + 32 * i; petitAuCentre(T, c, 44, FICHE.molettes[i].nom, grisMot(actif, i)); const sec = !i && v[0] >= 1000, l = finAuCentre(T, c - (sec ? 3 : 0), 51, z, 3, grisNombre(actif, i)); if (sec) petit(T, c + Math.ceil(l / 2), 59, 'S', grisNombre(actif, i) * 0.6); });
}

/** La pieuvre cachée : elle se laisse glisser le long de la tige et la secoue à chaque note. C'est elle, le vent. */
export function cachette(T, { piste }, t, vie) {
  if (vie <= 0) return; const q = note(piste, t), force = q.f * Math.exp(-q.age * 0.6), x = 34 + 1.6 * force * Math.sin(q.age * 6);
  T.fenetre(34, 27, 50, 43); mini(T, x, mel(24, 42, vie), { pose: 'monte', r: 3.4, c: -1, temps: 0, n: 15, humeur: force > 0.45 ? 'clos' : 'ouverts', dv: -0.3, cache: false }); T.fenetre();
}
