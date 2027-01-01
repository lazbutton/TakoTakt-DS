// UN FÛT, L'INSTANT D'APRÈS : les ronds que son coup laisse sur l'eau, vus de biais. Chaque double croche est un rond :
// clair si le fût a joué, à peine là sinon. On lit donc le rythme du centre vers le bord. L'attaque fait sauter la perle,
// le déclin porte les ronds plus loin, la largeur les étire, l'espace les fait revenir des deux bords.
import { arc, borne, mel } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from './lettres.js';
import { FUTS, frappe, pas, RYTHME, secondes } from './musique.js';
import { regard, tete } from './poulpe.js';

const macro = (nom, n) => ({ nom, de: 0, a: 100, app: `${n} du fût choisi`, clic: 'revient à la valeur du kit' });
export const FICHE = {
  titre: 'DRUM · TAIL', figure: 'des ronds dans l’eau',
  molettes: [macro('SNAP', 'l’attaque'), macro('DECAY', 'le déclin'), macro('WIDTH', 'la largeur'), macro('SPACE', 'l’espace')],
  donnees: [
    { cle: 'fut', quoi: 'le rang du fût choisi (son nom : FUTS) ; −1 : tout le kit, et l’eau suit le kick', quand: 'quand il change' },
    { cle: 'coups', quoi: 'les coups de ce fût, leur force', quand: 'quand le motif change' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [40, 70, 80, 35], fut: 0, t: secondes(13) },
  tourne: { actif: 3, v: [40, 70, 80, 80], t: secondes(13) },
  boucle: 16,
};
const CX = 64, CY = 43, RY = 20, PAS = 3; // un rond avance de trois points en hauteur par pas : jamais deux plus près

export function dessiner(T, { v, actif, fut: choisi }, t) {
  const fut = Math.max(0, choisi);
  const libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.5), [attaque, declin, largeur, espace] = v.map((x) => x / 100), p = pas(t), ici = Math.floor(p);
  const k = mel(1.15, 3.1, largeur), loin = mel(7, 24, declin), force = (s) => +((RYTHME[fut] ?? RYTHME[0])[((s % 16) + 16) % 16].replace?.('.', 0) ?? 0) / 9;
  // ce que vaut un rond : son coup, sinon l'écho des deux d'avant
  const clair = (s) => Math.max(force(s), force(s - 1) * 0.62, force(s - 2) * 0.42);
  for (let i = 0; i < 24; i++) {
    const s = ici - i, h = (p - s) * PAS, q = clair(s); if (!q) continue;
    if (h < loin && h > 0.8 && h < RY + 1) T.trait(arc(CX, CY, h * k, h), mel(15, 5, h / loin) * mel(0.35, 1, q) * Math.max(part(1), part(2)) * borne((loin - h) / 2)); // clair au centre, sombre au loin
    // l'espace : le rond revient des deux bords
    const w = (h - 11) * 2.4, e = espace * 44; T.fenetre(0, 28, 127, 57);
    if (w > 0 && w < e) for (const c of [-1, 1]) T.trait(arc(CX + c * 110, CY, 46 + w, (46 + w) * 0.42, c < 0 ? 0.05 : 0.55, c < 0 ? 0.45 : 0.95), (_, x, y) => mel(actif === 3 ? 15 : 10, 5, w / e) * mel(0.4, 1, q) * part(3) * borne((e - w) / 4) * borne((16 - Math.abs(y - CY)) / 5)); T.fenetre();
  }
  // la perle : l'attaque la fait sauter, au bout de son jet
  const { age, force: f } = frappe(fut, t), haut = attaque * 38 * f, vol = 2.4, u = borne(age / vol), y = CY - 2 - haut * 4 * u * (1 - u), n = 15 * part(0), l = CY - y;
  if (u < 1 && l > 4) {
    T.trait([[CX, CY], [CX, y + (T.hd ? 2.6 : 4)]], (q) => mel(1, 0.4, q) * n);
    if (T.hd) T.trait([[CX, y]], n, { e: 5.6 }); else { T.cacher(arc(CX, y, 3.4)); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const d = i * i + j * j; if (d < 6) T.pt(CX + i, y + j, n * (d < 3 ? 1 : d < 5 ? 0.85 : 0.3)); } }
  } else T.pt(CX, CY, n);

  FICHE.molettes.forEach(({ nom }, i) => { const x = 16 + i * 32, y = i % 3 ? 1 : 7; petitAuCentre(T, x, y, nom, grisMot(actif, i)); finAuCentre(T, x, y + 7, String(v[i]), 3, grisNombre(actif, i)); });
  petit(T, 1, 58, FUTS[choisi] ?? 'KIT', libre ? 15 : 6);
}

/** La pieuvre cachée : elle est sous la perle. À chaque coup, c'est elle qui la lance, d'un coup de tête, et la rattrape. */
export function cachette(T, { v, fut: choisi }, t, vie) {
  const fut = Math.max(0, choisi);
  if (!vie) return;
  const { age, force: f } = frappe(fut, t), haut = v[0] * 0.38 * f, u = borne(age / 2.4), elan = age < 0.5 ? -2 * Math.sin((age / 0.5) * Math.PI) : u >= 1 ? 1.6 * Math.exp(-(age - 2.4) * 2) : 0;
  const y = CY + 4, C = { x: CX, y: y + 3.4 + mel(12, 0, vie) + elan, r: 5.4 }, P = tete(C), sommet = C.y - (27 * C.r) / 11;
  T.cacher(T.hd ? arc(CX, CY + 1.5, 11.5 * vie, 5.6 * vie) : arc(CX, y - 3, 12 * vie, 9 * vie)); if (u < 1) T.trait([[CX, y - 4], [CX, CY - haut * 4 * u * (1 - u) + 3]], 7 * vie); T.fenetre(0, 0, 127, y); T.cacher(P.filter((q) => q[1] <= y)); T.trait(P, 15); T.fenetre(0, 0, 127, y - 1); regard(T, C, 'ouverts', { dv: 2.4 }); T.fenetre();
  T.trait(arc(CX, y, 10, 3.4, 0.22, 0.78), 11 * vie);
  if (u >= 1 || haut * 4 * u * (1 - u) < 5) { const b = arc(CX, sommet - 3, 2); T.cacher(b); T.trait(b, 15 * vie, { e: 1.5 }); }
}
