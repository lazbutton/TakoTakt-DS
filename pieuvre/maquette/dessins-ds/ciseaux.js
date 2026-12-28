// Fabriqué par adapter.mjs à partir de dessins/ciseaux.js : ne pas modifier à la main.
// LE SAMPLE : des ciseaux dans un ruban de papier où l'onde est dessinée. Tout le son est là, de bord à bord ; on garde
// ce qui est entre les deux coupes, le reste tombe. Quand on joue, la lecture noircit le ruban, dans son sens : de gauche
// à droite, ou à l'envers. LEVEL donne sa hauteur à l'onde.
import { bezier, borne, grille, hasard, mel } from '../dessins/toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

// une voix : trois syllabes, en crêtes de 0 à 1
const FORME = Array.from({ length: 56 }, (_, i) => { const s = [[2, 15, 1], [19, 14, 0.75], [36, 20, 0.9]]; let y = 0.03; for (const [d, l, f] of s) { const u = (i - d) / l; if (u >= 0 && u < 1) y = Math.max(y, f * Math.min(1, u * 5) * (1 - u) ** 0.8 * (0.55 + 0.45 * hasard(i, 9))); } return y; });
export const FICHE = {
  titre: 'SOUND · SAMPLE', figure: 'des ciseaux dans un ruban',
  molettes: [
    { nom: 'START', de: 0, a: 100, app: 'sample.debut (0 à 1)', clic: 'revient à 0' },
    { nom: 'END', de: 0, a: 100, app: 'sample.fin (0 à 1)', clic: 'revient à 100' },
    { nom: 'WAY', choix: ['FORWARD', 'REVERSE'], app: 'sample.envers', clic: 'le retourne' },
    { nom: 'LEVEL', de: 0, a: 100, app: 'sample.niveau', clic: 'revient à 100' },
  ],
  donnees: [
    { cle: 'forme', quoi: 'les crêtes du sample entier : 56 valeurs, de 0 à 1', quand: 'quand on change de sample' },
    { cle: 'lecture', quoi: 'où en est la lecture entre les deux coupes, de 0 à 1 ; −1 quand il se tait', quand: '25 fois par seconde' },
  ],
  repos: { v: [30, 82, 0, 85], forme: FORME, t: secondes(3.4) },
  tourne: { actif: 0, v: [18, 82, 0, 85], t: secondes(10) },
  boucle: 16,
};
const X0 = 8, X1 = 119, HAUT = 21, BAS = 41, MI = 31, xDe = (c) => Math.round(mel(X0, X1, c / 100));

/** Des ciseaux, la pointe en (x, y), ouverts de `o`. */
function ciseaux(T, x, y, o, n) {
  for (const k of [-1, 1]) {
    const e = Math.sin(o * k), f = Math.cos(o * k);
    if (T.hd) { // la lame est fine et pointue ; la branche rejoint son anneau
      const c = [x - e * 7 - k * 2.2, y - 9 - f * 8], d = Math.hypot(c[0] - x, c[1] - y + 9), u = [(c[0] - x) / d, (c[1] - y + 9) / d], p = [x + e * 9.4, y - 9 + f * 9.4], w = [x + e * 4.4 + f * 0.7 * k, y - 9 + f * 4.4 - e * 0.7 * k];
      T.trait([p, [x, y - 9], [c[0] - u[0] * 2.6, c[1] - u[1] * 2.6]], n); T.trait(bezier([x, y - 9], [mel(x, w[0], 0.6), mel(y - 9, w[1], 0.45)], w, p, 16), n * 0.6); T.rond(...c, 2.6, n); continue;
    }
    T.trait([[x + e * 9, y - 9 + f * 9], [x, y - 9], [x - e * 5 - k * 0.4, y - 9 - f * 5]], n); T.rond(grille(x - e * 7 - k * 2.2), grille(y - 9 - f * 8), 2.6, n);
  }
}

