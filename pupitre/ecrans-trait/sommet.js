// LA SCÈNE PEAK : le sommet. Un tout petit grimpeur finit l'arête, un pas par croche ; il plante son drapeau au troisième
// temps, et le drapeau claque à chaque kick. Le nom est sous la montagne, qui l'abrite.
import { arc, borne, grille, lisse, mel } from './toile.js';
import { finAuCentre, largeurFin } from './lettres.js';
import { coude, membre } from './plongeoir.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · PEAK', figure: 'un sommet, un drapeau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (les pas, puis le drapeau sur les kicks)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'PEAK', t: secondes(25.2) }, tourne: { t: secondes(5) }, boucle: 32,
};
const HAUT = [76, 23], ARETE = [[-2, 63], [10, 54], [16, 55], [30, 43], [37, 42], [50, 32], [57, 32], [70, 24], HAUT], VERSANT = [HAUT, [83, 29], [88, 30], [98, 41], [105, 42], [116, 53], [121, 53], [130, 60]];
const hauteur = (x) => { for (let i = 1; i < ARETE.length; i++) if (x <= ARETE[i][0]) return mel(ARETE[i - 1][1], ARETE[i][1], (x - ARETE[i - 1][0]) / (ARETE[i][0] - ARETE[i - 1][0])); return HAUT[1]; };

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, b = p % 4, claque = Math.exp(-b * 0.5);
  // une chaîne au loin
  T.trait([T.hd ? [-2, 47.7] : [0, 46], [12, 36], [20, 41], [33, 30], [48, 44]], 4); T.trait([[96, 44], [108, 33], [115, 38], T.hd ? [129, 27.4] : [127, 29]], 4);
  // la montagne, et sa neige
  T.cacher([...ARETE, ...VERSANT, [130, 70], [-2, 70]]); T.trait(ARETE, 15); T.trait(VERSANT, 15);
  T.trait([[60, 31], [64, 35], [68, 31], [73, 37], [78, 31], [82, 35], [86, 30]], 8);
  // le grimpeur : il monte penché, un pas par croche, et s'arrête à côté de son drapeau
  const la = p >= 8, q = borne(p / 8), pasde = Math.floor(q * 4) + lisse((q * 4) % 1), x = grille(mel(46, 72, pasde / 4)), y = grille(hauteur(x)) - 1, d = la ? 0 : 1, o = la ? 1 : Math.abs(Math.sin(p * Math.PI / 2)) * 2;
  if (T.hd) {
    // en courbes : il grimpe courbé, sa hampe à la main ; en haut, un bras levé
    const Y = hauteur(x) - 0.3, e = la ? 1.3 : 2.1 * Math.sin(p * Math.PI / 2), H = [x + d * 0.3, Y - 3.4], S = [x + d * 1.3, Y - 6], m = la ? [HAUT[0], Y - 6.4] : [x + 3.9, Y - 4.6], O = { e: 0.92 };
    for (const s of [-1, 1]) { const q = [x + s * e, hauteur(x + s * e) - 0.3]; T.trait([...membre(H, coude(H, q, la ? 1.86 : 2, -1), q), [q[0] + 0.7, q[1] - (la ? 0 : 0.3)]], 15, O); }
    T.trait([H, [x + d * 0.6, Y - 4.8], S, [x + d * 1.6, Y - 6.9]], 15, O); T.trait(membre([S[0], S[1] + 0.3], [mel(S[0], m[0], 0.5), Math.max(S[1], m[1]) + 0.9], m), 15, O);
    if (la) { const l = [x - 2.7, Y - 8.2 - claque * 1.4]; T.trait(membre([S[0], S[1] + 0.3], [x - 2.2, Y - 5.6], l), 15, O); }
    const t = [x + d * 1.9, Y - 8.3]; T.cacher(arc(...t, 1.35)); T.rond(...t, 1.35, 15, O);
  } else {
  T.trait([[x - o, y], [x, y - 3]], 15); T.trait([[x + o, y], [x, y - 3]], 15); T.trait([[x, y - 3], [x + d, y - 6]], 15); if (la) { const v = grille(claque); T.trait([[x, y - 4], [x - 3, y - 6 - v]], 15); T.trait([[x, y - 4], [HAUT[0], y - 6]], 15); } for (const [u, w] of [[0, 7], [1, 7], [0, 8], [1, 8]]) T.pt(x + d + u, y - w, 15);
  }
  // le drapeau : il se déploie, puis une vague y court, plus forte sur le temps
  const plante = lisse((p - 7.4) / 0.8), [hx, hy] = HAUT;
  if (plante > 0) {
    const pied = hy - 1, tete = grille(mel(pied, 3, plante)); T.trait([[hx, pied], [hx, tete]], 15);
    const l = 25 * lisse((p - 8) / 1.6), F = (dy) => Array.from({ length: 27 }, (_, i) => { const u = i / 26; return [hx + u * l, tete + dy + (1.1 + 1.9 * claque) * u ** 0.7 * Math.sin(u * 6.6 - p * 1.7) + (1 - claque) * u * 1.5]; });
    if (l > 1) { const A = F(0), B = F(10); T.trait([...A, ...B.reverse(), A[0]], 15); }
  } else if (!la) T.trait([[x + 3, y - 2], [x + 5, y - 13]], 9);
  const r = [4, 3, 2].find((q) => largeurFin(nom, q) <= 64) ?? 2; finAuCentre(T, 74, 62 - 4 * r, nom, r, 15);
}
