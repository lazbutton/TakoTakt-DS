// LA SCÈNE RISE : une montgolfière sort d'une mer de nuages. À chaque temps le brûleur la hausse d'un cran ; puis elle flotte.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { finADroite, largeurFin } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · RISE', figure: 'une montgolfière',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (un coup de brûleur par temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'RISE', t: secondes(28.7) }, tourne: { t: secondes(12.8) }, boucle: 32,
};
const X = 32, R = 14;
/** Une rangée de nuages : des bosses, chacune [place, hauteur, rayon] ; elle glisse de `d` et se referme sur 160 points. */
function nuages(T, bosses, bas, d, n) {
  const S = []; for (let x = T.hd ? -1 : 0; x <= (T.hd ? 129 : 127); x += T.hd ? 0.25 : 0.5) { let y = bas; for (const [c, h, r] of bosses) for (const o of [-160, 0, 160]) { const u = Math.abs(x - (((c + d) % 160) + 160) % 160 - o); if (u < r) y = Math.min(y, h - Math.sqrt(r * r - u * u)); } S.push([x, y]); }
  T.cacher([...S, [S.at(-1)[0], 70], [S[0][0], 70]]); T.trait(S, n);
}

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, b = p % 4, monte = p < 24;
  // six crans, un par temps : vite d'abord, puis de moins en moins
  let k = 0; for (let i = 0; i < 6; i++) k += [0.24, 0.22, 0.19, 0.15, 0.12, 0.08][i] * lisse((p - i * 4) / 4.4);
  const y = grille(mel(72, 17, k) + (monte ? 0 : Math.sin(((p - 24) / 8) * 2 * Math.PI) * 1.2)), feu = Math.exp(-b * 0.55);
  nuages(T, [[10, 64, 12], [29, 63, 11], [50, 65, 13], [70, 62, 11], [90, 64, 12], [111, 63, 12], [130, 65, 11], [150, 62, 12]], 62, p * 0.12, 6);
  // l'enveloppe : un rond qui se resserre en bas ; ses fuseaux
  const bord = (s, l) => [...bezier([X, y - R], [X + s * l * 0.56, y - R], [X + s * l, y - R * 0.56], [X + s * l, y], 14), ...bezier([X + s * l, y], [X + s * l, y + 9], [X + s * (l * 0.55 + 1), y + 13], [X + s * (l * 0.22 + 1), y + 20], 14)];
  T.cacher([...bord(1, R), ...bord(-1, R).reverse()]);
  for (const s of [-1, 1]) { T.trait(bord(s, R * 0.45), 7); T.trait(bord(s, R), 15); } T.trait([[X, y - R], [X, y + 20]], 5);
  T.trait([[X - 4, y + 20], [X + 4, y + 20]], 15);
  // le brûleur, les cordes, la nacelle
  if (T.hd) {
    // une vraie flamme, une nacelle d'osier
    T.cacher([[X - 4, y + 20.4], [X + 4, y + 20.4], [X + 3.4, y + 30], [X - 3.4, y + 30]]); T.trait([[X - 4, y + 20], [X + 4, y + 20]], 15); for (const s of [-1, 1]) T.trait([[X + s * 4, y + 20.4], [X + s * 3.2, y + 26]], 7);
    if (feu > 0.12) { const h = 1.2 + 3.2 * feu, F = [...bezier([X, y + 25.2 - h], [X + 0.5, y + 25 - h * 0.6], [X + 1.5, y + 24.8 - h * 0.3], [X, y + 25.2], 10), ...bezier([X, y + 25.2], [X - 1.5, y + 24.8 - h * 0.3], [X - 0.5, y + 25 - h * 0.6], [X, y + 25.2 - h], 10)]; T.trait(F, mel(7, 15, feu), { e: 0.85 }); }
    const N = [[X - 3.5, y + 26], [X + 3.5, y + 26], ...bezier([X + 3.1, y + 28.4], [X + 3, y + 30], [X + 2.6, y + 30.4], [X + 1.6, y + 30.4], 8), ...bezier([X - 1.6, y + 30.4], [X - 2.6, y + 30.4], [X - 3, y + 30], [X - 3.1, y + 28.4], 8), [X - 3.5, y + 26]]; T.trait(N, 15); T.trait([[X - 2.4, y + 28], [X + 2.4, y + 28]], 7, { e: 0.8 });
  } else {
  T.trait([[X - 4, y + 20], [X - 3, y + 26]], 7); T.trait([[X + 4, y + 20], [X + 3, y + 26]], 7);
  if (feu > 0.12) T.trait([[X, y + 25], [X, y + 25 - 4 * feu]], mel(6, 15, feu));
  T.trait([[X - 3, y + 26], [X + 3, y + 26], [X + 3, y + 30], [X - 3, y + 30], [X - 3, y + 26]], 15);
  }
  // les nuages de devant
  nuages(T, [[0, 70, 14], [21, 69, 11], [42, 71, 15], [64, 69, 10], [84, 70, 14], [106, 69, 12], [128, 71, 14], [146, 69, 9]], 66, -p * 0.2, 15);
  const r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= 66) ?? 2; finADroite(T, 125, 27 - 2 * r, nom, r, 15);
}
