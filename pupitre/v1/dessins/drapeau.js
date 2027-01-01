// UNE ANNONCE : le drapeau. La pieuvre le plante sur sa colline quand tout te plaît ; quoi que tu fasses ensuite, elle t'y ramène.
import { arc, borne, grille, lisse, mel } from '../../ecrans-trait/toile.js';
import { fin, petit } from '../../ecrans-trait/lettres.js';
import { pieuvre } from '../../ecrans-trait/poulpe.js';
import { pas, secondes } from '../../ecrans-trait/musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MOMENT · FLAG', figure: 'la pieuvre plante un drapeau', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'retour', quoi: '0 : elle le plante ; 1 : on y revient', quand: 'au début' }, { cle: 'ou', quoi: 'la mesure, ou la scène', quand: 'au début' }, { cle: 't', quoi: 'l’âge de l’annonce', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], retour: 0, ou: 'DROP', t: secondes(6) }, boucle: 16,
};
export function dessiner(T, { retour, ou }, t) {
  const p = pas(t) % 16, pose = retour ? 1 : lisse(borne((p - 0.6) / 1.2)), vient = retour ? lisse(borne(p / 2.2)) : 1, H = 96, sol = (x) => 64 - 11 * Math.cos(borne((x - 92) / 60, -1, 1) * (Math.PI / 2)), choc = !retour && p > 1.8 && p < 3 ? 1.2 * Math.sin((p - 1.8) * Math.PI) : 0;
  T.trait(Array.from({ length: 65 }, (_, i) => [i * 2, sol(i * 2)]), 9);
  // la hampe descend, touche, et le drapeau se déploie
  const bas = mel(40, sol(H) + 1, pose), haut = bas - 42, ouvre = lisse(borne((p - 1.6) / 1.4 + retour)), F = (u, v) => [H + 1 + u * 24 * mel(0.3, 1, ouvre), haut + 1 + v * 15 + Math.sin(u * 5 - p * 1.1) * 1.8 * u * ouvre + (1 - ouvre) * u * 14];
  T.trait([[H, haut], [H, bas]], 15); const bord = [...Array.from({ length: 13 }, (_, i) => F(i / 12, 0)), ...Array.from({ length: 13 }, (_, i) => F(1 - i / 12, 1)), F(0, 0)]; T.cacher(bord); T.trait(bord, 15);
  if (ouvre > 0.6) { const [a, b] = F(0.5, 0.5); for (const q of [0, 0.25, 0.5, 0.75]) T.trait([[a, b], [a + Math.sin(q * 6.283) * 4, b - Math.cos(q * 6.283) * 4]], 13 * ouvre); }
  for (const s of [-1, 1]) if (choc > 0) T.trait([[H + s * 5, sol(H + s * 5) - 1 - choc], [H + s * 8, sol(H + s * 8) - 2 - choc * 2]], 12);
  const x = mel(20, 76, vient), saut = retour && vient < 1 ? Math.abs(Math.sin(p * 2.2)) * 5 : 0;
  pieuvre(T, { x, y: sol(x) - 9.5 - saut + choc * 0.6, r: 7, rot: retour ? 0.03 * (1 - vient) : 0.02 * pose }, { sol: sol(x) - saut, d: vient > 0.9 ? { main: [H - 0.5, grille(mel(haut + 20, bas - 14, 0.6))], coude: 3 } : {}, du: 1.4, dv: retour ? 1.2 : mel(1.4, 0, pose), humeur: p > 5 ? 'rire' : 'ouverts' });
  fin(T, 2, 2, retour ? 'BACK' : 'FLAG', 4, 15); petit(T, 3, 24, retour ? 'TO THE FLAG' : ou, 8);
}
