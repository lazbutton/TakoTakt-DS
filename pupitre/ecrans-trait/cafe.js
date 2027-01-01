// FILTER : un filtre à café. Dans le cône, le café a la forme de la courbe : la coupure en déplace le bord, la résonance
// y lève une bosse, la sorte la redessine. Ce qui passe tombe dans la tasse, une goutte par note ; le mordant en fait
// un filet, puis un jet.
import { arc, bezier, borne, grille, lisse, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { note, secondes } from './musique.js';
import { regard, souple, tete } from './poulpe.js';

export const FICHE = {
  titre: 'EFFECT · FILTER', figure: 'un filtre à café',
  molettes: [
    { nom: 'TYPE', choix: ['LP 12', 'LP 24', 'HP', 'BP', 'NOTCH', 'COMB', 'FORM'], app: 'fx_filtre.type (LP 12, LP 24, HP, BP, NOTCH, COMB, FORMANT)', clic: 'revient à LP 12' },
    { nom: 'CUTOFF', de: 20, a: 20000, app: 'fx_filtre.coupure, en Hz (exponentiel)', clic: 'revient à 2 kHz' },
    { nom: 'RESO', de: 0, a: 100, app: 'fx_filtre.reso', clic: 'revient à 0' },
    { nom: 'DRIVE', de: 0, a: 100, app: 'fx_filtre.saturation', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'piste', quoi: 'la piste qui porte l’effet', quand: 'quand elle change' },
    { cle: 't', quoi: 'les notes de la piste (une goutte par note)', quand: 'message note_jouee' },
  ],
  repos: { v: [1, 900, 55, 30], piste: 'BASS', t: secondes(9.05) },
  tourne: { actif: 1, v: [1, 4200, 55, 30], t: secondes(9.05) },
  boucle: 16,
};
const CX = 64, Y0 = 3, Y1 = 27, L0 = 29, L1 = 5; // le cône : son bord, son fond, et leurs demi-largeurs

/** Ce qui passe à la place `x` (0 grave, 1 aigu), pour une coupure en `c` ; de 0 à 1, et plus sur la bosse. */
function reponse(type, x, c, reso, hd) {
  const d = x - c, bosse = (e = 0, l = 0.055) => reso * 0.75 * Math.exp(-(((d - e) / l) ** 2)), pente = type === 1 ? 15 : 8;
  if (hd && type <= 2) return 1 / Math.sqrt(1 + 10 ** ((type === 2 ? -d : d) * pente * 0.87)) + bosse(type === 2 ? 0.02 : -0.02, 0.06); // la vraie courbe, sans cassure
  if (type <= 1) return (d < 0 ? 1 : Math.exp(-d * pente)) + bosse();
  if (type === 2) return (d > 0 ? 1 : Math.exp(d * 8)) + bosse();
  if (type === 3) return Math.exp(-((d / mel(0.2, 0.07, reso)) ** 2)) * mel(0.9, 1.6, reso);
  if (type === 4) return 1 - Math.exp(-((d / mel(0.07, 0.17, reso)) ** 2));
  if (type === 5) return mel(0.72, 0.62, reso) + mel(0.18, 0.62, reso) * Math.cos((d / 0.17) * TOUR);
  return [0, 0.2, 0.36].reduce((s, e, i) => s + Math.exp(-(((d - e + 0.12) / mel(0.09, 0.045, reso)) ** 2)) * [1.3, 1, 0.75][i], 0.12);
}

export function dessiner(T, { v, actif, piste }, t) {
  const [type, hz, reso, mordant] = v, repos = actif < 0, part = (...q) => (repos || q.includes(actif) ? 1 : 0.42), q = note(piste, t);
  const c = mel(0.06, 0.94, Math.log(hz / 20) / Math.log(1000)), cote = (y) => mel(L0, L1, (y - Y0) / (Y1 - Y0));
  // le cône : le bord, deux flancs, le fond ; l'anse
  T.trait([[CX - L0 - 3, Y0], [CX - L0, Y0], [CX - L1, Y1], [CX + L1, Y1], [CX + L0, Y0], [CX + L0 + 3, Y0]], 13 * part());
  // le café : la courbe d'une paroi à l'autre
  const F = [], pas = T.hd ? 480 : 120; for (let i = 0; i <= pas; i++) {
    const x = i / pas, X = CX - L0 + x * 2 * L0, y = 21 - 9 * borne(reponse(type, x, c, reso / 100, T.hd), 0, 1.7);
    if (Math.abs(X - CX) < cote(y) - (T.hd ? 0.5 : 1.6)) F.push([X, y]);
  }
  T.trait(F, 15 * part(0, 1, 2));
  // ce qui tombe
  const m = mordant / 100, bas = 52, tombe = Math.min(1, q.age / 1.6);
  if (q.age < 2 + m * 4) { const y = mel(Y1 + 3, bas, tombe ** 1.6), h = mel(3, 24, m); T.trait([[CX, Math.max(Y1 + 2, y - h)], [CX, T.hd && tombe < 1 ? Math.max(Y1 + 2, y - 3.4) : y]], (u) => mel(7, 15, u) * part(3)); if (tombe < 1 && T.hd) T.trait([...bezier([CX, y - 3.2], [CX + 0.3, y - 1.4], [CX + 1.5, y - 0.8], [CX + 1.5, y + 0.5], 10), ...arc(CX, y + 0.5, 1.5, 1.5, 0.25, 0.75), ...bezier([CX - 1.5, y + 0.5], [CX - 1.5, y - 0.8], [CX - 0.3, y - 1.4], [CX, y - 3.2], 10)], 15 * part(3)); else if (tombe < 1) T.trait([[CX - 1, y], [CX - 1, y + 1], [CX + 1, y + 1], [CX + 1, y]], 13 * part(3)); }
  if (m > 0.6) for (const s of [-1, 1]) T.trait([[CX + s * 2, Y1 + 2], [CX + s * 2, mel(Y1 + 2, bas, (m - 0.6) / 0.4)]], 8 * part(3));
  // la tasse
  T.trait([[CX - 9, 51], [CX - 9, 56], ...arc(CX - 4, 57, 5, 5, 0.75, 0.5), ...arc(CX + 4, 57, 5, 5, 0.5, 0.25), [CX + 9, 51]], 13 * part());
  // le café, dedans : la goutte y fait une vague
  const w = Math.max(0, q.age - 1.6), S = []; for (let x = T.hd ? -8.5 : -7; x <= (T.hd ? 8.5 : 7); x += 0.5) S.push([CX + x, 55 - (q.age > 1.6 ? 1.3 * Math.cos(x * 0.9 - w * 4) * Math.exp(-w * 0.9) : 0)]);
  T.trait(S, 8 * part(3));
  T.trait(T.hd ? arc(CX + 9, 54.6, 4, 2.9, 0, 0.5) : arc(CX + 10, 55, 3, 3, 0, 0.5), 9 * part());

  const k = hz >= 1000, mot = k ? (hz / 1000).toFixed(hz >= 9950 ? 0 : 1) : String(Math.round(hz)), lg = largeurFin(mot, 2), x0 = grille(44 - (lg + (k ? 6 : 0) - 1) / 2);
  petitAuCentre(T, 16, 12, 'TYPE', grisMot(actif, 0)); finAuCentre(T, 16, 19, FICHE.molettes[0].choix[type], 2, grisNombre(actif, 0));
  petitAuCentre(T, 44, 32, 'CUTOFF', grisMot(actif, 1)); fin(T, x0, 39, mot, 2, grisNombre(actif, 1)); if (k) petit(T, x0 + lg + 2, 43, 'K', grisMot(actif, 1));
  petitAuCentre(T, 83, 32, 'RESO', grisMot(actif, 2)); finAuCentre(T, 83, 39, String(Math.round(reso)), 2, grisNombre(actif, 2));
  petitAuCentre(T, 112, 12, 'DRIVE', grisMot(actif, 3)); finAuCentre(T, 112, 19, String(Math.round(mordant)), 2, grisNombre(actif, 3));
  fin(T, 1, 55, 'FILTER', 2, repos ? 15 : 6);
}

/** La pieuvre cachée : elle prend son bain dans la tasse, les bras sur le bord. La goutte lui tombe sur la tête : elle ferme les yeux, et s'enfonce un peu. */
export function cachette(T, { piste }, t, vie) {
  if (vie <= 0) return;
  const q = note(piste, t), tape = q.age > 1.4 && q.age < 3 ? Math.sin(((q.age - 1.4) / 1.6) * Math.PI) : 0, sort = lisse(vie), creux = 8 * (1 - sort) + 1.6 * tape;
  const C = { x: CX, y: 58.4 + creux, r: 4.2 }, h = tete(C).filter(([, y]) => y < 55.4); if (h.length > 2) { T.cacher([...h, h[0]]); T.trait(h, 15); }
  if (creux < 4) regard(T, C, tape > 0.15 ? 'clos' : 'ouverts', { dv: 2 });
  if (sort > 0.6) for (const c of [-1, 1]) T.trait(souple([[CX + c * 6, 54], [CX + c * 7.4, 50.4], [CX + c * 9.6, 49.6], [CX + c * 11, 52]]), 37 * (sort - 0.6));
}
