// LE REPOS, elle pêche : au bout d'un ponton, le soir. Sous l'eau passent les notes de la mélodie, chacune à sa hauteur.
// Le bouchon plonge, elle tire, regarde ce qu'elle a pris, et le remet à l'eau.
import { TOUR, arc, bezier, lisse, mel } from './toile.js';
import { bras, corps, place, regard, souple } from './poulpe.js';
import { NOTES, pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre pêche des notes',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'notes', quoi: 'quatre notes de la dernière piste jouée (leur hauteur)', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], t: secondes(91) }, tourne: { t: secondes(30) }, boucle: 128,
};
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };
/** Une note qui nage : sa tête, sa hampe qui ondule comme une queue. */
function croche(T, x, y, sens, w, n) { T.rond(x, y, 1.6, n); T.trait(souple([[x + sens * 1.7, y], [x + sens * 2, y - 4], [x + sens * (2.2 + w), y - 8], [x + sens * (5 + w), y - 6]]), n); }

export function dessiner(T, { notes }, t) {
  const p = pas(t) % 128, N = notes ?? NOTES.MELODY.map((q) => q.n), eau = 38;
  // le bouchon : il flotte, tremble, plonge ; elle tire, la note sort, pend devant elle, retombe
  const tire = cle(p, [[0, 0], [72, 0], [76, 1], [106, 1], [112, 0], [128, 0]]), mord = p > 60 && p < 73 ? Math.max(0, Math.sin((p - 60) * 1.7)) * 2.5 + (p > 69 ? 3 : 0) : 0;
  const prise = p > 72 && p < 110, balance = Math.sin((p / 8) * TOUR) * cle(p, [[0, 0], [74, 0], [77, 4], [100, 1], [106, 0], [128, 0]]);
  const C = { x: 26, y: 24.5, r: 9.5, rot: cle(p, [[0, 0.01], [60, 0.02], [70, 0.035], [75, -0.045], [84, 0], [112, 0.02], [128, 0.01]]) };
  // le ponton
  T.trait([[0, 33], [40, 33]], 6); T.trait([[0, 35], [40, 35]], 4); for (const x of [12, 34]) { T.trait([[x, 37], [x, 58]], 4); }
  // l'eau, et ce qui y nage
  for (let i = 0; i < 6; i++) { const x = 46 + i * 15 + Math.sin((p / 32 + i * 0.3) * TOUR) * 3; T.trait([[x, eau + (i % 2)], [x + 8, eau + (i % 2)]], 5); }
  // en file, chacune à sa hauteur ; la dernière se laisse tenter, et s'enfuit quand on la relâche
  N.slice(0, 4).forEach((n, i) => {
    let x = 135 - ((p / 128 + i / 4 + 0.066) % 1) * 140, y = 60 - (n - 69) * 0.8, w = Math.sin((p / 4 + i * 0.3) * TOUR) * 0.8;
    if (i === 3) { if (prise) return; const u = cle(p, [[0, 0], [52, 0], [66, 1], [110, 1], [119, 0], [128, 0]]); x = mel(x, 83, u); y = mel(y, 55, u); }
    if (x > -4) croche(T, x, y, 1, w, x < 40 ? 4 : 6);
  });
  // la canne, le fil
  const main = [38, mel(22, 18, tire)], bout = [mel(80, 68, tire), mel(12, 3, tire) + mord * 0.8], canne = souple([main, [mel(58, 52, tire), mel(12, 5, tire)], bout]); T.trait(canne, 6);
  const bas = prise ? [bout[0] + balance, mel(eau + 6, 18, tire)] : [82, eau - 1 + mord + Math.sin((p / 16) * TOUR) * 0.5];
  T.trait([bout, T.hd && prise ? [bas[0] + 0.5 + balance * 0.3, bas[1] + 1] : bas], 4); if (T.hd && !prise) T.trait(bezier([82, 46], [82, 49.4], [79.4, 49.4], [79.8, 47]), 3); if (!prise) { T.trait(arc(bas[0], bas[1], 1.6), 9); T.trait([[82, bas[1] + 3], [82, 47]], 3); } else croche(T, bas[0] - 1.5, bas[1] + 9, 1, balance * 0.3, 11);
  if (p > 72 && p < 80 || p > 110 && p < 118) { const a = (p > 100 ? p - 110 : p - 72) / 8; T.trait(arc(82, eau, 3 + a * 9, 1 + a * 2), 9 * (1 - a)); }
  // elle, assise au bord
  const g = bras(C, -1, { sol: 32, main: [12, 32], coude: 2, hanche: 4 }), d = [[C.x + 2.6, C.y], [C.x + 5, 31], [C.x + 8, 28], ...souple([[C.x + 8, 28], [C.x + 10.5, 30], main]).slice(1)];
  if (T.hd) T.trait(corps(C, souple([place(C, -3, 0), [C.x - 3.2, C.y + 3.6], [C.x - 5.6, 31.3], [C.x - 8.4, 28.6], [C.x - 11, 29.8], [C.x - 14, 31.8]], 16), souple([place(C, 3, 0), [C.x + 3.2, C.y + 3.6], [C.x + 5.6, 31.3], [C.x + 8.2, 28.8], [C.x + 10.8, 29.4], [C.x + 12, 26], main], 16)), 10);
  else T.trait(corps(C, g, souple(d.slice(0, 3)).concat(d.slice(3))), 10);
  const vu = prise ? [2.2, -1] : [2.4, 2.4];
  regard(T, C, (p > 20 && p < 21.5) || (p > 47 && p < 48.5) ? 'clos' : 'ouverts', { du: vu[0], dv: vu[1] - 1.5, n: 13 });
}
