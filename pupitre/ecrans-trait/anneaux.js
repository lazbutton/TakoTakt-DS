// RING : deux anneaux de magicien. La part de l'effet les fait se croiser ; là où ils se croisent naît ce que l'effet
// ajoute, des cordes de plus en plus serrées avec la fréquence. Ils ont la forme de l'onde ; le désaccord fait le second
// plus petit que le premier.
import { arc, borne, grille, mel, sur } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from './lettres.js';
import { note, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const ONDES = ['SINE', 'TRI', 'SQUARE', 'SAW'];
export const FICHE = {
  titre: 'EFFECT · RING', figure: 'deux anneaux de magicien',
  molettes: [
    { nom: 'FREQ', de: 0.5, a: 5000, app: 'la fréquence de la porteuse, en Hz (exponentielle)', clic: 'revient à 440 Hz' },
    { nom: 'WAVE', choix: ONDES, app: 'l’onde de la porteuse', clic: 'revient à SINE' },
    { nom: 'DETUNE', de: 0, a: 100, app: 'l’écart entre la gauche et la droite', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'l’allume, l’éteint' },
  ],
  donnees: [{ cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' }, { cle: 't', quoi: 'les notes de la piste (chacune fait courir une lueur dans les cordes)', quand: 'message note_jouee' }],
  repos: { v: [420, 0, 20, 62], piste: 'BASS', t: secondes(9.2) },
  tourne: { actif: 0, v: [2400, 0, 20, 62] },
  boucle: 32,
};
const Y = 42, X = 78;
const FORMES = [
  (x, r) => arc(x, Y, r),
  (x, r) => { const h = r * 0.95; return trace([[x, 61 - 2 * h], [x + h * 1.1, 61], [x - h * 1.1, 61], [x, 61 - 2 * h]]); },
  (x, r) => { const h = Math.round(r * 0.88); return trace([[x - h, Y - h], [x + h, Y - h], [x + h, Y + h], [x - h, Y + h], [x - h, Y - h]]); },
  (x, r) => trace([0, 1, 2, 3, 4, 5].flatMap((k) => [sur(x, Y, r, k / 6), sur(x, Y, r * 0.72, k / 6 + 1e-4)]).concat([sur(x, Y, r, 0)])),
];
/** Des points tous les demi-points le long d'une ligne brisée : on peut en ôter là où elle passe dessous. */
function trace(P) { const q = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1; for (let j = i > 1 ? 1 : 0; j <= n; j++) q.push([mel(a[0], b[0], j / n), mel(a[1], b[1], j / n)]); } return q; }
const dedans = (P, x, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };

export function dessiner(T, { v, actif, piste }, t) {
  const libre = actif < 0, f = Math.round(v[1]), mix = v[3] / 100, q = note(piste, t), r2 = Math.round(20 - 6 * (v[2] / 100)), d = mel(21.5, 7, mix), A = FORMES[f](Math.round(X - d), 20), B = FORMES[f](Math.round(X + d - (20 - r2) * mix * 0.4), r2);
  // les cordes, là où ils se croisent
  const serre = borne(Math.log(v[0] / 0.5) / Math.log(10000)), e = Math.round(mel(9, 2, serre)), gn = libre ? 9 : actif === 0 ? 14 : 4;
  const proche = (P, x, y) => P.some((p) => Math.abs(p[0] - x) < 1.7 && Math.abs(p[1] - y) < 1.7);
  const g0 = Math.min(...B.map((p) => p[0])), d0 = Math.max(...A.map((p) => p[0]));
  if (T.hd) { // chaque corde, d'un bord à l'autre ; la note la fait vibrer
    for (let x = X % e; x < d0; x += e) if (x > g0) { let S = []; const poser = () => { if (S.length > 3) { const h = S[0], l = S[S.length - 1] - h, vib = 0.55 * q.f * Math.exp(-q.age * 0.8) * Math.sin(q.age * 9 + x); T.trait(S.map((y) => [x + vib * Math.sin((Math.PI * (y - h)) / l), y]), (u) => gn * (0.55 + q.f * Math.exp(-(((h + u * l - 22) / 7 - q.age * 2.4) ** 2)))); } S = []; }; for (let y = 21; y < 64; y += 0.5) if (dedans(A, x, y) && dedans(B, x, y) && !proche(A, x, y) && !proche(B, x, y)) S.push(y); else poser(); poser(); }
  } else for (let x = X % e; x < d0; x += e) if (x > g0) for (let y = 21; y < 64; y++) if (dedans(A, x, y) && dedans(B, x, y) && !proche(A, x, y) && !proche(B, x, y)) T.pt(x, y, gn * (0.55 + 1 * q.f * Math.exp(-(((y - 22) / 7 - q.age * 2.4) ** 2))));
  // les anneaux : en haut le premier passe devant, en bas c'est le second
  const na = libre || actif === 1 || actif === 3 ? 15 : 7, nb = libre || actif > 0 ? 15 : 7;
  const passe = (P, Q, haut) => { let m = []; const S = [m]; for (const p of P) { if (p[1] < Y === haut && Q.some((z) => Math.hypot(z[0] - p[0], z[1] - p[1]) < 2.6)) { if (m.length) S.push((m = [])); } else m.push(p); } return S.filter((z) => z.length > 6); };
  const couper = f < 3 && 2 * d < 14 + r2;
  for (const s of couper ? passe(A, B, false) : [A]) T.trait(s, na); for (const s of couper ? passe(B, A, true) : [B]) T.trait(s, nb);
  // en haut les valeurs, en bas à gauche le nom
  const hz = v[0] < 1000 ? [v[0] < 10 ? v[0].toFixed(1) : String(Math.round(v[0])), ''] : [(v[0] / 1000).toFixed(1), 'K'];
  [hz[0], ONDES[f], String(Math.round(v[2])), String(Math.round(v[3]))].forEach((s, i) => { petitAuCentre(T, 16 + 32 * i, 1, FICHE.molettes[i].nom, grisMot(actif, i)); const x = 16 + 32 * i - (i || !hz[1] ? 0 : 3), l = finAuCentre(T, x, 8, s, 2, grisNombre(actif, i)); if (!i && hz[1]) petit(T, x + Math.ceil(l / 2) + 2, 12, hz[1], grisNombre(actif, 0) * 0.6); });
  fin(T, 1, 50, 'RING', 3, libre ? 15 : 7);
}

/** La pieuvre cachée : elle glisse le long du premier anneau, de l'intérieur, et le fait rouler d'un côté à l'autre en marchant. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return; const f = Math.round(v[1]), x = grille(X - mel(21.5, 7, v[3] / 100)), k = pas(t) / 16, dx = -6 + 4.5 * Math.sin(k * 2 * Math.PI) - 10 * (1 - vie), h = f === 1 ? 61 : f === 2 ? 60 : f === 3 ? 56 : Y + Math.sqrt(Math.max(0, 400 - dx * dx));
  mini(T, x + dx, h - 1, { pose: 'marche', r: 3.5, temps: k * 8, n: 15 * Math.min(1, vie * 1.5), rot: f ? 0 : -dx / 150, du: 0.35 * Math.sign(Math.cos(k * 2 * Math.PI)) });
}
