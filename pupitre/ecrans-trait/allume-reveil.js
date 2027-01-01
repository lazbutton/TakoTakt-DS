// L'ALLUMAGE, d'une autre façon : elle dort sur la ligne. Un réveil sonne à l'autre bout ; elle sursaute, allonge un bras et
// l'éteint d'une tape. La voilà debout. Gravé dans la carte : moins de deux secondes.
import { arc, bezier, borne, grille, lisse, mel, sur } from './toile.js';
import { petit } from './lettres.js';
import { joindre, souple, yeux } from './poulpe.js';
import { DROITE, DUREE, GAUCHE, LOGO, moment, nom, repasse } from './allume-encre.js';
import { tete } from './poulpe.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 50, R = [101, 38];
export const FICHE = {
  titre: 'À L’ALLUMAGE · ALARM', figure: 'elle dort, un réveil sonne, une tape',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(5.4) }, tourne: { t: secondes(9.1) }, boucle: DUREE,
};
const DORT = 6, TAPE = 9;
export function dessiner(T, _, t) {
  const p = moment(t), sonne = p > 3.2 && p < TAPE, saut = p - DORT;
  // endormie, c'est une bosse sur la ligne, qui respire ; réveillée, elle a son cou et sa tête, d'un coup
  const k = saut < 0 ? 0 : 1 - Math.exp(-saut * 1.5) * Math.cos(saut * 2.1), souffle = saut < 0 ? 0.9 * Math.sin(p * 1.5) : 0, fin1 = p >= 15 ? 1 : lisse((p - 11.2) / 3);
  const haut = saut > 0 && saut < 3 ? 4 * Math.sin(borne(saut / 3) * Math.PI) : 0, C = { ...LOGO, y: LOGO.y - haut }, V = tete(C, T.hd ? 30 : 12), leve = (v) => (T.hd ? haut * lisse((51 - v) / 9) : haut * (v < 44)), n = V.length - 1;
  const D = V.map(([x, y], i) => { const u = (i / n) * 2 - 1, a = u * 1.75; return [mel(24 + Math.sin(a) * 16, x, k), mel(Math.min(SOL, SOL - 3 - Math.cos(a) * (11 + souffle)), y, k)]; });
  // ses bras : la ligne même, d'un bord à l'autre ; puis les siens
  const plat = (c) => [[24 + c * 15.7, SOL], [24 + c * 17.5, SOL], [24 + c * 21, SOL - 3.5], [24 + c * 25, SOL], [24 + c * 27, SOL], [24 + c * 40, SOL], [24 + c * 110, SOL]];
  const e = lisse((p - 7.4) / 1.4) * (1 - lisse((p - 10) / 1.6)), arme = borne((p - 8) / 1), tape = arme ** 3; // il se lève au-dessus du réveil, et tombe
  const debout = (c) => { const x = 24 + c * 3, y = C.y; if (c < 0 || e <= 0.02) return (c < 0 ? GAUCHE : DROITE).map(([u, v]) => [u, v - leve(v)]); const m = [mel(45, R[0] - 1, e), mel(41, mel(8, 24, tape), e)]; return souple([[x, y], [30, 52], [34, 40 - haut], [40, 44], [mel(42, 62, e), mel(42, 28, e)], [mel(43, 84, e), mel(41, mel(6, 14, tape), e)], m], 10); };
  const mele = (A, B, q) => { const a = repasse(A, 80), b = repasse(B, 80); return a.map(([x, y], i) => [mel(x, b[i][0], q), mel(y, b[i][1], q)]); };
  if (p >= 15) T.trait(joindre(GAUCHE, tete(LOGO, T.hd ? 30 : 12), DROITE), 15);
  else { const q = lisse(borne(saut / 1.1)), g = q >= 1 ? debout(-1) : mele(souple(plat(-1)), debout(-1), q), d = q >= 1 ? debout(1) : mele(souple(plat(1)), debout(1), q); T.trait(joindre(g, D, d), 15); }
  // le réveil : deux cloches, quatre traits ; il saute quand il sonne, se tait et s'enfonce sous la tape
  const part = lisse((p - TAPE - 0.6) / 1.8), g = 1 - part;
  if (g > 0 && p > 0) {
    const s = sonne ? Math.sin(p * 11) : 0, x = R[0] + s, y = R[1] + (sonne ? -Math.abs(s) * 1.5 : p >= TAPE ? 2 * Math.exp(-(p - TAPE)) : 0) + 34 * part ** 2, b = 15 * (sonne || p >= TAPE ? 1 : 0.6);
    for (const c of [-1, 1]) { T.trait(arc(x + c * 6, y - 9, 4, 4, 0.62 + (c > 0 ? 0.25 : -0.12), 1.12 + (c > 0 ? 0.25 : -0.12)), b); T.trait([[x + c * 5, y + 8], [x + c * 8, y + 12]], b); }
    const O = arc(x, y, 9); T.cacher(O); T.trait(O, b); T.trait([sur(x, y, 6, 0), [x, y], sur(x, y, 4, 0.33)], b);
    if (sonne) for (const c of [-1, 1]) for (const [u, v, w] of [[15, -10, 5], [16, -3, 4]]) T.trait([[x + c * u, y + v], [x + c * (u + w), y + v - (v < -5 ? 3 : 0.5)]], 8 + 7 * Math.abs(s));
  }
  // les Z du sommeil, l'un après l'autre
  if (p < 3.4) for (const i of [0, 1, 2]) { const u = p - i * 0.9 + 0.8; if (u > 0) petit(T, 44 + i * 6, 32 - i * 7 - grille(u), 'Z', Math.max(4, 12 - i * 2)); }
  if (saut < 0.15) { if (p < 5) yeux(T, { ...LOGO, y: SOL + 5 }, { og: 0, od: 0, ecart: 5.5 }); else yeux(T, { ...LOGO, y: SOL + 5 }, { og: 0, od: 1, ecart: 5.5, du: 1 }); }
  else yeux(T, { ...C, y: mel(SOL + 5, C.y, Math.min(1.1, k)) }, { l: p < TAPE ? 3 : 2, du: 2 * (1 - fin1) * lisse(saut), og: p > 16.2 && p < 16.9 ? 0 : 1, od: p > 16.2 && p < 16.9 ? 0 : 1 });
  nom(T, (i) => (p > 17.6 ? 1 : (p - 12.4 - i * 0.5) / 0.8));
}
