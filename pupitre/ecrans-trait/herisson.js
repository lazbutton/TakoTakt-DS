// DISTORTION : un hérisson, qui marche sur le nom de l'effet. Le gain le hérisse, puis il rentre la tête et les pattes :
// à fond, c'est une boule. La sorte est celle de ses piquants : des vagues, des pointes, des poils, tous redressés à la
// verticale. Le ton les allonge du côté de la tête (l'aigu) ou de la queue (le grave), la part les éclaire.
// Il se hérisse un peu plus à chaque coup.
import { bezier, borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';
import { bras, regard, souple, tete } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · DISTORTION', figure: 'un hérisson',
  molettes: [
    { nom: 'TYPE', choix: ['SOFT', 'HARD', 'FUZZ', 'RECT'], app: 'distorsion.genre (SOFT, HARD, FUZZ, RECTIFY)', clic: 'revient à SOFT' },
    { nom: 'GAIN', de: 0, a: 48, app: 'distorsion.gain, en dB', clic: 'revient à +12' },
    { nom: 'TONE', de: -100, a: 100, app: 'distorsion.ton', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'distorsion.melange', clic: 'éteint l’effet, le rallume' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'force', quoi: 'le niveau de la piste, de 0 à 1 (il se hérisse)', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (il marche au pas)', quand: 'message position' },
  ],
  repos: { v: [1, 24, 25, 100], t: secondes(8.4) },
  tourne: { actif: 1, v: [1, 48, 25, 100], t: secondes(8.4) },
  boucle: 16,
};

export function dessiner(T, { v, actif, force }, t) {
  const [type, gain, ton, mix] = v, repos = actif < 0, part = (...q) => (repos || q.includes(actif) ? 1 : 0.42), f = force ?? niveau(4, t), g = gain / 48;
  // du promeneur (k = 0) à la boule (k = 1)
  const k = lisse((g - 0.55) / 0.42), C = [mel(29, 33, k), mel(39, 33, k)], rx = mel(19, 9, k), haut = mel(14, 9, k), bas = mel(7, 9, k);
  const P = (a) => [C[0] + Math.sin(a * TOUR) * rx, C[1] - Math.cos(a * TOUR) * (Math.cos(a * TOUR) > 0 ? haut : bas)];
  const corps = 13 * part(1), piquants = mel(5, 15, mix / 100) * part(0, 1, 2, 3), queue = mel(-0.31, -0.5, k), front = mel(0.17, 0.5, k);
  // les pattes, qui marchent au pas ; la tête, qui rentre
  const p = pas(t) / 4; if (k < 0.4) [-11, -6, 8, 13].forEach((x, i) => { const y = 49 - grille(1.4 * Math.max(0, Math.sin((p + [0, 0.5, 0.5, 0][i]) * TOUR))), X = C[0] + x; if (T.hd) { const h = x > 10 ? C[1] + 6.9 : C[1] + bas * Math.sqrt(1 - (x / rx) ** 2); T.trait([[X, h], ...bezier([X, y - 1.3], [X - 0.1, y - 0.2], [X + 0.3, y], [X + 1.8, y], 8)], corps * (1 - k * 2.5)); return; } T.trait([[X, C[1] + 7], [X, y], [X + 1, y]], corps * (1 - k * 2.5)); });
  const X = C[0] - 24 * k, Y = C[1], bout = X + 33;
  if (k < 0.75 && T.hd) { // le front part de dessous les piquants, le menton prolonge le ventre, la truffe est ronde
    const f = P(0.1), m = [C[0] + 4, C[1] + bas * Math.sqrt(1 - (4 / rx) ** 2)];
    T.trait([...bezier(f, [mel(f[0], X + 22, 0.35), f[1] + 0.6], [X + 24.5, Y - 1.6], [bout - 0.6, Y + 0.9], 28), ...bezier([bout + 0.3, Y + 2], [bout - 0.4, Y + 5.6], [X + 27, Y + 6.9], m, 28)], corps);
    T.trait([[bout, Y + 1.5]], 15 * part(1), { e: 2.7 }); T.trait([[X + 22.5, Y - 2.5]], 15 * part(1), { e: 2.5 });
  } else if (k < 0.75) {
    T.trait([[X + 12, Y - 11], ...bezier([X + 14, Y - 10], [X + 22, Y - 9], [X + 25, Y - 1], [bout, Y + 1], 14), [bout, Y + 3], ...bezier([bout - 1, Y + 4], [X + 29, Y + 7], [X + 24, Y + 7], [X + 12, Y + 7], 14)], corps);
    T.trait([[bout, Y + 1], [bout, Y + 3]], 15 * part(1)); T.trait([[bout + 1, Y + 1], [bout + 1, Y + 2]], 15 * part(1));
    for (const [x, y] of [[22, -3], [23, -3], [22, -2], [23, -2]]) T.pt(X + x, Y + y, 15 * part(1));
  }
  // le dos : ses places, à égale distance l'une de l'autre
  const coque = [], long0 = [0]; for (let i = 0; i <= 120; i++) { coque.push(P(mel(queue, front, i / 120))); if (i) long0.push(long0[i - 1] + Math.hypot(coque[i][0] - coque[i - 1][0], coque[i][1] - coque[i - 1][1])); }
  const angle = (u) => { const d = u * long0[120]; let i = 1; while (i < 120 && long0[i] < d) i++; return mel(queue, front, (i - 1 + (d - long0[i - 1]) / (long0[i] - long0[i - 1])) / 120); };
  T.cacher(T.hd ? Array.from({ length: 80 }, (_, i) => P(i / 80)) : coque);
  const ventre = []; for (let i = 0; i <= 60; i++) ventre.push(P(mel(front, 1 + queue, i / 60)));
  T.trait(ventre, corps);
  // les piquants : longs du côté du ton, un peu plus à chaque coup
  const l0 = mel(1.6, mel(9, 5.6, k), borne(g / 0.7)) * mel(0.85, 1.12, f), long = (u) => l0 * (1 + (ton / 100) * 0.75 * Math.sin((u - 0.5) * Math.PI));
  const pointe = (q, l) => { const [x, y] = P(q), c = Math.cos(q * TOUR); if (y - c * l < 18) l = (y - 18) / c; return [x + Math.sin(q * TOUR) * l, y - Math.cos(q * TOUR) * l]; };
  if (type === 2) { // des poils, drus et inégaux
    T.trait(coque, piquants * 0.55);
    for (let i = 0; i <= 26; i++) { const u = i / 26, q = angle(u), l = long(u) * mel(0.4, 1.2, hasard(i, 4)); if (l > 1.2) T.trait([P(q), pointe(q + 0.02 * (hasard(i, 8) - 0.5), l)], piquants); }
  } else if (type === 3) { // tous redressés, à la verticale
    T.trait(coque, piquants * 0.55);
    const x0 = grille(C[0] - rx), x1 = grille(C[0] + rx * Math.sin(Math.min(0.25, front) * TOUR)); for (let x = x0; x <= x1; x += 3) { const y = C[1] - haut * Math.sqrt(Math.max(0, 1 - ((x - C[0]) / rx) ** 2)); T.trait([[x, grille(y)], [x, Math.max(18, grille(y - long((x - x0) / (x1 - x0))))]], piquants); }
  } else {
    const L = [], N = type === 1 ? 11 : 9;
    for (let i = 0; i < N; i++) {
      const l = long((i + 0.5) / N);
      if (type === 1) L.push(P(angle(i / N)), pointe(angle((i + 0.5) / N), l)); else for (let j = 0; j < 12; j++) L.push(pointe(angle((i + j / 12) / N), l * 0.36 * (1 - Math.cos((j / 12) * TOUR))));
    }
    L.push(P(front)); if (T.hd) T.cacher([...L, C]); T.trait(L, piquants);
  }

  petitAuCentre(T, 16, 1, 'TYPE', grisMot(actif, 0)); finAuCentre(T, 16, 8, FICHE.molettes[0].choix[type], 2, grisNombre(actif, 0));
  petitAuCentre(T, 48, 1, 'GAIN', grisMot(actif, 1)); finAuCentre(T, 48, 8, (gain > 0 ? '+' : '') + Math.round(gain), 2, grisNombre(actif, 1));
  petitAuCentre(T, 80, 21, 'TONE', grisMot(actif, 2)); finAuCentre(T, 80, 28, (ton > 0 ? '+' : '') + Math.round(ton), 2, grisNombre(actif, 2));
  petitAuCentre(T, 112, 21, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 28, String(Math.round(mix)), 2, grisNombre(actif, 3));
  fin(T, 1, 51, 'DISTORTION', 3, repos ? 15 : 6);
}

/** La pieuvre cachée : de loin, elle voudrait le caresser. Son bras s'allonge par-dessus le nom, touche au premier temps, se pique et se retire. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const p = (pas(t) + 8) % 16, k = lisse((v[1] / 48 - 0.55) / 0.42), but = [mel(65, 50, k), mel(41, 38, k)], va = (p < 1 ? 1 : p < 3 ? 1 - lisse((p - 1) / 2) : lisse((p - 6) / 9.5)) * lisse((vie - 0.7) / 0.3), haut = lisse(va * 2.6), loin = lisse((va - 0.15) / 0.85), aie = p > 1 && p < 5 ? Math.sin(((p - 1) / 4) * Math.PI) : 0, bas = 22 * (1 - lisse(vie));
  const C = { x: 107 - 3 * va + 2 * aie, y: 56 - 2 * aie + bas, r: 4.8, rot: 0.03 * aie - 0.03 * va }, H = [C.x - 5.5, C.y + 2.4], m = [mel(C.x - 9, but[0], loin), mel(C.y - 3, mel(43, but[1], loin), haut)], g = souple([[C.x - 1.3, C.y], [C.x - 2.6, 62.5 + bas], [C.x - 4.4, C.y + 2.2], H, [mel(C.x - 8.5, 94, haut), mel(C.y + 1, 48, haut)], [mel(C.x - 9, mel(93, 84, loin), haut), mel(C.y - 1, 42.5, haut)], m]);
  const h = tete(C); T.cacher(h); T.trait([...g.reverse(), ...h, ...bras(C, 1, { sol: 62.5 + bas, ...(aie > 0.1 ? { main: [C.x + 10, C.y - 6], coude: 1 } : {}) })], 15); regard(T, C, aie > 0.2 ? 'clos' : 'ouverts', { du: -1.8, dv: 1 });
}
