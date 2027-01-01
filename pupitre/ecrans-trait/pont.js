// LIVE, en images : un pont suspendu, la nuit, vu de l'eau. Ses suspentes sont des cordes : l'arpège pince les plus
// proches, à droite, une par hauteur ; les accords, celles qui s'éloignent, à gauche. La mélodie court sur le grand câble.
// Le kick fait battre le tablier, la caisse allume les feux des pylônes, chaque charley est une voiture qui traverse, et
// la basse soulève l'eau. Les pistes en plus sont des bouées, qui clignotent quand elles jouent.
import { arc, borne, grille, lisse, mel } from './toile.js';
import { frappe, note, NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un pont suspendu',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : l’ampleur des cordes, du tablier et des vagues', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note des quatre instruments : piste, hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.25, t: secondes(2.4) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(4.8) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, FX = 18, FY = 45, F = 60;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[[0, 62], [8, 57]], [[2, 74], [6, 78], [11, 71]], [[4, 66], [7, 69], [12, 73], [15, 64]]].map((P) => P.map(([p, n]) => ({ p, n, l: 1.5, f: 0.85 })));
/** Leurs bouées : la place de chacune sur l'eau. */
const BOUEES = [[14, 57], [106, 55], [48, 60]];
/** L'espace : X vers la droite, Y vers le haut depuis l'œil, Z devant. */
const vu = (X, Y, Z) => [FX + (F * X) / Z, FY - (F * Y) / Z];
const PRES = 10, LOIN = 13, P1 = 13, P2 = 46, HAUT = 8.4, SOL = 1.1, MER = -2.6;
/** Le grand câble : d'un pylône à l'autre, et du premier jusqu'à nous. */
const cable = (Z) => (Z >= P1 ? HAUT - (HAUT - 2.2) * (1 - ((2 * (Z - P1)) / (P2 - P1) - 1) ** 2) : 2 + (HAUT - 2) * ((Z - 3.4) / (P1 - 3.4)) ** 1.5);
const CORDES = [9, 8.1, 7.3, 6.65, 6.1, 5.6], LOINTAINES = [15, 17, 19.3, 22, 25.2, 29, 34];

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 }, fort = mel(0.55, 1.2, energie);
  // le tablier bat : il plie en son milieu et se redresse, en deux ou trois balancements
  const bat = (Z) => { const u = Z >= P1 ? Math.sin(Math.PI * borne((Z - P1) / (P2 - P1))) * 1.5 : -0.62 * Math.sin(Math.PI * borne((P1 - Z) / 11)); return -0.95 * fort * k.force * u * Math.sin(k.age * 2) * Math.exp(-k.age * 0.6); };
  const ligne = (X, y, a, b, n = T.hd ? 110 : 40) => Array.from({ length: n + 1 }, (_, i) => { const Z = 1 / mel(1 / a, 1 / b, i / n); return vu(X, y(Z), Z); });
  const tablier = (Z) => SOL + bat(Z), DEVANT = 4.9;
  // l'eau : quatre lignes, que la basse soulève
  const b = jouent[1] ? note('BASS', t) : { age: 99, f: 0 }, houle = 0.5 + 2.6 * fort * b.f * lisse(b.age / 0.5) * Math.exp(-b.age * 0.42);
  [[48, 4], [52, 5], [57, 6], [62, 7]].forEach(([y, g], j) => { if (energie < 0.5 && !(j % 2)) return; const L = []; for (let x = -2; x <= 130; x += 2) L.push([x, y + houle * (0.35 + j * 0.25) * Math.sin(x / (5 + j * 2.4) + (j % 2 ? 1 : -1) * (p / 8) * TOUR + j)]); T.trait(L, g, { tirets: [7 + 4 * j, 6 + 5 * j, j * 9] }); });
  // les pistes en plus : des bouées, qui s'allument quand elles jouent
  for (let i = 5; i < nb; i++) { const [x, y0] = BOUEES[i - 5], age = (jouent[i] ?? 1) ? Math.min(...AUTRES[i - 5].map((q) => mod(p - q.p, 16))) : 99, e = Math.exp(-age * 0.6), y = Math.round(y0 + houle * 0.5 * Math.sin((p / 8) * TOUR + i)), g = age > 90 ? 4 : mel(7, 14, e), B = [[x - 4, y], [x - 2, y - 7], [x + 2, y - 7], [x + 4, y], [x - 4, y]]; T.cacher(B); T.trait(B, g); T.trait([[x - 3, y - 4], [x + 3, y - 4]], g * 0.6); T.pt(x, y - 9, mel(5, 15, e)); if (age < 3) T.trait(arc(x, y - 9, 2 + 2.4 * age, 2 + 2.4 * age, -0.18, 0.18), 14 * borne(1 - age / 3)); }
  /** Un pylône : ses deux jambes, ses traverses, ses feux. */
  const portique = (Z, g, feu) => {
    const w = 0.45, q = (X, Y) => { const [x, y] = vu(X, Y, Z); return [grille(x), y]; };
    for (const X of [PRES, LOIN]) { const J = [q(X - w, MER), q(X - w, HAUT + 0.3), q(X + w, HAUT + 0.3), q(X + w, MER)]; if (Z < 20) { T.cacher([...J, J[0]]); T.trait(J, g); } else T.trait([q(X, MER), q(X, HAUT)], g); }
    for (const Y of Z < 20 ? [HAUT - 0.5, 5.2, SOL - 0.7] : [HAUT - 0.4]) T.trait([q(PRES + w, Y), q(LOIN - w, Y)], g);
    if (T.hd && Z < 20) { // ses croisillons, ses chapeaux, ses socles dans l'eau
      for (const [a, b] of [[HAUT - 0.5, 5.2], [5.2, SOL + 0.35]]) for (const [u, v] of [[a, b], [b, a]]) T.trait([q(PRES + w, u), q(LOIN - w, v)], g * 0.5, { e: 0.75 });
      for (const X of [PRES, LOIN]) { T.trait([q(X - w * 1.5, HAUT + 0.3), q(X + w * 1.5, HAUT + 0.3)], g); T.trait([q(X, HAUT), q(X, MER)], g * 0.36, { e: 0.7 }); const S = [q(X - w * 1.7, MER + 0.45), q(X + w * 1.7, MER + 0.45), q(X + w * 1.9, MER), q(X - w * 1.9, MER), q(X - w * 1.7, MER + 0.45)]; T.cacher(S); T.trait(S, g * 0.85); }
    }
    const e = ca.force * Math.exp(-ca.age * 0.6); if (e > 0.2) for (const X of Z < 20 ? [PRES, LOIN] : [PRES]) { // le feu : trois rayons qui partent
      const [x, y0] = q(X, HAUT + 0.3), y = grille(y0) - 1, r = (Z < 20 ? 2 : 1) + 3 * lisse(ca.age / 2.5), l = Z < 20 ? 3 : 1; T.pt(x, y, 15 * Math.min(1, e * 2));
      for (const [u, v] of [[0, -1], [-0.75, -0.65], [0.75, -0.65]]) T.trait([[x + u * r, y + v * r], [x + u * (r + l), y + v * (r + l)]], 15 * e);
    }
  };
  portique(P2, 6); portique(P1, 9);
  // la mélodie court sur le grand câble, et le soulève en passant
  const m = jouent[3] ? note('MELODY', t) : { age: 99, f: 0 }, ici = borne(m.age / 2.6), cour = (a, z) => (u) => mel(9, 15, m.f ? borne(1 - Math.abs(mel(a, z, u) - ici) * 6) * borne(1.4 - ici) : 0);
  const onde = (de, a) => (Z) => cable(Z) + (m.f ? 0.1 * Math.min(Z, P1) * fort * 0.55 * m.f * borne(Math.abs(Z - P1) / 1.5) * Math.sin(borne(1 - Math.abs(mel(de, a, borne((Z - (Z > P1 ? P1 : 4.4)) / (Z > P1 ? P2 - P1 : P1 - 4.4))) - ici) * 5) * Math.PI) : 0);
  const tendu = (Z) => (Z >= P1 ? onde(0.5, 1) : onde(0, 0.5))(Z);
  /** Une corde : un fuseau quand elle vibre, un trait quand elle se tait. */
  const corde = (Z, repos, piste, rang, large) => {
    let v = 0; if (rang) for (const q of NOTES[piste]) if (rang(q.n)) { const age = mod(p - q.p, 16); v = Math.max(v, q.f * lisse(age / 0.25) * Math.exp(-Math.max(0, age - q.l * 0.4) * 0.6)); }
    const a = vu(PRES, tendu(Z), Z), c = vu(PRES, tablier(Z), Z); a[0] = c[0] = grille(a[0]); const am = large * v * fort, g = mel(repos, 15, borne(v * 1.4));
    if (am < 0.6) { T.trait([a, c], g); return; }
    for (const s of [-1, 1]) T.trait(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [mel(a[0], c[0], u) + s * am * Math.sin(Math.PI * u), mel(a[1], c[1], u)]; }), g * (0.72 + 0.28 * s * Math.sin(p * 9)));
  };
  LOINTAINES.forEach((Z, i) => corde(Z, 4, 'CHORDS', jouent[0] && ((n) => ({ 66: 0, 69: 1, 73: 2 })[n] === i), 1.8));
  CORDES.forEach((Z, i) => corde(Z, 5, 'ARP', jouent[2] && ((n) => Math.round(((n - 66) / 12) * 5) === i), 3.6));
  // le grand câble
  T.trait(ligne(PRES, onde(0.5, 1), P1, P2), cour(0.5, 1)); T.trait(ligne(PRES, onde(0, 0.5), 4.4, P1), cour(0, 0.5));
  // le tablier, et les voitures
  const force = k.force * Math.exp(-k.age * 0.55), D = [...ligne(PRES, tablier, P2, P1), ...ligne(PRES, tablier, P1, DEVANT)]; T.trait(D, mel(9, 15, force));
  T.trait(ligne(PRES, (Z) => tablier(Z) - 0.62, 24, DEVANT), mel(5, 10, force));
  if (T.hd) { const X = []; for (let z = 24, i = 0; z > DEVANT; z *= 0.955, i++) X.push(vu(PRES, tablier(z) - (i % 2 ? 0.62 : 0), z)); T.trait(X, mel(4, 8, force), { e: 0.7 }); } // la charpente du tablier
  if (kit) for (let m2 = -1; m2 <= 0; m2++) [...RYTHME[2]].forEach((c, s) => { if (c === '.') return; const age = p % 16 - s - 16 * m2; if (age < 0 || age > 9) return; const Z = 1 / mel(1 / 5.4, 1 / 40, lisse(age / 9) * 0.4 + (age / 9) * 0.6), [x, y] = vu(PRES, tablier(Z) + 0.35, Z), g = mel(8, 15, Math.exp(-age * 0.5)); if (T.hd) { const q = (z, h) => vu(PRES, tablier(Z + z) + h, Z + z), l = 0.075 * Z, C = [q(0, 0.12), q(0, 0.3), q(l * 0.22, 0.34), q(l * 0.36, 0.52), q(l * 0.72, 0.52), q(l * 0.86, 0.33), q(l, 0.28), q(l, 0.12), q(0, 0.12)], e = borne(6 / Z, 0.4, 0.8); T.cacher(C); T.trait(C, g * 0.8, { e }); T.trait([q(0, 0.24)], 15, { e: borne(9 / Z, 0.5, 1.5) }); T.trait([q(l, 0.24), q(l * 2.4, 0.16)], g * 0.45, { e }); return; } T.trait([[x, y], [x + 14 / Z, y - 2 / Z]], g, { e: 1.4 }); });
}