export function dessiner(T, { v, actif, forme, lecture, noms, dits }, t) {
  const [debut, fin0, sens, niveau] = v, fin = Math.max(fin0, debut + 2), libre = actif < 0, a = xDe(debut), b = Math.min(X1 + 2, xDe(fin)), H = 8.5 * (niveau / 100);
  const age = pas(t) % 8, duree = ((fin - debut) / 100) * 9 + 0.5, lu = lecture ?? (age < duree ? age / duree : -1), tete = lu < 0 ? -99 : sens ? mel(b, a, lu) : mel(a, b, lu);
  // un morceau du ruban, de x à y ; `chute` : ce qu'il a tombé du côté de la coupe
  const bout = (x, y, n, chute, cote) => {
    const l = Math.max(1, y - x), d = (q) => (cote ? chute * (cote < 0 ? (q - x) / l : (y - q) / l) ** 1.5 : 0), P = (h) => { const R = []; for (let q = x; q <= y; q += T.hd ? 1 : 2) R.push([q, h + d(q)]); return [...R, [y, h + d(y)]]; };
    T.trait(P(HAUT), n); T.trait(P(BAS), n); T.trait([[x, HAUT + d(x)], [x, BAS + d(x)]], n); T.trait([[y, HAUT + d(y)], [y, BAS + d(y)]], n);
    forme.forEach((f, i) => {
      const q = X0 + i * 2; if (q < x + 2 || q > y - 2) return;
      const h = grille(f * H), m = MI + grille(d(q)), loin = sens ? q - tete : tete - q, g = cote ? n : lu < 0 || loin < 0 ? (libre || actif === 3 ? (actif === 3 ? 15 : 9) : 6) : mel(15, 9, borne(loin / 40));
      T.trait([[q, m - h], [q, m + h]], g);
    });
  };
  if (a - X0 > 3) bout(X0, a - 3, libre || actif === 0 ? 4 : 3, 3, -1);
  if (X1 - b > 3) bout(b + 3, X1, libre || actif === 1 ? 4 : 3, 3, 1);
  bout(a, b, libre ? 13 : 9, 0, 0);
  if (lu >= 0) { const q = grille(tete); T.trait([[q, HAUT - 2], [q, BAS + 2]], libre || actif === 2 ? 15 : 9); }

  // une paire de ciseaux par coupe, un coup de lame par cran ; trop près l'une de l'autre, il n'en reste qu'une
  const lame = (q, tourne) => (tourne ? [0.5, 0.14][q % 2] : 0.4), seule = b - a < 17;
  if (!seule || actif !== 1) ciseaux(T, a, HAUT + 2, lame(debut, actif === 0), libre || actif === 0 ? 15 : 5);
  if (!seule || actif === 1) ciseaux(T, b, HAUT + 2, lame(fin0, actif === 1), libre || actif === 1 ? 15 : 5);

  const mots = dits ?? [String(debut), String(fin0), FICHE.molettes[2].choix[sens], String(niveau)];
  FICHE.molettes.forEach(({ nom: nom0 }, i) => { const nom = noms?.[i] ?? nom0, x = 16 + i * 32; petitAuCentre(T, x, 59, nom, grisMot(actif, i)); if (dits ? /[A-Z]/.test(mots[i]) : i === 2) petitAuCentre(T, x, 51, mots[i], grisNombre(actif, i)); else finAuCentre(T, x, 47, mots[i], 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle court sur le ruban avec la lecture, entre les deux paires de ciseaux. */
export function cachette(T, { v, lecture }, t, vie) {
  if (!vie) return; const [debut, fin0, sens] = v, fin = Math.max(fin0, debut + 2), a = xDe(debut), b = Math.min(X1 + 2, xDe(fin)), age = pas(t) % 8, duree = ((fin - debut) / 100) * 9 + 0.5, lu = lecture ?? (age < duree ? age / duree : -1);
  // trop peu de place entre les coupes : elle dort sur le plus grand des morceaux tombés
  if (b - a < 40) { const x = a - X0 > X1 - b ? (X0 + a) / 2 - 4 : (X1 + b) / 2 + 4; mini(T, x, HAUT + 1 - (1 - vie) * 30, { pose: 'dort', r: 3.6, temps: pas(t) / 8 }); return; }
  const g = a + 15, d = b - 15, x = lu < 0 ? (sens ? d : g) : sens ? mel(d, g, lu) : mel(g, d, lu), revient = lu < 0 ? borne((age - duree) / Math.max(0.5, 8 - duree)) : 1, X = lu < 0 ? mel(sens ? g : d, sens ? d : g, revient) : x;
  mini(T, X, HAUT - 1 - (1 - vie) * 24, { pose: 'marche', r: 3.5, temps: pas(t) / 1.5, du: (lu < 0 ? -1 : 1) * (sens ? -0.35 : 0.35) });
}
