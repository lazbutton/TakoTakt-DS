// UNE ÉTAPE, une fois : minuit. De près, elle descend un bonnet de nuit sur sa tête ; ses paupières tombent, elle se
// reprend : on joue encore.
import { arc, bezier, borne, lisse, mel } from './toile.js';
import { finADroite, petitADroite } from './lettres.js';
import { adoucir, corps, place, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MILESTONE · MIDNIGHT', figure: 'elle met son bonnet de nuit',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'heure', quoi: 'l’heure de l’horloge', quand: 'à chaque minute' }],
  repos: { v: [0, 0, 0, 0], heure: '00:00', t: secondes(13) }, tourne: { heure: '00:00', t: secondes(6.6) }, boucle: 32,
};
export function dessiner(T, { heure }, t) {
  const p = pas(t) % 32, met = lisse((p - 2) / 4), tasse = Math.exp(-Math.max(0, p - 6) * 0.8) * Math.sin(Math.max(0, p - 6) * 1.8), lache = lisse((p - 8) / 2.5);
  // elle pique du nez, deux fois, et se redresse d'un coup
  const nez = p < 13 ? 0 : p < 19 ? lisse((p - 13) / 5) : p < 20 ? 1 - lisse(p - 19) : p < 26 ? 0.6 * lisse((p - 21) / 4.5) : 0.6 * (1 - lisse(p - 26));
  const C = { x: 30, y: 65 + 2.5 * nez, r: 17, rot: 0.03 * nez, ey: 1 - 0.07 * tasse, ex: 1 + 0.05 * tasse }, q = (u, v) => place(C, u, v);
  // le bonnet : un bord roulé, un cône qui retombe, un pompon qui se balance en retard sur elle
  const h = mel(17, 0, met), b = Math.sin(p * 0.8) * 0.8 + tasse * 2, B = (u, v) => q(u, v + h);
  const pend = [B(13.5 + b * 0.3 + nez, 27 - lache * 0 + (1 - met) * 4), B(15.5 + b * 0.7 + nez * 2, 21 + (1 - met) * 6)];
  const cote = souple([B(-9.6, 23), B(-7, 28.5), B(-1, 33.2), B(6, 33.5), B(12, 30), pend[1]], 6), revers = souple([pend[1], B(10.2, 26.6), B(9.6, 23)], 6);
  const bord = [...souple([B(-10.8, 20.6), B(0, 23.6), B(10.8, 20.6)], 8), ...souple([B(11, 23.4), B(0, 26.6), B(-11, 23.4)], 8), B(-10.8, 20.6)], lie = (P) => (T.hd ? adoucir(P, 0.5) : P);
  // ses mains tiennent le bord, puis retombent sous l'écran
  const main = (c) => { const m = B(c * 11.5, 22), d = [30 + c * 25, 53 + nez * 2]; const M = [mel(m[0], d[0], lache), mel(m[1], d[1], lache)]; return souple([q(c * 3, 0), [30 + c * 10, 80], [30 + c * 22, 74], [mel(30 + c * 29, 30 + c * 29, lache), mel(M[1] + 20, 63, lache)], [M[0] + c * mel(6, 3.5, lache), M[1] + mel(7, 2.5, lache)], M, ...(lache > 0 ? [[M[0] - c * 3 * lache, M[1] + 2.5 * lache]] : [])]); };
  T.trait(corps(C, main(-1), main(1)), 15);
  T.cacher([...cote, ...revers]); T.trait(lie([...cote, ...revers]), 11); T.cacher(bord); T.trait(T.hd ? [...lie(bord), bord[0]] : bord, 15);
  const [px, py] = pend[1], P = arc(px + 0.5, py + 3, 3); T.cacher(P); T.trait(P, 15);
  if (lache < 1) for (const c of [-1, 1]) T.trait(main(c).slice(-10), 15);
  const o = nez > 0.35 || (p > 9 && p < 9.7) ? 0 : 1; yeux(T, C, { l: 3, og: o, od: nez > 0.18 ? 0 : o, ecart: 4.6, dv: -0.5 - 2 * nez, du: p < 7 ? 0 : 0.6 });
  const k = lisse((p - 5.4) / 1.4); if (k > 0) { finADroite(T, 125, 5, 'MIDNIGHT', 3, 15 * k); petitADroite(T, 125, 24, heure, 8 * k); }
}
