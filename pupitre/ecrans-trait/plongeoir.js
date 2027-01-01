// AVANT LE DROP : quatre mesures, un plongeoir. Le plongeur avance d'un pas par mesure et rebondit sur les temps, de plus
// en plus haut ; à la dernière, il s'élance sur le troisième temps, reste en l'air, et touche l'eau au premier temps du drop.
import { bezier, borne, grille, lisse, mel, sur } from './toile.js';
import { finAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · BEFORE THE DROP', figure: 'un plongeur au bout de sa planche',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'reste', quoi: 'les mesures avant le drop, celle qui joue comprise : 4, 3, 2, 1 (sans lui, compté d’après t)', quand: 'à chaque mesure' },
    { cle: 't', quoi: 'la position du morceau, 0 au début de ces quatre mesures (les pas, les rebonds, le saut)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], t: secondes(60.3) }, tourne: { t: secondes(38.2) }, boucle: 64,
};
const PLANCHE = 30, EAU = 61, BOUT = 61, APPUI = 22, PLACES = [16, 29, 42, 57], ELAN = [0.8, 1.8, 3, 5.4], SAUT = 8.8;

/** En haute définition, un membre souple : de `a` à `b`, son coude ou son genou en `k`, arrondi. */
export function membre(a, k, b) { const e = (p, q, u) => [mel(p[0], q[0], u), mel(p[1], q[1], u)]; return [a, ...bezier(e(a, k, 0.45), e(a, k, 0.9), e(k, b, 0.1), e(k, b, 0.55), 12), b]; }
/** Le coude d'un membre de deux fois `l`, tendu de `a` à `b` ; `s` : de quel côté il plie. */
export function coude(a, b, l, s = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01, h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)); return [(a[0] + b[0]) / 2 + (dy / d) * h * s, (a[1] + b[1]) / 2 - (dx / d) * h * s]; }
/** Le plongeur, de profil : la hanche en (x, y), penché de `rot` tours ; `plie` : ses genoux ; les angles des jambes et des bras, en tours. */
function plongeur(T, x, y, { rot = 0, plie = 0, jambes = [0, 0], bras = [0.45, 0.55], long = 5.5, mains = 0, n = 15 }) {
  const c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI), M = ([u, w]) => [x + u * c - w * s, y + u * s + w * c];
  if (T.hd) {
    // les mêmes gestes, en courbes : des genoux et des coudes ronds, un cou, la pointe des pieds
    const debout = Math.abs(rot) < 0.02;
    for (const j of jambes) { const q = j * (1 - 0.8 * plie), g = sur(0, 0, 3.7, 0.5 - q - plie * 0.17), p = sur(...g, 3.7, 0.5 - q + plie * 0.17), P = membre([0, 0], g, p); T.trait((debout ? [...P, [p[0] + 1.3, p[1] + 0.1]] : [...P, sur(...p, 1.2, 0.5 - q)]).map(M), n); }
    T.trait(debout ? [[0, 0], [0, -6.8]].map(M) : bezier([0, 0], [0.45, -2.2], [0.45, -4.6], [0, -6.8], 8).map(M), n); if (mains) T.trait([[0, -11.2], [0, -11.2 - mains]].map(M), n);
    for (const b of bras) { const e = sur(0, -5.6, long, b), i = b % 1 > 0.5 || b < 0 ? -1 : 1; T.trait(membre([0, -5.6], [e[0] * 0.5 + i * 0.5, -5.6 + (e[1] + 5.6) * 0.5 + 0.5], e).map(M), n); }
    T.rond(...M([0, -9]), 2.1, n); return;
  }
  for (const j of jambes) { const g = sur(0, 0, 3.6, 0.5 - j - plie * 0.17), p = sur(...g, 3.6, 0.5 - j + plie * 0.17); T.trait([[0, 0], g, p].map(M), n); }
  T.trait([[0, 0], [0, -6]].map(M), n);
  for (const b of bras) T.trait([[0, -5.5], sur(0, -5.5, long, b)].map(M), n);
  if (mains) T.trait([[0, -11], [0, -11 - mains]].map(M), n);
  const t = M([0, -9]); T.rond(rot ? t[0] : grille(t[0]), t[1], 2, n);
}

