// Fabriqué par adapter.mjs à partir de dessins/roue.js : ne pas modifier à la main.
// LIVE : une grande roue, la nuit. Huit cabines, huit scènes ; celle qui joue est en haut, blanche. La roue tourne
// pendant qu'elle dure, et la suivante est en haut quand vient son tour. La jante est la scène : un trait par mesure.
// Les jouées s'éteignent, les blanches restent à jouer avant le départ. L'énergie allume les ampoules des rayons.
import { arc, borne, cadre, grille, lisse, mel, sur, TOUR } from '../dessins/toile.js';
import { fin, grisMot, largeurFin, largeurPetit, petit, petitAuCentre } from '../dessins/lettres.js';
import { mini } from '../dessins/poulpe.js';
import { frappe, SCENES, secondes } from '../dessins/musique.js';

export const FICHE = {
  titre: 'LIVE · SCENES', figure: 'une grande roue',
  molettes: [
    { nom: 'NEXT', choix: SCENES.map((s) => s.nom), app: 'la scène qui suit', clic: 'la lancer' },
    { nom: 'WHEN', choix: ['BAR', '4 BARS', 'END'], app: 'quand elle part', clic: 'revient à END' },
    { nom: 'BARS', de: 1, a: 64, app: 'scene.mesures, celle qui joue', clic: 'revient à 16' },
    { nom: 'ENERGY', de: -50, a: 50, app: 'l’énergie de la batterie dans la scène qui joue', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'noms', quoi: 'le nom des scènes, huit au plus, dans l’ordre', quand: 'quand la liste change' },
    { cle: 'joue', quoi: 'le rang de la scène qui joue', quand: 'quand elle change' },
    { cle: 'fait', quoi: 'les mesures déjà jouées de cette scène', quand: 'message position' },
    { cle: 't', quoi: 'la position du morceau, et les coups du kick (les ampoules, la cabine qui attend)', quand: 'message position' },
  ],
  repos: { v: [4, 2, 16, 20], noms: SCENES.map((s) => s.nom), joue: 3, fait: 10, t: secondes(4.3) },
  tourne: { actif: 0, v: [6, 2, 16, 20], t: secondes(4.3) },
  boucle: 32,
};
const C = [96, 25], R = 23, SOL = 57;

/** Une cabine pendue en (x, y) : un toit rond, une nacelle ; celle qui joue est plus grande d'un point (`g`). */
function cabine(T, x, y, n, g = 0) {
  const l = 3 + g, b = y + 5 + g;
  T.cacher(T.hd ? [[x - l, y + 3], [x - l + 1, y + 2], [x + l - 1, y + 2], [x + l, y + 3], [x + l, b], [x + l - 1, b + 2], [x - l + 1, b + 2], [x - l, b]] : cadre(x - l - 1, y + 1, 2 * l + 3, 8 + g));
  T.trait([[x, y], [x, y + 2]], n); T.trait([[x - l, b - 1], [x - l, y + 3], [x - l + 1, y + 2], [x + l - 1, y + 2], [x + l, y + 3], [x + l, b - 1]], n);
  T.trait([[x - l, b], [x + l, b], [x + l - 1, b + 2], [x - l + 1, b + 2], [x - l, b]], n);
}

