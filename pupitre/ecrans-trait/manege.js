// LIVE, en images : un manège de chaises volantes, vu d'en bas. Il tourne au tempo ; plus la scène a d'énergie, plus les
// chaises s'écartent. Chaque piste a ses deux passagers : un grand à chapeau pour la basse, un porteur de ballon pour
// les accords, un petit pour l'arpège, une écharpe au vent pour la mélodie. Les pistes en plus ont
// une ombrelle, un bonnet pointu, les bras en l'air. Quand leur piste sonne, ils s'éclairent et
// s'envolent plus haut. Une piste qui se tait laisse ses chaises vides. Le kick fait bondir la couronne et tout ce
// qu'elle porte, la caisse éclaire le mât, le charley fait courir une lumière autour.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { souple } from './poulpe.js';
import { frappe, NOTES, pas, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un manège de chaises volantes',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus ; cinq si rien n’est dit', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent dans la scène (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : l’écart des chaises, la force du bond', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note des quatre instruments : piste, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau (un demi-tour en deux mesures)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], jouent: SCENES[1].jouent, energie: 0.2, t: secondes(9) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(7) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, OEIL = 165, SOL = 76, N = 8, R0 = 26, CHAINE = 37, HAUT = 58;
/** Les pistes en plus, de la sixième à la huitième, dans la démonstration : l'app y met leurs vraies notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]].map((P) => P.map((p) => ({ p, l: 1.5, f: 0.85 })));
const PISTES = ['BASS', 'ARP', 'CHORDS', 'MELODY'], RANG = { CHORDS: 0, BASS: 1, ARP: 2, MELODY: 3 };
/** Un point du manège : l'angle (en tours, 0 devant nous), le rayon, la hauteur → l'écran, et sa taille. */
const vu = (a, r, h) => { const s = OEIL / (OEIL - r * Math.cos(a * TOUR)); return [64 + r * Math.sin(a * TOUR) * s, SOL - h * s, s]; };
const rond = (r, h, de = 0, a = 1) => { const n = Math.ceil(Math.abs(a - de) * 60); return Array.from({ length: n + 1 }, (_, i) => vu(mel(de, a, i / n), r, h)); };

/** L'élan d'une piste : ses notes le relancent, il retombe. */
const elan = (nom, p) => { let e = 0, eclat = 0; for (const q of NOTES[nom] ?? AUTRES[nom - 5]) { const age = mod(p - q.p, 16); e += q.f * lisse(age / 1.5) * Math.exp(-age * 0.3); eclat = Math.max(eclat, q.f * Math.exp(-Math.max(0, age - q.l * 0.6) * 0.5)); } return [borne(e / 1.8), eclat]; };

/** Un petit ovale bien rond, même minuscule. */
const ovale = (cx, cy, rx, ry = rx, rot = 0) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, u = Math.sin(a) * rx, v = -Math.cos(a) * ry, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI); return [cx + u * c - v * s, cy + u * s + v * c]; });
/** Un passager, en haute définition : `q` place un point, en avant et en haut de son siège ; `g` son gris, `s` son élan (0 à 1). */
function passager(T, q, z, g, nom, s, p, haut, plein) {
  const e = borne(0.42 + z * 0.24, 0.5, 0.9), f = { e }, fin = { e: e * 0.8 }, [ax, ay] = q(-0.3, 3), dx = haut[0] - ax, dy = haut[1] - ay, l = Math.hypot(dx, dy) || 1, J = [ax + (dx / l) * Math.min(l, 11 * z), ay + (dy / l) * Math.min(l, 11 * z)], cg = plein ? 5 + 3 * s : 4;
  T.trait([haut, J], cg, { e: 0.8 }); T.trait([J, q(-2.7, 4.2)], cg, fin); T.trait([J, q(1.7, 0.4)], cg, fin); // les deux chaînes
  T.trait(souple([q(-3, 4.8), q(-2.8, 1.4), q(-1.9, 0.05), q(2, 0)], 5), plein ? g * 0.6 : g, f); if (!plein) return;
  const jambe = (d, n) => T.trait(souple([q(-0.2, 1.1 + d * 0.3), q(2.5 + d, 1.35), q(mel(3 + d, 4.8 + d, s), mel(-1.2, 1.5, s) + d * 0.4), q(mel(4 + d, 5.4 + d, s), mel(-1.4, 2.5, s) + d * 0.4)], 5), n, f);
  jambe(-0.7, g * 0.7); const C = [...bezier(q(-1.7, 0.4), q(-2.1, 2.6), q(-1.5, 4.8), q(-0.2, 4.9), 8), ...bezier(q(-0.2, 4.9), q(1.1, 4.8), q(1.3, 2.4), q(1, 0.4), 8), q(-1.7, 0.4)]; T.cacher(C); T.trait(C, g, f); jambe(0.2, g);
  if (nom === 7) for (const c of [-1, 1]) T.trait(souple([q(c * 0.5, 4.2), q(c * 3, 5.6), q(c * 3.7, 9.4)], 5), g, f); else T.trait(souple([q(0.2, 3.9), q(1.8, 2.8), q(1.6, 4.9)], 5), g, f);
  const t = ovale(...q(0, 6.8), 2 * z); T.cacher(t); T.trait(t, g, f); T.trait([q(1, 7)], g, { e: e * 1.1 });
  if (nom === 'BASS') { const H = [q(-1.6, 8.3), q(-1.75, 11.6), q(1.75, 11.6), q(1.6, 8.3)]; T.cacher(H); T.trait(H, g, f); T.trait(souple([q(-3.2, 8.7), q(-1.4, 8.2), q(1.4, 8.2), q(3.2, 8.7)], 4), g, f); T.trait([q(-1.6, 9.2), q(1.6, 9.2)], g * 0.6, fin); }
  else if (nom === 'ARP') { const B = [...bezier(q(-2, 7.1), q(-2, 9.6), q(1.8, 9.7), q(2, 7.6), 10), q(-2, 7.1)]; T.cacher(B); T.trait(B, g, f); T.trait([q(1.9, 7.6), q(3.3, 7.4)], g, f); } // une casquette
  else if (nom === 'MELODY') { T.trait(souple([q(0.6, 8.8), q(-1.4, 8.6), q(-2.3, 6.6), q(-3.6, 5.8)], 5), g * 0.8, f); for (const [d, n] of [[0, 1], [0.8, 0.6]]) T.trait(Array.from({ length: 19 }, (_, i) => { const u = i / 18; return q(-0.6 - u * mel(8, 13, s) * (1 - d * 0.2), 4.9 - d * 0.7 + 1.7 * Math.sin(u * 7 - (p / 2) * TOUR) * u + u * 1.5); }), (u) => mel(g, 3.5, u) * n, f); }
  else if (nom === 'CHORDS') { T.trait(ovale(...q(-1.2, 9), 0.9 * z), g * 0.8, f); const h = Math.sin((p / 8) * TOUR), o = q(-6.5, 12.5 + h), O = [...bezier([o[0], o[1] + 3.7 * z], [o[0] - 4.3 * z, o[1] + 0.6 * z], [o[0] - 3.4 * z, o[1] - 3.8 * z], [o[0], o[1] - 3.8 * z], 14), ...bezier([o[0], o[1] - 3.8 * z], [o[0] + 3.4 * z, o[1] - 3.8 * z], [o[0] + 4.3 * z, o[1] + 0.6 * z], [o[0], o[1] + 3.7 * z], 14)]; T.trait(souple([q(1.6, 4.9), q(-1.8, 5.6 + h * 0.4), q(-5.6, 6.6 + h), [o[0], o[1] + 4.6 * z]], 6), g * 0.5, fin); T.cacher(O); T.trait(O, g, f); T.trait([[o[0], o[1] + 3.7 * z], [o[0] - 0.7 * z, o[1] + 4.7 * z], [o[0] + 0.7 * z, o[1] + 4.7 * z], [o[0], o[1] + 3.7 * z]], g, fin); T.trait(arc(...o, 1.9 * z, 2.3 * z, 0.78, 0.95), g * 0.55, fin); }
  else if (nom === 5) { const O = arc(...q(1.5, 11), 6 * z, 4.4 * z, -0.25, 0.25), F = []; for (let i = 0; i <= 24; i++) F.push(q(7.5 - i * 0.5, 11 + 0.9 * Math.abs(Math.sin((i / 24) * Math.PI * 4)))); T.trait([q(1.6, 4.4), q(1.5, 15.6)], g * 0.7, fin); T.cacher([...O, O[0]]); T.trait([...O], g, f); T.trait(F, g * 0.8, fin); }
  else if (nom === 6) { const B = [q(-2, 7.9), ...bezier(q(-2, 7.9), q(-1.6, 11), q(-1, 13), q(-2.2, 14), 8), ...bezier(q(-2.2, 14), q(0.8, 13.4), q(1.6, 10.6), q(2, 7.9), 8), q(-2, 7.9)]; T.cacher(B); T.trait(B, g, f); T.trait(ovale(...q(-2.4, 14.2), 0.7 * z), 15, f); }
}

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), tourne = mod(pas(t), 64) / 64, qui = [...PISTES, 5, 6, 7].filter((n) => (RANG[n] ?? n) < nb), places = { 3: 9, 5: 10, 6: 6, 7: 7 }[qui.length] ?? N, va = (n) => jouent[RANG[n] ?? n] ?? 1, kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t) : { age: 99, force: 0 };
  const bond = mel(1.2, 4.5, energie) * k.force * Math.sin(Math.PI * borne(k.age / 3.2)), H = HAUT + bond;
  const jeux = Object.fromEntries(qui.map((n) => [n, va(n) ? elan(n, p) : [0, 0]]));
  const chaises = Array.from({ length: places }, (_, i) => {
    const nom = qui[i % qui.length], a = i / places + tourne, [e, eclat] = jeux[nom], th = mel(0.3, 0.82, energie) + mel(0.1, 0.17, energie) * e - 0.03 * bond * Math.cos(k.age), av = Math.cos(a * TOUR);
    return { nom, a, av, eclat, plein: va(nom), haut: vu(a, R0, H), bas: vu(a - 0.012, R0 + CHAINE * Math.sin(th), H - CHAINE * Math.cos(th) - bond * 0.35) };
  }).sort((x, y) => x.av - y.av);
  const chaise = ({ nom, av, eclat, plein, haut, bas }) => {
    const [x, y, s] = bas, pres = (av + 1) / 2, g = plein ? mel(mel(4.5, 9, pres), 15, eclat) : mel(3, 4.5, pres), z = s * ({ BASS: 1.15, CHORDS: 1, ARP: 0.85, MELODY: 1.05 }[nom] ?? 1) * 0.95, d = av >= 0 ? 1 : -1;
    if (T.hd) { passager(T, (u, v) => [x + d * u * z, y - v * z], z, g, nom, eclat, p, haut, plein); return; }
    T.trait([haut, [x, y - 5 * z]], mel(3, 5, pres) + 2.5 * eclat);
    // tout est tourné dans le sens de la marche : à droite devant, à gauche derrière
    const X = grille(x), Y = grille(y), q = (u, v) => [X + d * u * z, Y - v * z];
    T.trait([q(-2.6, 4), q(-2.6, 0), q(2, 0)], plein ? g * 0.55 : g); // la chaise : un dossier, un siège
    if (!plein) return;
    const tete = arc(...q(0, 6.6), 1.9 * z); T.cacher(tete); T.trait(tete, g); T.trait([q(0, 4.4), q(0, 1)], g);
    T.trait([q(1.8, 0.4), q(3.4, mel(-3.2, 1.2, eclat))], g); // les jambes se tendent quand ça sonne
    if (nom === 'BASS') { const h = [q(-1.6, 8.6), q(-1.6, 11.4), q(1.6, 11.4), q(1.6, 8.6)]; T.cacher(h); T.trait(h, g); T.trait([q(-3.2, 8.6), q(3.2, 8.6)], g); }
    else if (nom === 'MELODY') T.trait(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return q(-1.4 - u * mel(8, 13, eclat), 4.6 + 1.7 * Math.sin(u * 7 - (p / 2) * TOUR) * u + u * 1.5); }), (u) => mel(g, 3.5, u));
    else if (nom === 5) { T.trait([q(1.5, 3.5), q(1.5, 13)], g * 0.7); const O = arc(...q(1.5, 11), 6 * z, 4 * z, -0.25, 0.25); T.trait([...O, O[0]], g); } // une ombrelle
    else if (nom === 6) { T.trait([q(-1.8, 8.2), q(0, 13), q(1.8, 8.2)], g); T.pt(...q(0, 14), 15); } // un bonnet pointu
    else if (nom === 7) for (const c of [-1, 1]) T.trait([q(0, 3.5), q(c * 3.4, 5), q(c * 4.2, 9)], g); // les bras en l'air
    else if (nom === 'CHORDS') { const [bx, by] = q(-6.5, 12.5 + Math.sin((p / 8) * TOUR)), b = arc(bx, by, 3 * z, 3.6 * z); T.trait([q(1, 3.5), [bx, by + 3.6 * z]], g * 0.5); T.cacher(b); T.trait(b, g); }
  };
  chaises.filter((c) => c.av < -0.15).forEach(chaise);
  // le fond de la couronne, le mât, sa pointe
  T.trait(rond(R0, H, 0.25, 0.75), 5); if (T.hd) for (let i = 0; i < 16; i++) T.trait([[64, SOL - H], vu(i / 16 + tourne, R0, H)], 3, { e: 0.7 });
  const e = ca.force * Math.exp(-ca.age * 0.5), M = [[60, 64], [60, SOL - H], [68, SOL - H], [68, 64]]; T.cacher([...M, M[0]]); T.trait([M[0], M[1]], 7); T.trait([M[2], M[3]], 7);
  for (let j = 0; j < 5; j++) { const y = grille(SOL - H + 14 + j * 9 + bond * 0.5), g = mel(3.5, 15, e * borne(1.3 - Math.abs(j / 4 - borne(ca.age / 3)) * 1.6)); T.trait([[61, y + 3], [64, y], [67, y + 3]], g); }
  // la couronne : un bord, un toit, des festons, et ses lampes
  const bord = rond(R0, H, -0.25, 0.25), toit = rond(R0, H + 5, -0.25, 0.25), force = k.force * Math.exp(-k.age * 0.6), gc = mel(7, 15, force); T.cacher([...bord, ...toit.slice().reverse()]);
  if (T.hd) { const F = []; for (let i = 0; i <= 96; i++) { const [x, y, s] = vu(-0.25 + i / 192, R0, H); F.push([x, y + 2 * s * Math.abs(Math.sin((i / 96) * Math.PI * 11))]); } T.trait(F, gc * 0.75, { e: 0.8 }); } T.trait(bord, gc); T.trait(toit, gc * 0.8); T.trait([bord[0], toit[0]], gc * 0.8); T.trait([bord.at(-1), toit.at(-1)], gc * 0.8);
  for (let i = 0; i < 24; i++) { const a = i / 24 + tourne, c = Math.cos(a * TOUR); if (c < 0.02) continue; const [x, y] = vu(a, R0, H + 2.5), court = Math.floor(p * 3) % 4 === i % 4; if (T.hd) { const q = ch.age < 2 && court; if (q) T.trait([[x, y]], 15, { e: 1.9 * vu(a, R0, H)[2] }); else T.trait(ovale(x, y, 0.6 * vu(a, R0, H)[2]), 6, { e: 0.7 }); } else T.pt(x, y, ch.age < 2 && court ? 15 : 5); }
  chaises.filter((c) => c.av >= -0.15).forEach(chaise);
}
