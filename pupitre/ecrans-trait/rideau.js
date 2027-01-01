// WIDTH : un rideau de théâtre, sur toute la largeur. La largeur l'ouvre des deux côtés, le pivot déplace le milieu, et
// avec lui le micro qui attend sur la scène. Sous la fréquence choisie, un rideau bas ferme la
// scène, d'un pan à l'autre : les graves n'ont plus de côtés. Le décalage fait traîner le pan de droite, qui laisse sa trace. L'étoffe ondule avec le son.
import { borne, cadre, grille, lisse, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';
import { regard, souple, tete } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · WIDTH', figure: 'un rideau de théâtre',
  molettes: [
    { nom: 'WIDTH', de: 0, a: 200, app: 'largeur.largeur, en %', clic: 'revient à 100' },
    { nom: 'PIVOT', de: -100, a: 100, app: 'largeur.pivot', clic: 'revient au milieu' },
    { nom: 'BELOW', de: 20, a: 2000, app: 'largeur.sous, en Hz (exponentiel) ; au-dessus de 20, largeur.graves passe à Mono', clic: 'graves : Stereo, Mono' },
    { nom: 'OFFSET', de: 0, a: 30, app: 'largeur.decalage, en ms', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'force', quoi: 'le niveau de la piste, de 0 à 1 (l’étoffe ondule)', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [130, 0, 120, 9], t: secondes(8.6) },
  tourne: { actif: 0, v: [185, 0, 120, 9], t: secondes(8.6) },
  boucle: 32,
};
const HAUT = 8, SOL = 43;

export function dessiner(T, { v, actif, force }, t) {
  const [large, pivot, sous, retard] = v, repos = actif < 0, part = (...q) => (repos || q.includes(actif) ? 1 : 0.42), f = force ?? niveau(0, t), p = pas(t);
  const c = 64 + pivot * 0.3, o = (large / 200) * 58, joint = Math.log(sous / 20) / Math.log(100), yb = Math.round(SOL - joint * 28);
  // la scène, et le micro au milieu
  T.trait([[0, SOL], [127, SOL]], 5 * part());
  const X = grille(c), m = 12 * part(1); T.trait([[X, T.hd ? 26 : 27], [X, SOL]], m); T.trait([[X - 4, SOL], [X + 4, SOL]], m); T.trait(cadre(X - 2, 18, 5, 9, 2), m); T.trait([[X - 2, 22], [X + 2, 22]], m * 0.6);
  // un pan : son bord du dedans, et ses plis, qui le suivent
  const onde = (y, u) => Math.sin((y / 26 + u * 1.7 - p / 8) * TOUR) * mel(0.3, 2, f) * (T.hd ? lisse : borne)((y - HAUT) / 14);
  const bord = (cote, trop = 0) => borne(c + cote * (o - trop), 5, 122);
  const pan = (cote) => {
    const mur = cote < 0 ? -2 : 129, ligne = (u, trop = 0) => { const L = []; for (let y = HAUT; y <= SOL; y++) { const b = bord(cote, trop); L.push([mel(mur, b, u) + onde(y, u) * (u === 1 ? 0.6 : 1) * Math.min(1, Math.abs(b - mur) / 30), y]); } return L; };
    const B = ligne(1), l = Math.abs(bord(cote) - mur), N = Math.max(1, Math.min(5, Math.floor(l / 4.5)));
    T.cacher([[mur, HAUT], ...B, [mur, SOL]]);
    for (let i = 1; i < N; i++) T.trait(ligne(i / N), 6 * part(0));
    // la trace du pan de droite, en retard
    const n = Math.ceil(retard / 10); if (cote > 0) for (let k = n; k >= 1; k--) { const d = k * (retard / n) * 0.42; if (d < 2 || d > o * 1.6) continue; T.trait(ligne(1, d), 15 * [0, 0.66, 0.45, 0.3][k] * part(3)); }
    T.trait(B, 15 * (cote > 0 ? part(0, 3) : part(0)));
  };
  // le rideau bas, entre les deux
  if (joint > 0.03 && o > 1) {
    const au = (c, b) => b + (T.hd ? onde(yb, 1) * 0.6 * Math.min(1, Math.abs(b - (c < 0 ? -2 : 129)) / 30) : 0), g = au(-1, bord(-1)), d = au(1, bord(1)), n = Math.max(2, Math.round((d - g) / 11)), S = []; for (let i = 0; i < n; i++) for (let k = 0; k <= 8; k++) S.push([mel(g, d, (i + k / 8) / n), yb + 1.6 * Math.sin((k / 8) * Math.PI)]);
    T.cacher([...S, [d, SOL + 0.6], [g, SOL + 0.6]]); T.trait([[0, SOL], [127, SOL]], 5 * part());
    for (let i = 1; i < n; i++) { const L = []; for (let y = yb + 2; y <= SOL; y++) L.push([mel(g, d, i / n) + onde(y, i / n + 0.4) * 0.6, y]); if (L.length > 1) T.trait(L, 6 * part(2)); }
    T.trait(S, 14 * part(2));
  }
  pan(-1); pan(1);
  // le lambrequin : des festons, et le nom
  T.trait([[0, 1], [127, 1]], 9 * part());
  for (let i = 0; i < 8; i++) { const F = []; for (let k = 0; k <= 16; k++) F.push([i * 16 + k, 4 + 4 * Math.sin((k / 16) * Math.PI)]); T.trait(F, 9 * part()); }
  T.cacher(cadre(48, 0, 32, 11)); T.trait(cadre(48, 0, 32, 11), 9 * part()); petitAuCentre(T, 64, 3, 'WIDTH', repos ? 15 : 6);

  const k = sous >= 1000, mot = k ? (sous / 1000).toFixed(1) : String(Math.round(sous));
  finAuCentre(T, 16, 47, String(Math.round(large)), 2, grisNombre(actif, 0)); finAuCentre(T, 48, 47, pivot ? (pivot < 0 ? 'L' : 'R') + Math.round(Math.abs(pivot)) : '0', 2, grisNombre(actif, 1));
  const lg = largeurFin(mot, 2), x0 = grille(80 - (lg + (k ? 6 : 0) - 1) / 2); fin(T, x0, 47, mot, 2, grisNombre(actif, 2)); if (k) petit(T, x0 + lg + 2, 51, 'K', grisMot(actif, 2));
  finAuCentre(T, 112, 47, String(Math.round(retard)), 2, grisNombre(actif, 3));
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}

/** La pieuvre cachée : elle a le trac. Elle passe la tête derrière le pan de gauche, regarde la salle, le micro, et se cache au premier temps. */
export function cachette(T, { v, force }, t, vie) {
  if (vie <= 0) return;
  const p = pas(t), f = force ?? niveau(0, t), y = 29, c = 64 + v[1] * 0.3, b = grille(borne(c - (v[0] / 200) * 58, 5, 122) + Math.sin((y / 26 + 1.7 - p / 8) * TOUR) * mel(0.3, 2, f) * 0.6), m = p % 32, ose = lisse(vie) * (m < 4 ? lisse((m - 1.5) / 2.5) : m > 31 ? 1 - lisse(m - 31) : 1), u = b - 13 + 15 * ose;
  const C = { x: u - (T.hd ? 3.2 : 0), y: y + 5, r: 5.6, rot: T.hd ? 0.16 : 0.13 }, h = tete(C); T.fenetre(b + (T.hd ? 0.5 : 1)); T.cacher(h.map(([a, d]) => [Math.max(a, b + (T.hd ? 0.45 : 1.5)), d])); T.trait(T.hd ? h.slice(7, -4) : h, 15);
  regard(T, C, m > 14 && m < 14.8 ? 'clos' : 'ouverts', { du: m > 8 && m < 20 ? 2 : -0.6, dv: m > 8 && m < 20 ? 0.5 : -1 }); T.fenetre();
  if (ose > 0.3) T.trait(souple([[b + 3 * ose, y + 8], [b + 1, y + 10], [b - 3, y + 9], [b - 4, y + 7]]), 15); // une main qui tient l'étoffe
}
