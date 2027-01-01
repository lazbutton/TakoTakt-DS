// LIVE, en images, avec elle : le fil. Elle marche, un pas par kick, sur un fil qui est la ligne de basse : il monte et
// descend avec les notes, et vibre sous ses pieds. Son balancier penche avec la mélodie ; à ses bouts, deux fanions que
// l'arpège agite. La caisse la fait sauter. Loin dessous, une ville : un immeuble par piste, qui s'allume quand elle joue ;
// le charley fait briller les étoiles.
import { borne, grille, hasard, lisse, mel } from './toile.js';
import { corps, place, regard, souple, tete } from './poulpe.js';
import { frappe, note, NOTES, pas, PISTES, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la pieuvre funambule',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus : autant d’immeubles', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la pente du fil, les sauts, la hauteur de la ville', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'les notes de chaque piste, une mesure d’avance pour la basse : hauteur, longueur, force, pas', quand: 'à chaque mesure' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(2) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(4.9) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, X = 58;
/** En haute définition : une étoile à quatre branches fines, et un point de la taille qu'on veut. */
const etoile = (T, x, y, r, n, rot = 0) => { const P = []; for (let k = 0; k < 4; k++) { const a = k * TOUR / 4 + rot, b = a + TOUR / 4; for (let j = 0; j < 8; j++) { const u = j / 8, v = 1 - u, c = 0.09 * 2 * u * v; P.push([x + r * (v * v * Math.sin(a) + u * u * Math.sin(b) + c * (Math.sin(a) + Math.sin(b))), y - r * (v * v * Math.cos(a) + u * u * Math.cos(b) + c * (Math.cos(a) + Math.cos(b)))]); } } P.push(P[0]); T.trait(P, n, { e: 0.6 }); rondPlein(T, x, y, Math.max(0.35, r * 0.13), n); };
const rondPlein = (T, x, y, r, n) => T.trait([[x, y]], n, { e: (2 * r) / mel(0.56, 0.84, borne(n / 15)) });
/** En haute définition : un bras qui part du cou sans cassure. `pts` : ses points, le premier au cou. */
const lie = (C, q, pts) => souple([place(C, q * 3.9, 2.6), place(C, q * 3, 0), ...pts.slice(1)]).slice(8);
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : les pas de leurs notes. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]];

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k = kit ? frappe(0, t) : { age: 99, force: 0 }, ca = kit ? frappe(1, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99;
  // les étoiles
  for (let i = 0; i < 14; i++) { if (i === 9) continue; const x = grille(127 * hasard(i, 11)), y = grille(30 * hasard(i, 12)), e = i % 2 === Math.floor(mod(p, 8) / 4) ? Math.exp(-ch * 0.9) : 0; if (T.hd) { if (e > 0.1) etoile(T, x, y, 0.7 + 2.6 * e * mel(0.6, 1, energie), mel(5, 15, e)); else rondPlein(T, x, y, mel(0.28, 0.5, hasard(i, 13)), 5); continue; } T.pt(x, y, mel(4, 15, e)); if (e > 0.35 && energie > 0.5) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(x + a, y + b, 10 * e); }
  // la ville : un immeuble par piste
  const l = 128 / nb;
  if (T.hd) { const Q = [[-1, 60]]; for (let i = 0, x = -1; x < 129; i++) { const h = 54 + 5.5 * hasard(i, 61), w = 3 + 4.5 * hasard(i, 62); Q.push([x, h], [x + w, h]); x += w; } T.trait(Q, 3, { e: 0.8 }); } // d'autres quartiers, plus loin
  for (let i = 0; i < nb; i++) {
    const joue = jouent[i] ?? 1, P = PISTES[i], a = !joue ? 99 : P?.kit ? k.age : P ? note(P.nom, t).age : Math.min(...AUTRES[i - 5].map((s) => mod(p - s, 16))), e = Math.exp(-a * 0.55);
    const w = Math.round(l * mel(0.5, 0.72, hasard(i, 2))), x = grille(l * (i + 0.5) - w / 2), h = Math.round(mel(5, 8, hasard(i, 4)) + mel(0, 5, energie) * hasard(i, 9)) + 1, y = 64 - h, g = mel(4, 9, e);
    if (T.hd) { // un toit à chacun, de vraies fenêtres
      T.cacher([[x, 66], [x, y], [x + w, y], [x + w, 66]]); T.trait([[x, 66], [x, y], [x + w, y], [x + w, 66]], g); const m = x + w / 2;
      if (i % 3 === 1) { T.trait([[m, y], [m, y - 4]], g, { e: 0.8 }); T.trait([[m - 1.2, y - 2.6], [m + 1.2, y - 2.6]], g, { e: 0.7 }); T.trait([[m, y - 4.2]], mel(5, 15, e), { e: 1.3 }); } else if (i % 3 === 0) { T.trait([[x + w * 0.2, y], [x + w * 0.2, y - 1.8], [x + w * 0.55, y - 1.8], [x + w * 0.55, y]], g * 0.8, { e: 0.8 }); } else { const a = x + w * 0.72; T.trait([[a - 1.5, y - 1], [a - 1.5, y - 3], [a, y - 4], [a + 1.5, y - 3], [a + 1.5, y - 1], [a - 1.5, y - 1]], g * 0.8, { e: 0.8 }); for (const c of [-1, 1]) T.trait([[a + c, y - 1], [a + c, y]], g * 0.8, { e: 0.8 }); }
      const nc = Math.max(1, Math.floor((w - 1.6) / 2.7)), d = (w - nc * 2.7) / 2 + 1.35; for (let c = 0; c < nc; c++) for (let v = y + 2.3, r = 0; v < 65; v += 2.9, r++) { const on = e > 0.12 && hasard(c * 3 + Math.round(p - a), r + i * 7) < 0.55; T.carre(x + c * 2.7 + d, v, 1.05, on ? mel(5, 15, e) : 2.6, 1.45); } continue;
    }
    T.trait([[x, 64], [x, y], [x + w, y], [x + w, 64]], g); if (i % 3 === 1) T.trait([[x + (w >> 1), y], [x + (w >> 1), y - 3]], g);
    for (let u = x + 2, c = 0; u <= x + w - 2; u += 3, c++) for (let v = y + 2, r = 0; v < 64; v += 3, r++) if (e > 0.12 && hasard(c * 3 + grille(p - a), r + i * 7) < 0.55) T.pt(u, v, 15 * e);
  }
  // le fil : la hauteur de la basse, de note en note ; il avance d'un pas de marche par kick
  const haut = mel(3, 5.5, energie), V = 5, B = NOTES.BASS, niveauDe = (n) => 44 - ((n - 42) / 7) * haut;
  const fil = (x) => { if (!jouent[1]) return 44; const q = p + (x - X) / V, i = Math.floor(q / 16); let av = null, ap = null; for (let m = i - 1; m <= i + 1; m++) for (const z of B) { const s = z.p + 16 * m; if (s <= q) av = { s, n: z.n }; else if (!ap) ap = { s, n: z.n }; } return mel(niveauDe(av.n), niveauDe(ap.n), lisse((q - av.s) / (ap.s - av.s))); };
  const b = jouent[1] ? note('BASS', t) : { age: 99, f: 0 }, vib = mel(1.2, 2.8, energie) * k.force * Math.exp(-k.age * 0.8), y = (x) => fil(x) + vib * Math.cos(k.age * 4) * Math.exp(-(((x - X) / 22) ** 2)) + 0.8 * Math.sin((x - X) * 0.8) * Math.exp(-b.age * 0.8) * b.f * borne(Math.abs(x - X) / 12);
  const F = []; for (let x = -1; x <= 128; x++) F.push([x, y(x)]); T.trait(F, (_, x) => mel(7, 15, Math.exp(-b.age * 0.6) * borne(1 - Math.abs(x - X) / 40)));
  // elle : un pas par kick, un pied qui passe devant l'autre ; la caisse la soulève
  const r = mel(8.4, 9, energie), kk = r / 11, u = mod(p, 4) / 4, pasAvant = kit ? lisse(u / 0.45) : 0.5 + 0.5 * Math.sin((p / 8) * TOUR), pair = Math.floor(p / 4) % 2, saut = mel(1.5, 6, energie) * ca.force * Math.sin(Math.PI * borne(ca.age / 2.8)), ecrase = k.force * Math.exp(-k.age * 1.4) * mel(0.04, 0.12, energie);
  const pied = (s) => { const avant = mel(-4, 4, s ? pasAvant : 1 - pasAvant), leve = s ? 3.5 * Math.sin(Math.PI * pasAvant) : 0; return [X + avant, y(X + avant) - (kit ? leve : 0) - saut]; };
  const g = pied(pair === 0), d = pied(pair === 1), cou = Math.min(y(X - 4), y(X + 4)) - 14 * kk - saut;
  const m = jouent[3] ? note('MELODY', t) : null, cible = (n) => (n - 73.5) / 5, M = NOTES.MELODY, i0 = m ? M.findIndex((q) => q.n === m.n) : 0, pente = m ? mel(cible(M[mod(i0 - 1, M.length)].n), cible(m.n), lisse(m.age / 2)) * mel(0.03, 0.06, energie) : 0.03 * Math.sin((p / 16) * TOUR);
  const C = { x: X, y: cou, r, rot: -pente * 0.35 + 0.008 * Math.sin((p / 8) * TOUR), ey: 1 - ecrase, ex: 1 + ecrase };
  // le balancier passe devant elle, à bout de bras
  const long = mel(34, 48, energie), c = Math.cos(-pente * TOUR), s = Math.sin(-pente * TOUR), Y = cou + 5 * kk, barre = (v, h = 0) => [X + v * c - h * s, Y + v * s + h * c + (Math.abs(v) / long) ** 2 * (4 - 1.5 * saut * 0.4)];
  const main = (q) => { const a = barre(q * 19 * kk, -1); return [[X + q * 3 * kk, cou], [X + q * 7 * kk, cou + 2.2 * kk], [X + q * 14 * kk, mel(cou, a[1], 0.55) - 0.5], a, [a[0] + q * 0.6, a[1] + 3]]; };
  const jambe = (q, [a, h]) => T.trait(souple([[X + q * 1.6 * kk, cou + 1.5], [mel(X + q * 3.5, a, 0.4), mel(cou, h, 0.55)], [a, h - 1], [a + 2.5, h - 1]]), 15); jambe(-1, g); jambe(1, d);
  T.cacher(tete(C)); T.trait(T.hd ? corps(C, lie(C, -1, main(-1)), lie(C, 1, main(1))) : corps(C, souple(main(-1)), souple(main(1))), 15); regard(T, C, ca.age < 2 && energie > 0.5 ? 'surpris' : 'ouverts', { du: 1.5, dv: -1 });
  T.trait(Array.from({ length: 31 }, (_, i) => barre(mel(-long, long, i / 30))), 11);
  const ar = jouent[2] ? note('ARP', t) : { age: 99, f: 0 }, bat = ar.f * Math.exp(-ar.age * 0.7); for (const q of [-1, 1]) { const [a, h] = barre(q * long), z = 1.5 + 2.5 * bat; if (T.hd) { const f = (v) => Array.from({ length: 13 }, (_, i) => { const u = i / 12, w = 8 + z * 0.5; return [a - w * u, h + mel(v, 4 - z + 1, u) + (0.5 + 1.5 * bat) * Math.sin(u * 7 - (p / 2) * TOUR) * u]; }), P = [...f(0), ...f(6).reverse(), [a, h]], n = mel(7, 15, bat); T.cacher(P); T.trait(P, n, { e: 0.9 }); rondPlein(T, a, h, 0.85, n); continue; } T.trait([[a, h], [a - 8 - z * 0.5, h + 4 - z], [a, h + 6], [a, h]], mel(7, 15, bat)); }
}