export function dessiner(T, { reste }, t) {
  const p = ((pas(t) % 64) + 64) % 64, m = reste ? 4 - borne(reste, 1, 4) : Math.floor(p / 16), b = p % 16, vole = m === 3 && b > SAUT;
  // l'écart au temps le plus proche, en temps ; la planche plie quand il retombe
  const u = b / 4 - Math.round(b / 4), rang = Math.round(b / 4), force = rang ? ELAN[m] * (m === 3 && rang > 1 ? 1.2 : 1) : ELAN[m - 1] ?? 0;
  const creux = vole ? 0 : Math.abs(u) < 0.22 ? force * Math.cos((u / 0.22) * Math.PI / 2) : 0, x = mel(PLACES[m - 1] ?? 5, PLACES[m], lisse(b / 3.6));
  const part = (q) => borne((q - APPUI) / (BOUT - APPUI)) ** 2, poids = vole ? 0 : 2.2 * part(x);
  const tremble = vole ? -5 * Math.exp(-(b - SAUT) * 0.42) * Math.cos((b - SAUT) * 2.1) : 0, planche = (q) => PLANCHE + part(q) * (poids + (creux / Math.max(0.35, part(x) ** 0.5)) + tremble);
  // la tour, son échelle, l'eau
  T.trait([[4, PLANCHE + 2], [4, EAU - 2]], 6); T.trait([[14, PLANCHE + 2], [14, EAU - 2]], 6); for (let y = PLANCHE + 6; y < EAU - 2; y += 5) T.trait([[4, y], [14, y]], 4);
  const E = []; for (let q = T.hd ? -1 : 0; q <= (T.hd ? 129 : 127); q++) E.push([q, EAU + 0.9 * Math.sin(q * 0.196 + p * 0.39)]); T.trait(E, 7);
  // la planche
  T.trait([[APPUI, PLANCHE + 2], [APPUI, PLANCHE + 4]], 9); T.trait([[14, PLANCHE + 4], [APPUI, PLANCHE + 4]], 6);
  T.trait(Array.from({ length: BOUT + 1 }, (_, q) => [q || !T.hd ? q : -1, planche(q)]), 15);
  if (!vole) {
    const haut = rang === 0 && u >= 0 || b < 3.2 ? 0 : Math.abs(u) < 0.22 ? 0 : (ELAN[m] * (m === 3 ? 1.5 : 1.25)) * (1 - ((Math.abs(b / 4 - Math.floor(b / 4) - 0.5)) / 0.28) ** 2), marche = b < 3.6 ? Math.sin((b / 3.6) * Math.PI) : 0;
    const plie = borne(creux / 5.5 + (marche ? 0 : 0.06)), jambe = 7.2 * Math.cos(plie * 0.17 * 2 * Math.PI) * Math.cos(marche * 0.09 * 2 * Math.PI);
    const leve = m === 3 && b > 3.2 ? 0.3 * borne(haut / 6) : 0.1 * borne(haut / 4);
    plongeur(T, x, planche(x) - 1 - haut - jambe, { plie, jambes: marche ? [marche * 0.09, -marche * 0.09] : [0.05, -0.05], bras: marche ? [0.5 - marche * 0.12, 0.5 + marche * 0.12] : [0.42 - leve, 0.58 + leve] });
  } else {
    // le saut de l'ange : il monte, s'étend, bascule, et pointe vers l'eau
    const w = (q) => { const k = (q - SAUT) / (16 - SAUT); return [mel(PLACES[3], 80, k), 22 - 58.5 * k + 85.5 * k * k]; }, k = (b - SAUT) / (16 - SAUT), ouvre = lisse(k / 0.22) * (1 - lisse((k - 0.62) / 0.16));
    for (let q = SAUT + 0.5; q < b - (T.hd ? 2.1 : 1.4); q += 0.55) T.pt(...w(q), 6);
    const rot = 0.2 * lisse(k / 0.3) + 0.09 * borne((k - 0.3) / 0.35) + 0.21 * lisse((k - 0.6) / 0.25);
    plongeur(T, ...w(b).map((q) => grille(q)), { rot, jambes: [0.03 * ouvre], bras: k < 0.3 ? [mel(0.12, 0.27, ouvre), mel(-0.12, -0.27, ouvre)] : ouvre > 0.6 ? [mel(0.06, 0.27, ouvre), mel(-0.06, -0.27, ouvre)] : [], long: mel(5.5, 7.5, ouvre), mains: k > 0.5 && ouvre <= 0.6 ? 4 : 0 });
  }
  finAuCentre(T, 110, 1, String(4 - m), 14, grille(mel(11, 15, Math.exp(-(b % 4) * 0.5))));
}
