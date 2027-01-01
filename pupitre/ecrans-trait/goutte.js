// UN FÛT, DE PRÈS : une goutte tombe à chaque coup et l'eau fait sa couronne, comme sur la photo d'Edgerton. L'accord
// change la goutte (aiguë : petite), le timbre découpe la couronne, le mordant la dresse et la déchire, le bruit jette
// des embruns. La goutte du prochain coup pend déjà en haut : on la voit venir.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { frappe, FUTS, prochaine, secondes } from './musique.js';
import { regard, tete } from './poulpe.js';

const macro = (nom, n) => ({ nom, de: 0, a: 100, app: `le ${n} du fût choisi`, clic: 'revient à la valeur du kit' });
export const FICHE = {
  titre: 'DRUM · HIT', figure: 'une goutte et sa couronne',
  molettes: [{ nom: 'TUNE', de: -24, a: 24, app: 'l’accord du fût choisi, en demi-tons', clic: 'revient à 0' }, macro('TONE', 'timbre'), macro('DRIVE', 'mordant'), macro('NOISE', 'bruit')],
  donnees: [
    { cle: 'fut', quoi: 'le rang du fût choisi (son nom : FUTS) ; −1 : tout le kit, et la goutte suit le kick', quand: 'quand il change' },
    { cle: 'coups', quoi: 'les coups de ce fût, leur force : le dernier et le prochain', quand: 'quand le motif change, puis la position' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 50, 55, 40], fut: 0, t: secondes(13.1) },
  tourne: { actif: 2, v: [0, 50, 90, 40], t: secondes(13.1) },
  boucle: 16,
};
const CX = 96, Y = 34, K = 0.25; // l'aplomb de la chute, le niveau de l'eau, l'inclinaison de la vue

function goutte(T, x, y, r, n) {
  const P = [...arc(x, y, r, r, 0.17, 0.83), ...bezier([x - r * 0.876, y - r * 0.48], [x - r * 0.5, y - r * 1.15], [x, y - r * 1.5], [x, y - r * 2.3], 10), ...bezier([x, y - r * 2.3], [x, y - r * 1.5], [x + r * 0.5, y - r * 1.15], [x + r * 0.876, y - r * 0.48], 10)];
  T.cacher(P); T.trait(P, n);
}

