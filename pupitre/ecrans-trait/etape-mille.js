// UNE ÉTAPE, une fois : mille mesures jouées. Elle saute sur la deuxième marche du podium, puis sur la première, et lève tous
// ses bras.
import { borne, lisse, mel } from './toile.js';
import { finADroite, petitADroite, petitAuCentre } from './lettres.js';
import { onde, corps, regard, souple } from './poulpe.js';
import { frappe, pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MILESTONE · 1000 BARS', figure: 'elle monte sur le podium',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'mesures', quoi: 'le compte rond qu’on vient de passer', quand: 'toutes les mille mesures' }],
  repos: { v: [0, 0, 0, 0], mesures: 1000, t: secondes(17) }, tourne: { mesures: 10000, t: secondes(6.6) }, boucle: 32,
};
/** Les marches, de gauche à droite : leur rang, leurs bords, leur hauteur. */
const MARCHES = [[2, 4, 23, 51], [1, 23, 43, 45], [3, 43, 62, 55]];
/** Où elle est : elle se ramasse, saute en arc, retombe. Rend x, ses pieds, et combien elle s'écrase. */
const SAUTS = [[0, 3, -12, 64, 13, 51], [4.6, 7.6, 13, 51, 33, 45]];
function chemin(p) {
  let r = [-12, 64, 0]; for (const [a, b, x0, y0, x1, y1] of SAUTS) { if (p < a) { r[2] = lisse((p - a + 1) / 1); break; } const u = borne((p - a) / (b - a)); r = u < 1 ? [mel(x0, x1, u), mel(y0, y1, u) - 40 * u * (1 - u) * (a ? 0.8 : 1), -0.6 * Math.sin(u * Math.PI)] : [x1, y1, Math.exp(-(p - b) * 1.6) * Math.cos((p - b) * 2)]; } return r;
}
export function dessiner(T, { mesures }, t) {
  const p = pas(t) % 32, [x, pieds, ecrase] = chemin(p), leve = lisse((p - 8) / 1.4), age = frappe(0, t).age, coup = leve * Math.exp(-age * 1.1), s = Math.sin((p / 4) * Math.PI) * leve;
  for (const [rang, a, b, y] of MARCHES) { T.trait([[a, 63], [a, y], [b, y], [b, 63]], rang === 1 ? 11 : 8); petitAuCentre(T, (a + b) / 2, y + 3, rang, rang === 1 ? 15 : 7); }
  T.trait([[0, 63], [67, 63]], 8);
  // elle : ses pieds sur la marche ; en haut, tous ses bras se lèvent, et elle saute sur place au kick
  const saut = leve * 3 * Math.abs(Math.cos((p / 4) * Math.PI)) * (1 - coup), C = { x, y: pieds - saut - mel(10.5, 8.5, Math.max(0, ecrase)), r: 8, ey: 1 - 0.16 * ecrase - 0.05 * coup, ex: 1 + 0.12 * ecrase, rot: 0.015 * s }, sol = pieds - saut - 0.5;
  const cote = (c) => [...onde([[C.x + c * 2.2 * C.ex, C.y], [C.x + c * 4.6, sol], [C.x + c * 7.4, C.y + 3]]), ...souple([[C.x + c * 7.4, C.y + 3], [C.x + c * 10.5, C.y + 5], [C.x + c * mel(13, 14, leve), C.y + mel(3.5, -3, leve)], [C.x + c * mel(15, 14 + c * s, leve), C.y + mel(-1, -11, leve)], [C.x + c * mel(18, 17 + c * 2 * s, leve), C.y + mel(-3, -19 - 2 * coup, leve)]]).slice(1)];
  T.trait(corps(C, cote(-1), cote(1)), 15);
  // deux bras de plus, qu'on ne voit que levés
  if (leve > 0.1) for (const c of [-1, 1]) T.trait(souple([T.hd ? [C.x + c * 12.9, C.y + 1.4] : [C.x + c * 14, C.y + 1.5], [C.x + c * 18, C.y + 2], [C.x + c * (21 + c * s), C.y - 3 * leve], [C.x + c * (25 + 1.5 * c * s), C.y - 9 * leve - coup]]), 9 * leve);
  regard(T, C, leve > 0.6 && p > 9 && p < 25 ? 'rire' : 'ouverts', { du: leve > 0.5 ? 0 : 1.6, dv: p < 4.6 && p > 3 ? 2 : 0 });
  const k = lisse((p - 7.6) / 1.2); if (k > 0) { finADroite(T, 125, 15, mesures, 5, 15 * k); petitADroite(T, 125, 41, 'BARS', 8 * k); }
}
