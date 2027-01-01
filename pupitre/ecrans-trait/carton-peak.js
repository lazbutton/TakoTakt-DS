// LA SCÈNE PEAK, AVEC ELLE : tous les bras en l'air. Énorme, au premier rang, coupée par le bas de l'écran ; elle saute sur
// chaque kick, les confettis tombent. Son nom est entre ses mains : elle le porte à bout de bras.
import { borne, grille, hasard, lisse, mel } from './toile.js';
import { finAuCentre, largeurFin } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

/** Sans les points posés deux fois de suite, pour qu'une courbe passe sans accroc. */
const net = (P) => P.filter((q, i) => !i || Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) > 0.02);
const RIEN = { nom: '' }, X = 64;
export const FICHE = {
  titre: 'SCENE · PEAK', figure: 'la pieuvre, tous les bras en l’air',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (un saut par kick, les confettis)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'PEAK', t: secondes(21.4) }, tourne: { t: secondes(2.4) }, boucle: 32,
};
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, b = p % 4, leve = lisse((p + 0.6) / 2.6), saut = Math.sin((b / 4) * Math.PI) * 5 * leve, choc = Math.exp(-b * 1.2) * leve, monte = lisse((p + 0.6) / 2.2);
  const C = { x: X, y: 74 + 26 * (1 - monte) - saut, r: 15, ex: 1 + 0.06 * choc, ey: 1 - 0.07 * choc, rot: 0.012 * Math.sin((p / 8) * 2 * Math.PI) };
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= 66) ?? 2, l = largeurFin(nom, R) / 2, yn = grille(mel(-26, 4, leve) + 2 * choc + (5 - saut) * 0.4);
  // les confettis : des points et des petits traits, qui tournent en tombant ; ils ne passent pas sur le nom
  const f = lisse((p - 4) / 3); for (let i = 0; i < 38; i++) { const v = 2.2 + 2.2 * hasard(i, 51), y = ((hasard(i, 52) * 74 + p * v * 74 / 32 * Math.round(1 + hasard(i, 53))) % 74) - 6, x = hasard(i, 54) * 126 + 2 * Math.sin(p * 0.5 + i); if (hasard(i, 55) > f) continue; if (Math.abs(x - X) < l + 4 && y < yn + 4 * R + 4) continue; const a = p * (0.5 + hasard(i, 56)) + i; if (i % 3) T.pt(x, y, 10); else T.trait([[x - 1.6 * Math.cos(a), y - 1.6 * Math.sin(a)], [x + 1.6 * Math.cos(a), y + 1.6 * Math.sin(a)]], 9); }
  // ses huit bras : ils partent de derrière sa tête, et ondulent l'un après l'autre
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = Math.sin(((p - i * 0.7) / 8) * 2 * Math.PI) * 2.4, main = [X + s * ([l + 6, 48, 55, 61][i] + (i ? Math.max(0, l - 30) * 0.2 : 0) + w * 0.6), mel(70, [yn + 2 * R, 10, 24, 40][i], leve) - saut * 0.7 + choc * 2], pied = [X + s * (17 + i * 3), 70 - saut], mi = [mel(pied[0], main[0], 0.62) + s * (2 + i * 2.6) + w * 0.4, mel(pied[1], main[1], 0.42) + 1];
    T.trait(T.hd ? souple([[X + s * 13, 78 - saut], pied, mi, [mel(mi[0], main[0], 0.8), mel(mi[1], main[1], 0.8)], main, [main[0] - s * 1, main[1] - 2.6], [main[0] - s * 3.2, main[1] - 2.9]], 14) : souple([[X + s * 13, 78 - saut], pied, mi, main, [main[0] - s * (i ? 2.5 : 0.5), main[1] - 3.5]]), i ? 11 : 15);
  }
  const P = T.hd ? souple(net(tete(C)), 3) : tete(C); T.cacher(P); T.trait(P, 15); regard(T, C, 'rire');
  finAuCentre(T, X, yn, nom, R, yn < 1 ? 0 : 15);
}