export function dessiner(T, { v, actif, fut: choisi }, t) {
  const fut = Math.max(0, choisi);
  const libre = actif < 0, part = (...q) => (libre || q.includes(actif) ? 1 : 0.5), [, timbre, mordant, bruit] = v.map((x) => x / 100), grosse = (24 - v[0]) / 48;
  const { age, force } = frappe(fut, t), suite = prochaine(fut, t), r = mel(1.6, 5.4, grosse);

  // la couronne : elle se dresse d'un coup, tient, et retombe. Ses pointes sont à égale distance ; celles du fond, entre
  const e = lisse(age / 0.7) * (1 - lisse((age - 1.4) / 1.6)), h = mel(8, 21, mordant) * mel(0.75, 1, force) * e;
  const N = 3 + Math.round(timbre * 3.4), rb = Math.round(mel(15, 19, grosse)), rr = rb + 7 * e, dent = mel(0.35, 0.8, mordant), n = 15 * part(1, 2) * borne(e * 1.6);
  const creux = (s) => { s -= Math.floor(s); return mel(Math.abs(Math.cos(Math.PI * s)), Math.abs(2 * s - 1) ** 2.2, borne(timbre * 1.6)); };
  const bord = (X, cote) => { const q = creux(((X + 1) / 2) * (N - 1) + (cote > 0 ? 0 : 0.5)); return [CX + X * (rr + 3 * mordant * e * q), Y + cote * rr * K * (1 - X * X) - h * (1 - dent + dent * q)]; };
  const suis = (f, m = 160) => Array.from({ length: m + 1 }, (_, i) => f((i / m) * 2 - 1));
  const perles = (cote) => {
    for (let k = 0; k < N - (cote < 0); k++) {
      const X = ((k + (cote < 0 ? 0.5 : 0)) / (N - 1)) * 2 - 1, [x, y] = bord(X, cote), l = 3 + grille((1 + 3 * mordant) * borne(age - 0.3) * [1, 0.4, 0.8][Math.round(Math.abs(X) * 7) % 3]), px = grille(x + X * l * 0.4), py = grille(y) - l;
      if (T.hd) T.trait([[x + X * l * 0.4, y - l]], n * (cote > 0 ? 1 : 0.65), { e: cote > 0 ? 3.3 : 1.6 });
      else if (cote > 0) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) T.pt(px + i, py + j, n * (i && j ? 0.6 : 1)); else T.pt(px, py, n * 0.65);
    }
  };
  // l'eau : le rond qui s'en va du coup, puis un autre
  for (const d of [0.4, 2.6]) { const R = rb + 9 + (age - d) * 6; if (age > d && R < 38) T.trait(arc(CX, Y, R, R * K), 9 * mel(0.6, 1, force) * part() * (1 - ((R - 18) / 22) ** 3)); }
  if (h > 1.5) {
    const fond = suis((X) => bord(X, -1)), face = suis((X) => bord(X, 1)), pied = suis((X) => [CX - X * rb, Y + rb * K * Math.sqrt(1 - X * X)]);
    const flancs = [-1, 1].map((c) => bezier([CX + c * rb, Y], [CX + c * (rb + 1), Y - h * 0.5], [CX + c * (rr - 1), Y - h * 0.6], bord(c, 1)));
    const loin = (p) => { let m = 1e9, q; for (const f of flancs[1]) { const d = Math.abs(f[1] - p[1]); if (d < m) { m = d; q = f; } } return Math.abs(p[0] - CX) < q[0] - CX - (T.hd ? 0.4 : 2.4); }; // un trait s'arrête avant le flanc
    const coupe = (P, g) => { let q = []; for (const p of [...P, null]) if (p && loin(p)) q.push(p); else { if (q.length > 8) T.trait(q, g); q = []; } };
    T.cacher([...fond, ...face.slice().reverse()]); coupe(fond, n * 0.42); perles(-1);
    T.cacher([...face, ...pied]); T.trait(pied, n * 0.5); coupe(face, n); flancs.forEach((f) => T.trait(f, n)); perles(1);
  }
  // les embruns : jetés autour, chacun sur sa courbe
  for (let i = 0; i < grille(bruit * 90); i++) {
    const a = age - 0.1 - hasard(i, 5) * 0.3, w = (((i * 0.618) % 1) - 0.5) * 2, x = CX + w * (rb + 4 + a * 17), y = Y - 3 - a * mel(34, 20, Math.abs(w)) * mel(0.4, 1.15, hasard(i, 2)) + a * a * 7.5;
    if (a > 0 && a < 3 && y < Y + 4 && (y > 20 || x > 62)) T.pt(x, y, mel(15, 7, hasard(i, 6)) * mel(0.6, 1, force) * part(3) * (1 - (a / 3.2) ** 2));
  }

  // le coup : la goutte vient d'entrer, l'eau se creuse
  if (age < 0.5) T.trait(arc(CX, Y, 6 + age * 22, (6 + age * 22) * K), 15 * part() * (1 - age * 1.6));
  // la goutte : celle du prochain coup se forme en haut, puis tombe
  const neuve = lisse(age / 0.9), chute = borne(1 - suite.dans / 1.1);
  if (neuve > 0.2) { const y = mel(r * 2.3 + 1, Y, chute * chute); if (chute > 0) T.trait([[CX, 0], [CX, y - r * 2.3 - 2]], (u) => mel(0, 7, u) * chute); goutte(T, CX, y, r * neuve, 15 * part(0)); }

  fin(T, 1, 1, FUTS[choisi] ?? 'KIT', 4, libre ? 15 : 8);
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, 45, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 51, (i ? '' : v[0] > 0 ? '+' : '') + v[i], 3, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle prend son bain à côté. Elle suit la goutte des yeux, plonge au coup, et les ronds la soulèvent. */
export function cachette(T, { fut: choisi }, t, vie) {
  const fut = Math.max(0, choisi);
  if (!vie) return;
  const { age } = frappe(fut, t), suite = prochaine(fut, t), chute = borne(1 - suite.dans / 1.1), plonge = age < 0.9 ? Math.sin(borne(age / 0.9) * Math.PI) : 0, houle = grille(1.5 * Math.sin(borne((age - 1.8) / 1.6) * Math.PI));
  const x = 47, y = 38 - houle, h = mel(8, 0, vie) + 8 * plonge;
  T.fenetre(0, 0, 127, y); const C = { x, y: y + 3 + h, r: 4.6 }; if (h < 7.5) { const P = tete(C); T.cacher(P.filter((q) => q[1] <= y)); T.trait(P, 15); T.fenetre(0, 0, 127, y - 1); regard(T, C, 'ouverts', { du: 2.4, dv: mel(2.5, -1, chute) }); } T.fenetre();
  for (const c of [-1, 1]) T.trait(arc(x, y, 8 + 3 * plonge, 3, c > 0 ? 0.2 : 0.55, c > 0 ? 0.45 : 0.8), 10 * vie);
}
