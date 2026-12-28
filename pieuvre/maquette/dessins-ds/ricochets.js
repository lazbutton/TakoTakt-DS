// Fabriqué par adapter.mjs à partir de dessins/ricochets.js : ne pas modifier à la main.
// ECHO : un galet qui ricoche. Une note le lance ; chaque bond est une répétition. L'écart des bonds est le temps, leur
// nombre et leur hauteur le retour ; ils dévient sur l'eau quand l'écho dérive, et s'éteignent quand sa part baisse.
import { arc, borne, grille, hasard, mel, TOUR } from '../dessins/toile.js';
import { fin, finADroite, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from '../dessins/lettres.js';
import { mini } from '../dessins/poulpe.js';
import { pas, secondes, TEMPO } from '../dessins/musique.js';

export const FICHE = {
  titre: 'EFFECT · ECHO', figure: 'un galet qui ricoche',
  molettes: [
    { nom: 'TIME', de: 1, a: 4000, app: 'le temps de l’écho, en ms (exponentiel), ou 1/16 à 1/1 s’il suit le tempo', clic: 'suivre le tempo, ou non' },
    { nom: 'FEEDBACK', de: 0, a: 100, app: 'le retour', clic: 'revient à 0 : une seule répétition' },
    { nom: 'DRIFT', de: 0, a: 100, app: 'la dérive de l’écho', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [
    { cle: 'mot', quoi: 'le temps en toutes lettres (1/8) si l’écho suit le tempo ; vide sinon', quand: 'quand il change' },
    { cle: 'age', quoi: 'le temps depuis la dernière note de la piste, en pas ; l’essai en lance une par mesure', quand: 'à chaque note' },
  ],
  repos: { v: [321, 72, 0, 80], mot: '', t: secondes(8.2) },
  tourne: { actif: 2, v: [321, 72, 70, 80], t: secondes(8.2) },
  boucle: 32,
};
const EAU = 34, X0 = 15;

export function dessiner(T, { v, actif, mot, age }, t) {
  const [ms, retour, derive, part] = v, libre = actif < 0, g = (i) => (libre || actif === i ? 1 : 0.45), fort = Math.max(g(0), g(1), g(2), g(3)), mix = mel(0.28, 1, part / 100);
  const l = 11 + 33 * (Math.log(ms) / Math.log(4000)) ** 2, f = retour / 100, temps = ((age ?? pas(t) % 16) * 15000) / TEMPO / Math.max(ms, 40);
  // les touches : la première est la note, les autres ses répétitions
  const touches = [[X0, EAU]];
  for (let k = 1; k < 24 && (k === 1 || f ** (k - 1) > 0.09) && touches[k - 1][0] < 132; k++) touches.push([X0 + k * l + derive * 0.05 * (hasard(k, 5) - 0.5), EAU + grille((derive / 100) * [4, 1, 6, 2, 5, 0, 6, 3][k % 8])]);
  // l'eau : une ligne qui s'interrompt autour des touches
  T.trait([[0, EAU], [127, EAU]], (_, x) => (touches.some(([a]) => Math.abs(x - a) < 7) ? 0 : libre ? 5 : 3));
  const bond = (k) => { const [a, b] = [touches[k], touches[k + 1]], h = 27 * mel(1, f, 0.25) * f ** k * (f ? 1 : 0) + (k ? 0 : 7 * (1 - f)); return (u) => [mel(a[0], b[0], u), mel(a[1], b[1], u) - 4 * h * u * (1 - u)]; };
  // l'arrivée, puis un arc par répétition : ceux qu'il a faits sont clairs
  T.trait(T.hd ? Array.from({ length: 41 }, (_, i) => { const u = i / 40; return [mel(-1, X0, u), mel(7, EAU, 0.62 * u + 0.38 * u * u)]; }) : [[0, 8], [5, 15], [10, 24], [X0, EAU - 1]], (u) => mel(3, 11, u) * (libre ? 1 : 0.45));
  for (let k = 0; k < touches.length - 1; k++) {
    const p = bond(k), fait = borne(temps - k), n = mel(13, 8, borne(k / 7)) * mix * fort;
    T.trait(Array.from({ length: T.hd ? 91 : 31 }, (_, i) => p(i / (T.hd ? 90 : 30))), (u) => (u <= fait ? n : Math.max(3, n * 0.42)));
  }
  // un rond à chaque touche, qui s'ouvre quand il passe
  touches.forEach(([x, y], k) => {
    const a = temps - k, r = a < 0 ? 3 : Math.min(6, 3 + a * 4), n = (k ? mix : 1) * fort * (a < 0 ? 5 : mel(15, 7, borne(a / 2)));
    T.trait(arc(x, y, r, Math.max(1, grille(r / 3))), Math.max(3, n));
  });
  const k = Math.floor(temps); if (k < touches.length - 1) { const [x, y] = bond(k)(temps - k); if (T.hd) { const [a, b] = bond(k)(Math.max(0, temps - k - 0.02)), [c, d] = bond(k)(Math.min(1, temps - k + 0.02)), r = (Math.atan2(d - b, c - a) * 0.45) / TOUR, G = arc(x, y - 0.4, 3, 1.7, 0, 1, r); T.cacher(G); T.trait(G, 15 * Math.max(mix, 0.5), { e: 1.15 }); } else T.trait([[x - 1.5, y], [x + 1.5, y]], 15 * Math.max(mix, 0.5), { e: 2.8 }); }

  T.cacher([[82, -1], [128, -1], [128, 16], [82, 16]]); // un bond trop haut passe derrière le nom
  finADroite(T, 126, 1, 'ECHO', 3, libre ? 15 : 6);
  const long = ms >= 1000 && !mot, mots = [mot || (long ? (ms / 1000).toFixed(1) : String(Math.round(ms))), retour, derive, part];
  FICHE.molettes.forEach(({ nom }, i) => {
    if (!nom) return;
    petitAuCentre(T, 16 + i * 32, 44, nom, grisMot(actif, i));
    if (i || !long) finAuCentre(T, 16 + i * 32, 51, mots[i], 3, grisNombre(actif, i)); else { const w = largeurFin(mots[0], 3), x = grille(16 - (w + 5) / 2); fin(T, x, 51, mots[0], 3, grisNombre(actif, 0)); petit(T, x + w + 2, 59, 'S', grisMot(actif, 0)); }
  });
}

/** La pieuvre cachée : elle se baigne. Elle suit le galet des yeux, et plonge quand il lui passe au-dessus. */
export function cachette(T, { v, age }, t, vie) {
  if (vie <= 0) return;
  const l = 11 + 33 * (Math.log(v[0]) / Math.log(4000)) ** 2, temps = ((age ?? pas(t) % 16) * 15000) / TEMPO / Math.max(v[0], 40), galet = X0 + temps * l;
  const x = Math.min(116, grille(X0 + (Math.floor((108 - X0) / l) + 0.5) * l)), d = galet - x, plonge = Math.max(0, 1 - Math.abs(d) / 13), y = EAU - 1 + Math.sin((pas(t) / 8) * TOUR) * 0.6;
  T.fenetre(0, 16, 127, T.hd ? EAU - 0.6 : EAU - 1); mini(T, x, (T.hd ? 1.6 : 0) + y + 11 * (1 - vie) + 11 * Math.min(1, plonge * 1.8), { pose: 'guette', r: 4.2, du: borne(d / 24, -1, 1) * 0.5, dv: -0.1, cache: false }); T.fenetre();
  const e = 7 + (plonge > 0.2 ? 2 : 0); T.trait([[x - e - 3, EAU], [x - e, EAU]], 11); T.trait([[x + e, EAU], [x + e + 3, EAU]], 11);
}
