// LA SCÈNE OUTRO, AVEC ELLE : la fin du spectacle. Seule sur la scène vide, elle salue bien bas, deux fois ; une trappe
// s'ouvre sous elle ; elle descend, un bras encore en l'air pour dire au revoir. La trappe se referme.
import { borne, lisse, mel } from './toile.js';
import { fin, largeurFin } from './lettres.js';
import { bras, corps, regard, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 53, X = 96;
export const FICHE = {
  titre: 'SCENE · OUTRO', figure: 'la pieuvre salue et descend par la trappe',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (deux saluts, la trappe, l’au revoir)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'OUTRO', t: secondes(22.4) }, tourne: { t: secondes(6.2) }, boucle: 32,
};
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, salut = (d) => lisse((p - d) / 1.4) - lisse((p - d - 2.6) / 1.4), s = Math.max(salut(1), salut(7)), ouvre = lisse((p - 12.4) / 1.4) - lisse((p - 28.4) / 0.8);
  // elle descend : d'un coup jusqu'aux yeux, elle s'arrête, regarde ; puis tout à fait, et le bras en dernier
  const bas = 24 * lisse((p - 14) / 2.4) + 34 * lisse((p - 24) / 3), L = 21;
  // le plancher ; les deux battants de la trappe
  T.trait([[T.hd ? -1 : 0, SOL], [X - L, SOL]], 10); T.trait([[X + L, SOL], [T.hd ? 129 : 127, SOL]], 10);
  for (const c of [-1, 1]) { const a = ouvre * 1.35; T.trait([[X + c * L, SOL], [X + c * (L - L * Math.cos(a)), SOL + L * Math.sin(a)]], 10); }
  // elle : la tête se penche, les bras s'ouvrent ; ce qui est sous le plancher ne se voit pas
  T.fenetre(0, 0, 127, SOL - 1);
  const adieu = lisse((p - 17) / 1.4), va = Math.sin((p / 4) * 2 * Math.PI) * 4 * adieu, C = { x: X, y: 38 + 5 * s + bas, r: 10, rot: 0.085 * s, ey: 1 - 0.2 * s, ex: 1 + 0.06 * s }, sol = SOL - 1 + bas;
  const main = [mel(X + 23, X + 20 + va, adieu), mel(mel(44, 34, s), 21 + bas * 0.36, adieu)], g = bras(C, -1, { sol, ...(s > 0.05 ? { main: [X - mel(17, 22, s), mel(47, 33, s) + bas], coude: 5 } : {}) });
  if (adieu <= 0) { const d = bras(C, 1, { sol }); T.trait(corps(C, g, d), 15); }
  else { const d = bras(C, 1, { sol }), k = p > 27.6 ? lisse((p - 27.6) / 0.8) * 34 : 0; T.trait(corps(C, g, d.slice(0, 9)), 15); T.trait(souple([[X + 11, 66 + bas * 0.3 + k], [X + 15, Math.max(50 + k, main[1] + k + 19)], [main[0] - 1, main[1] + 11 + k], [main[0], main[1] + k], [main[0] + va * 0.5 - 2, main[1] - 4 + k]], T.hd ? 14 : 8), 15); }
  regard(T, C, s > 0.4 ? 'clos' : p > 19 && p < 19.8 ? 'clos' : 'ouverts', { du: adieu * -1, dv: s * 1 });
  T.fenetre();
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 58 : 66)) ?? 2; fin(T, 3, 24 - 2 * R + 2, nom, R, Math.round(mel(15, 9, lisse((p - 28) / 3))));
}
