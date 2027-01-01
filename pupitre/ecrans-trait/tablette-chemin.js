// LA TABLETTE, à droite : OÙ ON EN EST. Le morceau est un chemin : une scène longue y est large, une scène forte y est haute.
// Elle le suit au pas de la lecture. Derrière elle, il s'éteint ; devant, on voit venir. En haut, la scène, ce qu'il en
// reste (la dernière mesure se compte en temps), et celle qui vient, dans son cadre.
import { borne, cadre, lisse, mel } from './toile.js';
import { auPlusGrand, finADroite, largeurFin, largeurPetit, petit, petitADroite } from './lettres.js';
import { mini } from './poulpe.js';
import { pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' }, G = 2, D = 126, SOL = 60, HAUT = 13;
export const FICHE = {
  titre: 'TABLET · WHERE', figure: 'la pieuvre marche sur le morceau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'scenes', quoi: 'celles du morceau : leur nom, leurs mesures, leur énergie, et qui y joue', quand: 'quand l’une change' },
    { cle: 'ici', quoi: 'le rang de la scène qui joue', quand: 'quand elle change' },
    { cle: 'avance', quoi: 'où l’on en est dans la scène, de 0 à 1', quand: 'message position' },
    { cle: 'reste', quoi: 'les mesures avant la suivante, celle-ci comprise', quand: 'à la mesure' },
    { cle: 'suit', quoi: 'le rang de celle qui vient ; −1 : aucune', quand: 'quand il change' },
    { cle: 'sinon', quoi: 'sans suivante : LOOP, la scène tourne ; END, le morceau finit', quand: 'avec lui' },
    { cle: 'joue', quoi: '1 : le morceau joue', quand: 'quand cela change' },
  ],
  repos: { v: [0, 0, 0, 0], ici: 2, avance: 0.68, reste: 3, suit: 3, sinon: 'END', joue: 1, t: secondes(6.4) },
  tourne: { ici: 3, avance: 0.95, reste: 1, suit: 4, t: secondes(5) },
  boucle: 16,
};
/** La force d'une scène : combien y jouent, et l'énergie de sa batterie. */
const force = (s) => 0.7 * (s.jouent.reduce((a, b) => a + b, 0) / Math.max(1, s.jouent.length)) + 0.3 * ((s.energie + 50) / 100);

export function dessiner(T, { ici, avance, reste, suit, sinon, joue }, t) {
  const N = SCENES.length, total = SCENES.reduce((s, x) => s + x.mesures, 0) || 1, F = SCENES.map(force), bas = Math.min(...F), haut = Math.max(...F);
  const k = Math.min(ici, N - 1), bords = [G]; for (const s of SCENES) bords.push(bords[bords.length - 1] + ((D - G) * s.mesures) / total);
  // la plus calme rase le sol, la plus forte monte au plus haut ; pareilles partout : une plaine
  const h = F.map((f) => (haut - bas < 0.02 ? 0.4 : mel(0.12, 1, (f - bas) / (haut - bas))));
  const yDe = (x) => { let i = 0; while (i < N - 1 && x >= bords[i + 1]) i++; const demi = (j) => Math.min(3.5, (bords[j + 1] - bords[j]) / 2); let v = h[i];
    if (i < N - 1 && bords[i + 1] - x < demi(i)) v = mel(h[i], h[i + 1], lisse(0.5 - (bords[i + 1] - x) / (2 * demi(i)))); else if (i && x - bords[i] < demi(i)) v = mel(h[i - 1], h[i], lisse(0.5 + (x - bords[i]) / (2 * demi(i))));
    return SOL - 3 - HAUT * v; };
  const bout = (a, b) => { const P = []; for (let x = a; x < b; x += 1) P.push([x, yDe(x)]); P.push([b, yDe(b)]); return P; };
  const mesures = Math.max(1, SCENES[k].mesures), fait = borne(avance) * mesures, x = mel(bords[k], bords[k + 1], borne(avance)), p = pas(t);
  // le chemin : derrière, devant, et la scène où l'on est
  if (x > G + 0.5) T.trait(bout(G, x), 4);
  T.trait(bout(x, bords[k + 1]), 15); for (let i = k + 1; i < N; i++) T.trait(bout(bords[i], bords[i + 1]), i === suit ? 11 : 6);
  // où commence chaque scène, un piquet ; celle qui vient, le sien est blanc
  for (let i = 1; i < N; i++) T.trait([[bords[i], SOL + 1], [bords[i], yDe(bords[i]) + 2.5]], i === suit && suit !== k ? 13 : i <= k ? 2.5 : 4);
  // ce qui reste, une mesure un trait, sous ses pieds
  const large = (bords[k + 1] - bords[k]) / mesures; if (large > 1.3) for (let m = 0; m < mesures; m++) { const a = bords[k] + m * large; T.trait([[a + 0.7, SOL + 2], [a + large - 0.7, SOL + 2]], m + 1 <= fait ? 3 : m <= fait ? mel(15, 7, (p % 4) / 4) : 11); }

  // elle marche ; à la dernière mesure avant autre chose, elle saute ; à l'arrêt, elle s'assied
  const der = joue && reste <= 1 && (suit >= 0 || sinon === 'END'), X = borne(x, 8, 119);
  mini(T, X, yDe(X) - 0.9, { pose: !joue ? 'assise' : der ? 'saute' : 'marche', r: 4.9, temps: p / 4, du: joue ? 0.35 : 0 });

  // la scène, ce qu'il en reste, celle qui vient
  const n = der ? 4 - (Math.floor(p / 4) % 4) : reste;
  auPlusGrand(T, 1, 1, SCENES[k].nom, 66, 15);
  finADroite(T, 126, 1, String(n), 4, der ? mel(15, 8, (p % 4) / 4) : 15);
  petitADroite(T, 123 - largeurFin(String(n), 4), 13, der ? (n > 1 ? 'BEATS' : 'BEAT') : n > 1 ? 'BARS' : 'BAR', 7);
  const mot = suit >= 0 && suit < N ? SCENES[suit].nom : sinon; let b = mot; while (largeurPetit(b) > 40) b = b.slice(0, -1);
  T.trait(cadre(1, 18, largeurPetit(b) + 6, 9), der ? 15 : 7); petit(T, 4, 20, b, der ? 15 : 11);
}