export function dessiner(T, { v, actif, noms, joue, fait, attend = true }, t) {
  const [suit, quand, mesures, energie] = v, libre = actif < 0, N = noms.length, part = (i, k = 0.45) => (libre || actif === i ? 1 : k);
  // le départ : à la mesure qui vient, à la prochaine de quatre, ou à la fin
  const ici = Math.min(fait, mesures), depart = !attend ? mesures : Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), reste = Math.max(0, Math.ceil(depart - ici));
  // une cabine de plus en une scène ; si l'on part plus tôt, ou plus loin, la roue se rattrape dans la dernière mesure
  const saut = (((suit - joue) % N) + N) % N || N, place = joue + ici / mesures + (saut - depart / mesures) * lisse(1 - (depart - ici)), angle = (k) => (place - k) / N;
  const coup = frappe(0, t), eclat = Math.exp(-coup.age * 0.6);

  // les rayons, leurs ampoules : l'énergie les allume du moyeu vers la jante
  const A = ((energie + 50) / 100) * 5;
  for (let k = 0; k < N; k++) {
    const vers = (r) => sur(...C, r, angle(k));
    T.trait([vers(3), vers(R - 1)], 3);
  }
  for (let k = 0; k < N; k++) for (let j = 0; j < 5; j++) { const g = borne(A - j); if (g > 0.15) { const p = sur(...C, 6 + j * 3.5, angle(k)); T.pt(...p, g * mel(8, 15, (j + k) % 2 ? eclat : 1 - eclat * 0.8) * part(3, 0.5)); } }
  // les jambes, le sol, le moyeu
  for (const x of [80, 112]) { const u = Math.sign(x - C[0]); if (!T.hd) T.cacher([[C[0] - 1.5 * u, C[1]], [C[0] + 2 * u, C[1]], [x + 2, SOL], [x - 2, SOL]]); T.trait([C, [x, SOL]], libre ? 10 : 5); }
  T.trait([[69, SOL], [123, SOL]], libre ? 7 : 4);
  T.cacher(arc(...C, 2)); T.rond(...C, 2, libre ? 11 : 6);
  // la jante, un trait par mesure
  const vide = mesures > 1 ? Math.min(0.5 / mesures, 2.6 / (TOUR * R)) : 0;
  for (let m = 0; m < mesures; m++) T.trait(arc(...C, R, R, m / mesures + vide / 2, (m + 1) / mesures - vide / 2), m + 1 <= ici ? (actif === 2 ? 5 : 3) : m < depart && (attend || m < ici + 1) ? 15 * Math.max(part(2), part(1)) : !attend ? 8 : actif === 2 ? 10 : 7 * part(2));
  // les cabines : celle qui joue et celle qui vient, par-dessus les autres
  const rang = (k) => (k === joue ? 2 : k === suit ? 1 : 0);
  noms.map((_, k) => k).sort((a, b) => rang(a) - rang(b)).forEach((k) => {
    const [x, y] = sur(...C, R, angle(k)).map((q) => grille(q)), n = k === suit ? (libre ? mel(6, 12, eclat) : actif < 2 ? 15 : 5) : k === joue ? (libre ? 15 : 8) : libre ? 6 : 4;
    cabine(T, x, y, n, k === joue ? 1 : 0);
  });

  // ce qui joue, et ce qu'il en reste ; ou ce qu'on tourne
  const nom = noms[actif === 0 ? suit : joue], r = [4, 3, 2].find((q) => largeurFin(nom, q) <= 64) ?? 2;
  fin(T, 1, 1, nom, r, libre || actif === 0 ? 15 : 6);
  fin(T, 1, 23, actif === 2 ? String(mesures) : actif === 3 ? (energie > 0 ? '+' : '') + energie : String(attend ? reste : Math.floor(ici) + 1).padStart(2, '0'), 5, actif === 0 ? 6 : 15);
  let bref = noms[suit]; while (largeurPetit(bref) > 26) bref = bref.slice(0, -1);
  [bref, FICHE.molettes[1].choix[quand]].forEach((s, i) => { const l = largeurPetit(s) + 6, x = Math.max(1, 16 + i * 32 - Math.floor(l / 2)); petit(T, x + 3, 50, s, libre ? 11 : actif === i ? 15 : 4); });
  FICHE.molettes.forEach(({ nom: s }, i) => i < 3 && petitAuCentre(T, 16 + i * 32, 59, s, grisMot(actif, i)));
}

/** La pieuvre cachée : elle fait un tour de manège. Elle sort la tête d'une cabine qui ne sert pas, et voyage avec elle ; elle cligne à chaque mesure. */
export function cachette(T, { v, noms, joue, fait, attend = true }, t, vie) {
  if (vie <= 0) return;
  // la même place que dans `dessiner`
  const [suit, quand, mesures] = v, N = noms.length, ici = Math.min(fait, mesures), depart = !attend ? mesures : Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), saut = (((suit - joue) % N) + N) % N || N;
  const place = joue + ici / mesures + (saut - depart / mesures) * lisse(1 - (depart - ici)), k = [3, 5, 2, 6, 4].map((q) => (joue + q) % N).find((q) => q !== suit && q !== joue); if (k === undefined) return;
  const [x, y] = sur(...C, R, (place - k) / N).map((q) => grille(q)), bord = y + 4, cligne = frappe(0, t).age < 0.7 && Math.floor(fait) % 2 ? 'clos' : 'ouverts';
  T.cacher(T.hd ? cadre(x - 3.7, y - 0.2, 8.4, 9) : cadre(x - 5, y - 4, 11, 13)); T.fenetre(0, 0, 127, bord);
  mini(T, x, y + 8.5 + 9 * (1 - lisse(vie)), { r: 3.8, humeur: cligne });
  T.fenetre(); const N2 = [[x - 5, bord], [x + 5, bord], [x + 3, bord + 4], [x - 3, bord + 4], [x - 5, bord]]; T.cacher(N2); T.trait(N2, 9);
}
