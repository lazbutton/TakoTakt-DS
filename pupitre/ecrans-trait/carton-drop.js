// LA SCÈNE DROP, AVEC ELLE : elle saute en bombe, roulée en boule, et tombe en plein milieu du nom au deuxième kick. L'eau
// jaillit, les lettres volent, retombent et flottent ; elle ressort entre elles, et rebondit sur chaque kick.
import { borne, cadre, grille, hasard, lisse, mel } from './toile.js';
import { fin, largeurFin } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

/** Sans les points posés deux fois de suite, pour qu'une courbe passe sans accroc. */
const net = (P) => P.filter((q, i) => !i || Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) > 0.02);
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · DROP', figure: 'la pieuvre saute en bombe',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (le saut, puis les kicks)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'DROP', t: secondes(13.2) }, tourne: { t: secondes(6.2) }, boucle: 32,
};
const EAU = 50, COUP = 4, X = 64;
/** L'eau en x : la vague du choc qui s'en va des deux côtés, puis une houle qui bat sur les kicks. */
function eau(x, p, fine = false) {
  const d = Math.abs(x - X); let y = 0.8 * Math.sin(x * 0.16 + p * 0.39);
  for (let k = COUP; k <= p; k += 4) { const a = p - k, f = k === COUP ? 8 : 2.4; if (a < 10) y -= f * lisse(a / 0.8) * Math.exp(-a * 0.24) * (fine ? (Math.exp(-(((d - a * 9) / 8) ** 2)) + Math.exp(-(((d + a * 9) / 8) ** 2))) / (1 + Math.exp(-(((a * 18) / 8) ** 2))) : Math.exp(-(((d - a * 9) / 8) ** 2))); }
  if (p > COUP) y += 9 * Math.exp(-(p - COUP) * 0.8) * Math.exp(-((d / 13) ** 2));
  return EAU + y;
}
/** Roulée en boule : la tête, et ses bras serrés autour d'elle ; `a`, de combien elle a tourné. */
function boule(T, x, y, a) {
  const C = { x: x + 7 * Math.sin(a * 2 * Math.PI) * -1, y: y + 7 * Math.cos(a * 2 * Math.PI), r: 9, rot: a }, P = tete(C); T.cacher(P); T.trait(P, 15);
  for (const s of [-1, 1]) T.trait(souple([[s * 3, 0], [s * 8, -4], [s * 14.5, 3], [s * 15.5, 13], [s * 12.5, 20]].map(([u, v]) => place(C, u, v))), 15);
  regard(T, C, 'effort');
}
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, age = p - COUP, n = nom.length, moitie = Math.ceil(n / 2), G = nom.slice(0, moitie), D = nom.slice(moitie), TROU = 14;
  // les deux moitiés du nom ; elles la voient venir et s'écartent d'un bond, elle remontera entre les deux
  const R = [5, 4, 3, 2].find((q) => Math.max(largeurFin(G, q), largeurFin(D || 'I', q)) <= 62 - TROU) ?? 2, e = R <= 2 ? 2 : R <= 5 ? 3 : 4, lg = largeurFin(G, R), ld = D ? largeurFin(D, R) : 0, serre = Math.round(X - (lg + e + ld) / 2), k0 = borne((p - 0.9) / 1.3), ouvre = lisse(k0), bond = 4 * k0 * (1 - k0) * 4;
  const visible = age < 0;
  // l'eau
  const S = []; for (let x = T.hd ? -1 : 0; x <= (T.hd ? 129 : 127); x += 0.5) S.push([x, eau(x, p, T.hd)]);
  if (visible) { const k = p / COUP; T.trait(S, 15); boule(T, X, mel(-22, EAU - 8, k ** 1.6), k * 1.25 + 0.1); }
  else {
    // ce qu'elle jette en l'air : des gerbes, puis des gouttes
    if (age < 5) for (let i = 0; i < 9; i++) { const c = (i - 4) / 4, h = (25 + 13 * hasard(i, 4)) * (1 - 0.45 * Math.abs(c)), a = age / 5, x0 = X + c * (6 + age * 1.6), x1 = X + c * (12 + age * 5), top = EAU - h * Math.sin(Math.PI * Math.min(1, a * 0.9 + 0.12)), q = borne(a * 1.35 - 0.1); T.trait(souple([[mel(x0, x1, q), mel(EAU - 2, top, q)], [mel(x0, x1, mel(q, 1, 0.5)), mel(EAU, top, 0.8 * mel(q, 1, 0.6))], [x1, top]]).filter(([, y]) => y < EAU), mel(15, 8, a)); }
    for (let i = 0; i < 16; i++) { const vx = (hasard(i, 7) - 0.5) * 17, vy = 11 + hasard(i, 8) * 9, x = X + vx * age * 0.8, y = EAU - 4 - vy * age + 2.3 * age * age; if (y < EAU - 3) { if (T.hd) T.trait([[x, y], [x, y + 0.02]], 13, { e: i % 3 ? 1.1 : 1.6 }); else T.pt(x, y, 13); } }
    // elle ressort, un peu sonnée, et saute sur les kicks
    const sort = lisse((age - 4) / 3), b = p % 4, saute = p >= 12 ? Math.abs(Math.sin((b / 4) * Math.PI)) * 5 : 0;
    if (sort > 0) {
      const C = { x: X, y: EAU + mel(24, 3, sort) - saute, r: 9, rot: 0.02 * Math.sin((p / 8) * 2 * Math.PI) }, P = (T.hd ? souple(net(tete(C)), 3) : tete(C)).filter(([x, y]) => y < eau(x, p, T.hd) + (T.hd ? 0.1 : 0)); if (P.length) T.cacher(P); if (T.hd) { const a = P[0], b = P.at(-1); if (P.length) { T.trait([...S.filter(([x]) => x < a[0] - 0.2), a], 15); T.trait([b, ...S.filter(([x]) => x > b[0] + 0.2)], 15); } else T.trait(S, 15); } 
      if (P.length) T.trait(P, 15); if (sort > 0.7) regard(T, C, p < 12 ? 'etourdi' : 'rire');
      if (!T.hd) T.trait(S.filter(([x]) => { const w = P.filter(([, y]) => y > EAU - 5).map((q) => q[0]); return !w.length || x < Math.min(...w) || x > Math.max(...w); }).reduce((A, q) => { A.push(q); return A; }, []).filter(([x]) => x < X), 15);
      if (!T.hd) T.trait(S.filter(([x]) => { const w = P.filter(([, y]) => y > EAU - 5).map((q) => q[0]); return x > (w.length ? Math.max(...w) : X); }), 15);
    } else T.trait(S, 15);
  }
  // le nom : posé sur l'eau ; au choc, chaque lettre part en l'air, d'autant plus haut qu'elle est près, puis retombe et flotte
  const lettres = [...G].map((c, i) => [c, largeurFin(G.slice(0, i) + c, R) - largeurFin(c, R), 0]).concat([...D].map((c, i) => [c, largeurFin(D.slice(0, i) + c, R) - largeurFin(c, R), 1]));
  lettres.forEach(([c, x, droite], i) => {
    const w = largeurFin(c, R), ici = grille(droite ? mel(serre + lg + e, X + TROU, ouvre) + x : mel(serre, X - TROU + 1 - lg, ouvre) + x), d = Math.abs(ici + w / 2 - X), v = age - (d - TROU) * 0.018, vol = 6.2 - d * 0.016;
    const h = v > 0 && v < vol ? (4 * v * (vol - v) / vol ** 2) * (EAU - 4 * R - 5) * (0.85 + 0.3 * hasard(i, 3)) : visible ? bond : 0, bat = v >= vol ? 1.6 * Math.exp(-(p % 4) * 0.8) : 0;
    let bas = EAU; for (let q = ici; q <= ici + w; q += 2) bas = Math.min(bas, eau(q, p));
    const y = Math.max(1, grille(Math.min(bas, EAU) - 3 - 4 * R - h - bat)); T.cacher(T.hd ? cadre(ici - 0.4, y - 0.4, w + 0.8, 4 * R + 1.8) : cadre(ici - 1, y - 1, w + 2, 4 * R + 3)); fin(T, ici, y, c, R, 15);
  });
}
