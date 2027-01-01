// COMPO · IDEA : la pieuvre tire des idées d'un chapeau (`annonce-chapeau.js`), une par cran. À gauche son numéro et le motif
// qu'elle donne, pas à pas ; à zéro, le tien. Revenir d'un cran rend la même : aucune ne se perd.
import { arc, borne, grille, mel } from '../../ecrans-trait/toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from '../../ecrans-trait/lettres.js';
import { corps, regard, souple, tete } from '../../ecrans-trait/poulpe.js';
import { frappe, pas, secondes } from '../../ecrans-trait/musique.js';

export const FICHE = {
  titre: 'COMPO · IDEA', figure: 'une idée par cran, tirée d’un chapeau',
  molettes: [{ nom: 'IDEA', de: 0, a: 99, app: 'une idée pour la piste ; 0 : le motif d’avant', clic: 'le tien, puis l’idée' }, { nom: 'HITS', de: 1, a: 16, app: 'combien de coups', clic: 'revient à 5' }, { nom: 'OVER', de: 2, a: 32, app: 'étalés sur combien de pas', clic: 'revient à 16' }, { nom: 'ENERGY', de: 0, a: 100, app: 'des accents, des sauts, des coups en plus', clic: 'revient à 50' }],
  donnees: [{ cle: 'motif', quoi: 'ce qu’elle donne : [pas, hauteur de 0 à 1, durée, force]', quand: 'quand il change' }, { cle: 'long', quoi: 'la longueur du motif, en pas', quand: 'avec lui' }, { cle: 'depuis', quoi: 'l’instant de la dernière idée', quand: 'à chaque idée' }, { cle: 't', quoi: 'la position du morceau', quand: 'message position' }],
  repos: { v: [7, 5, 16, 50], motif: [[0, 0.2, 2, 1], [3, 0.5, 1, 0.6], [6, 0.2, 2, 0.8], [10, 0.9, 1, 0.9], [13, 0.4, 2, 0.7]], long: 16, piste: 'BASS', depuis: -9, t: secondes(3.2) },
  tourne: { actif: 0, v: [8, 5, 16, 50] }, boucle: 32,
};
const X = 101, Y = 34;
export function dessiner(T, { v, actif, motif, long, depuis = -9 }, t) {
  const [n] = v, libre = actif < 0, k = libre || actif === 0 ? 1 : 0.55, p = pas(t), neuf = borne((pas(t - depuis)) / 2.5), bat = frappe(0, t), coup = bat.force * Math.exp(-bat.age * 0.6);
  // le chapeau, elle dedans : elle sort, le bras levé, une note au bout ; à zéro, elle attend, les yeux au bord
  const sort = n ? 1 - (1 - neuf) ** 2 * (1 - 2.6 * neuf) : 0.5, C = { x: X, y: mel(Y + 16, Y - 1.5, sort) + coup * 0.5, r: 7.6, rot: 0.012 * Math.sin((p * Math.PI) / 8) }, main = [mel(X + 9, X + 19, sort), mel(Y, 13, sort)];
  T.trait(arc(X, Y, 20, 3.6, 0.75, 1.25), 6 * k);
  const g = souple([[C.x - 2, C.y], [C.x - 4, C.y + 2.4], [C.x - 9, C.y + 0.6], [C.x - 14, Math.min(Y + 3.5, C.y)], [C.x - 16, C.y + 5]]), d = souple([[C.x + 2, C.y], [C.x + 4, C.y + 2.4], [C.x + 9, C.y + 1], [C.x + 14, C.y - 3], main]);
  T.cacher(tete(C)); T.trait(n ? corps(C, g, d) : tete(C), 15 * k); regard(T, C, n && neuf < 0.5 ? 'surpris' : 'ouverts', { du: n ? 1.4 : -1.2, dv: n ? 0.8 : 1.2, n: 15 * k });
  T.cacher([...arc(X, Y, 20, 3.6, 0.75, 0.25), [X + 20, 47], [X - 20, 47]]); T.trait(arc(X, Y, 20, 3.6, 0.75, 0.25), 9 * k); T.trait([[X - 12.5, Y + 3], [X - 11.5, 45]], 8 * k); T.trait([[X + 12.5, Y + 3], [X + 11.5, 45]], 8 * k); T.trait([[X - 11.5, 45], [X + 11.5, 45]], 5 * k);
  if (n && sort > 0.8) { const a = grille(main[0]), b = grille(main[1] - 2); T.trait(arc(a - 1.6, b, 2, 1.6), 15 * k); T.trait([[a + 0.4, b], [a + 0.4, b - 7], [a + 3.4, b - 4.6]], 15 * k); for (const q of [-0.3, -0.17, -0.04]) { const s = Math.sin(q * 6.283), c = -Math.cos(q * 6.283), e = 7.5 + 1.5 * (1 - coup); T.trait([[a - 1.6 + s * e, b - 3 + c * e], [a - 1.6 + s * (e + 2.5), b - 3 + c * (e + 2.5)]], (4 + 11 * coup) * k); } }
  // son numéro, et ce qu'elle joue
  fin(T, 1, 1, n ? String(n).padStart(2, '0') : 'YOURS', n ? 4 : 3, grisNombre(actif, 0)); 
  const L = 70, ici = p % long, x = (s) => 2 + (s * L) / long; for (let s = 0; s < long; s += 4) T.pt(x(s), 44, 5 * k);
  for (const [s, h, l, f] of motif) { const age = (((ici - s) % long) + long) % long, vif = age < l ? 15 : mel(mel(6, 11, f), 15, Math.exp(-(age - l) * 1.2)), y = grille(mel(41, 23, h)); T.trait([[x(s), y], [Math.max(x(s) + 1, x(s + Math.min(l, long - s)) - 1.6), y]], vif * (libre || actif < 3 ? 1 : 0.7), { e: 1 + 0.9 * f }); }
  T.trait([[x(ici), 21], [x(ici), 43]], 4 * k);
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, i ? 49 : 57, nom, grisMot(actif, i)); if (i) finAuCentre(T, 16 + i * 32, 55, String(v[i]), 2, grisNombre(actif, i)); });
}
