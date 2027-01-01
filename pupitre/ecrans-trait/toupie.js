// ROTARY : une toupie. Vite, elle se tient droite et ses rayures filent ; lente, elle chancelle ; arrêtée, elle se couche.
// La ficelle qui l'a lancée traîne par terre : plus elle est longue, plus la toupie met de temps à changer.
import { arc, bezier, borne, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini, regard, souple, tete } from './poulpe.js';

const VITESSES = ['SLOW', 'FAST', 'STOP'];
export const FICHE = {
  titre: 'EFFECT · ROTARY', figure: 'une toupie',
  molettes: [
    { nom: 'SPEED', choix: VITESSES, app: 'la vitesse du rotor', clic: 'SLOW, FAST' },
    { nom: 'RAMP', de: 0.1, a: 10, app: 'le temps pour changer de vitesse, en secondes (exponentiel)', clic: 'revient à 1 s' },
    { nom: 'BALANCE', de: -100, a: 100, app: 'l’équilibre entre le grave et l’aigu', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'l’allume, l’éteint' },
  ],
  donnees: [
    { cle: 'vitesse', quoi: 'la vitesse du moment (0 : arrêtée, 0.4 : lente, 1 : vite), pour la voir changer', quand: 'pendant qu’elle change' },
    { cle: 't', quoi: 'la position du morceau (elle tourne)', quand: 'message position' },
  ],
  repos: { v: [1, 1.2, -20, 85], t: secondes(3) },
  tourne: { actif: 2, v: [1, 1.2, 80, 85] },
  boucle: 32,
};
const SOL = 45, X = 96;

export function dessiner(T, { v, actif, vitesse }, t) {
  const libre = actif < 0, k = pas(t) / 32, w = vitesse ?? [0.4, 1, 0][Math.round(v[0])], n = (libre || actif === 0 || actif === 2 ? 15 : 7) * (actif === 3 ? mel(0.45, 2.1, v[3] / 100) : mel(0.4, 1, v[3] / 100)), g = (q) => Math.min(15, n * q);
  // le sol, et la ficelle
  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);
  const l = borne(Math.log(v[1] / 0.1) / Math.log(100)), long = mel(6, 82, l), F = [];
  for (let i = 0; i <= 120; i++) { const u = i / 120, x = X - 6 - u * long; F.push([x, SOL - 4 - 2.6 * Math.sin(u * long * 0.42) * borne(u * 8) * borne((1 - u) * 6 + 0.3)]); }
  T.trait(F, actif === 1 ? 15 : libre ? 8 : 4);
  // elle : son axe penche, et chancelle quand elle ralentit
  const chancelle = w > 0.02 ? (1 - w) * 0.16 * Math.sin(k * TOUR * 4) : 0, couchee = w < 0.02, a = couchee ? 0.8 : (v[2] / 100) * 0.42 + chancelle, c = Math.cos(a), s = Math.sin(a), P = (u, h) => [X + u * c + h * s, SOL - 1 + u * s - h * c];
  const R = 16, H = 19, E = 4.5, el = (r, h, de = 0, b = 1, e = E) => arc(0, 0, r, e * (r / R), de, b).map(([u, z]) => P(u, h - z));
  T.cacher([P(0, 0), P(-R, H), P(-5, H + 9), P(5, H + 9), P(R, H)]);
  const rot = couchee ? 0.1 : k * (w > 0.7 ? 16 : 6), raies = 4;
  for (let i = 0; i < raies; i++) { const q = (((rot + i) / raies) % 1 + 1) % 1, u = -Math.cos(q * Math.PI) * R, z = Math.sin(q * Math.PI) * E; T.trait([P(u * 0.94, H - z), P(u * 0.12, 2.6)], g(0.42)); }
  if (T.hd) { // les bords touchent l'ellipse sans la couper ; l'épaule est une courbe, le manche a un bouton rond
    T.trait([P(-R * 0.965, H - E * 0.28), P(0, 0), P(R * 0.965, H - E * 0.28)], g(1)); T.trait(el(R, H), g(1));
    const e = (z) => bezier(P(z * R * 0.8, H + E * 0.6), P(z * R * 0.52, H + E * 0.95), P(z * 2.4, H + 5.5), P(z * 2, H + 9)); T.trait([...e(-1), P(-2, H + 13.6), ...bezier(P(-2, H + 13.6), P(-2, H + 15.6), P(2, H + 15.6), P(2, H + 13.6), 12), ...e(1).reverse()], g(1));
  } else {
    T.trait([P(-R, H), P(0, 0), P(R, H)], g(1)); T.trait(el(R, H), g(1));
    T.trait([P(-R, H), P(-3, H + 7), P(-2, H + 8), P(-2, H + 15), P(2, H + 15), P(2, H + 8), P(3, H + 7), P(R, H)], g(1));
  }
  // vite : l'air tourne autour
  if (w > 0.2) for (const [r, h, d] of [[R + 5, H, 0], [R + 9, H + 1, 0.5]]) for (const o of [0, 0.5]) { const q = k * (w > 0.7 ? 8 : 3) + d / 2 + o; T.trait(el(r, h, q, q + 0.05 + 0.2 * w), (u) => g(mel(0.2, 0.7, u) * w)); }
  fin(T, 1, 1, 'ROTARY', 3, libre ? 15 : 7);
  const r = v[1] < 10 ? v[1].toFixed(1) : '10', b = Math.round(v[2]);
  [VITESSES[Math.round(v[0])], r, b > 0 ? '+' + b : String(b), String(Math.round(v[3]))].forEach((q, i) => { petitAuCentre(T, 16 + 32 * i, 49, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + 32 * i, 55, q, 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : agrippée au manche d'un seul bras, la toupie l'emporte, et elle vole autour. Arrêtée, elle attend à côté. */
export function cachette(T, { v, vitesse }, t, vie) {
  if (vie <= 0) return; const k = pas(t) / 32, w = vitesse ?? [0.4, 1, 0][Math.round(v[0])];
  if (w < 0.02) { T.fenetre(0, 14, 127, SOL - 1); mini(T, 76, SOL - 1 + 14 * (1 - vie), { du: 0.35, temps: k * 8 }); T.fenetre(); return; }
  const a = (v[2] / 100) * 0.42 + (1 - w) * 0.16 * Math.sin(k * TOUR * 4), M = [X + 31 * Math.sin(a), SOL - 1 - 31 * Math.cos(a)], phi = k * TOUR * (w > 0.7 ? 8 : 3), c = Math.cos(phi), z = Math.sin(phi), r = 3.5 + 0.35 * z;
  const L = 5 + 2 * w, C = { x: M[0] + c * L * vie, y: M[1] + 2.5 + 1.6 * z + 14 * (1 - vie), r, rot: 0.25 * c * mel(0.55, 1, w) }, u = [Math.sin(C.rot * TOUR), -Math.cos(C.rot * TOUR)], q = [-u[1], u[0]], P = (s, d) => [C.x + q[0] * s + u[0] * d, C.y + q[1] * s + u[1] * d];
  const H = tete(C); T.fenetre(60, 0, 127, SOL - 1); T.cacher(H); T.trait([...souple(T.hd ? [M, [mel(M[0], P(-1.6, -0.6)[0], 0.5), mel(M[1], P(-1.6, -0.6)[1], 0.5) + 0.9], P(-1, 0)] : [M, P(-1.4, -2.6), P(-1, 0)]), ...H, ...souple([P(1, 0), P(1.8, -2.5), P(3.4, -4 - Math.sin(phi * 2)), P(5, -4)])], 15); regard(T, C, 'ouverts'); T.fenetre();
}
