// REVERB : une nef, vue depuis l'entrée. Le type est la forme des arcs, la taille leur nombre, jusqu'au chœur ; le déclin
// dit jusqu'où ils restent allumés. À chaque note, la lumière part au fond et revient.
import { arc, borne, grille, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { note, secondes } from './musique.js';

const TYPES = ['ROOM', 'CHAMBER', 'HALL', 'PLATE', 'CHURCH', 'SPRING'];
export const FICHE = {
  titre: 'EFFECT · REVERB', figure: 'la nef d’une cathédrale',
  molettes: [
    { nom: 'TYPE', choix: TYPES, app: 'la sorte de réverbe', clic: 'revient à HALL' },
    { nom: 'SIZE', de: 0, a: 100, app: 'la taille', clic: 'revient à la valeur du type' },
    { nom: 'DECAY', de: 0.1, a: 30, app: 'le déclin, en secondes (exponentiel)', clic: 'tenu : le déclin sans fin' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'coupe l’effet, ou le remet' },
  ],
  donnees: [
    { cle: 'piste', quoi: 'le nom de la piste', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, et les notes de la piste (l’âge de la dernière, sa force)', quand: 'message position, et à chaque note' },
  ],
  repos: { v: [4, 100, 5, 70], piste: 'CHORDS', t: secondes(1.6) },
  tourne: { actif: 2, v: [4, 100, 18, 70], t: secondes(1.6) },
  boucle: 16,
};
const CX = 32, FUITE = 30;

/** Un arc de la nef : demi-largeur w, sommet a, pied b. */
function arche(type, w, a, b) {
  const x = CX, h = b - a;
  switch (type) {
    case 0: return [[x - w, b], [x - w, a], [x + w, a], [x + w, b]];
    case 1: return [[x - w, b], [x - w, a + h * 0.28], ...arc(x, a + h * 0.28, w, h * 0.28, -0.25, 0.25), [x + w, b]];
    case 2: return [[x - w, b], [x - w, a + Math.min(w, h * 0.75)], ...arc(x, a + Math.min(w, h * 0.75), w, Math.min(w, h * 0.75), -0.25, 0.25), [x + w, b]];
    case 3: { const c = Math.round(w * 0.5); return [[x - w, b], [x - w, a + c], [x - w + c, a], [x + w - c, a], [x + w, a + c], [x + w, b]]; }
    case 4: { const s = a + h * 0.76, q = []; for (let i = 0; i <= 24; i++) { const u = (i / 24) * (Math.PI / 3); q.push([x + w - 2 * w * Math.cos(u), s - ((s - a) / Math.sin(Math.PI / 3)) * Math.sin(u)]); } // deux arcs qui se rejoignent en pointe
      const g = q.map(([X, Y]) => [2 * x - X, Y]); return [[x + w, b], ...g, ...q.reverse(), [x - w, b]]; }
    default: { const r = h / 2; return arc(x, a + r, w * 0.76, r, 0, 1); }
  }
}

export function dessiner(T, { v, actif, piste }, t) {
  const [type, taille, declin, part] = v, libre = actif < 0, n = Math.round(mel(1, 6, taille / 100)), q = note(piste, t);
  const reste = borne(Math.log(declin / 0.1) / Math.log(300)), allumes = mel(0.6, n, reste), mix = mel(0.3, 1, part / 100);
  // la lumière va au fond et revient, en quatre pas ; elle s'attarde avec le déclin
  const onde = (k) => { const aller = k * 0.35, retour = (2 * n - k) * 0.35; return q.f * Math.max(...[aller, retour].map((d) => (q.age < d ? 0 : Math.exp(-(q.age - d) * mel(2.5, 0.5, reste))))); };
  const S = Array.from({ length: n }, (_, k) => [1, 0.77, 0.57, 0.4, 0.27, 0.17][k]), pied = (s) => FUITE + Math.round(16 * s), larg = (s) => Math.round((type === 4 ? 23 : 30) * s);
  for (const c of [-1, 1]) if (n > 1 && type !== 5) T.trait([[CX + c * larg(1), pied(1)], [CX + c * larg(S[n - 1]), pied(S[n - 1])]], (libre ? 5 : 3));
  S.forEach((s, k) => T.trait(arche(type, larg(s), FUITE - grille(29 * s), pied(s)), Math.max(3, mel(4, 13, borne(allumes - k)) * mix * (libre || actif === 3 ? 1 : 1.15) + 7 * onde(k) * mix)));
  // le chœur : un point de lumière
  T.pt(CX, FUITE, 15 * mix);

  fin(T, 69, 1, 'REVERB', 3, libre ? 15 : 6);
  petitAuCentre(T, 16, 51, 'TYPE', grisMot(actif, 0)); petitAuCentre(T, 16, 58, TYPES[type], grisNombre(actif, 0));
  petitAuCentre(T, 48, 51, 'SIZE', grisMot(actif, 1)); petitAuCentre(T, 48, 58, String(taille), grisNombre(actif, 1));
  const d = declin < 10 ? declin.toFixed(1) : String(Math.round(declin)), w = largeurFin(d, 4), x = grille(80 - (w + 5) / 2);
  petitAuCentre(T, 80, 39, 'DECAY', grisMot(actif, 2)); fin(T, x, 46, d, 4, grisNombre(actif, 2)); petit(T, x + w + 2, 58, 'S', grisMot(actif, 2));
  petitAuCentre(T, 112, 39, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 46, part, 4, grisNombre(actif, 3));
}

/** La pieuvre cachée : elle sonne la cloche. Pendue à la corde, elle tire à chaque note, et la corde la remonte. */
export function cachette(T, { piste }, t, vie) {
  if (vie <= 0) return;
  const q = note(piste, t), monte = q.age < 0.7 ? 0 : 5.5 * Math.sin(Math.min(1, (q.age - 0.7) / 3.6) * Math.PI) * q.f, x = CX, sol = 47 - monte - 52 * (1 - vie), C = { x: x - 5.6, y: sol - 4, r: 3.8, rot: 0.02 + 0.006 * monte }, main = C.y - 9;
  // du noir autour d'elle et de la corde, puis la corde, qui monte se perdre dans la voûte
  if (T.hd) { // le noir suit sa silhouette, et la corde passe devant les arcs
    T.cacher(tete({ ...C, r: 7.4, y: C.y + 2.6 }).map(([a, b]) => [Math.min(a, x), b])); T.cacher([[C.x - 7, C.y - 0.6], [x + 0.5, C.y - 0.6], [x + 0.5, sol + 1], [C.x - 7, sol + 1]]); T.trait([[x, -1], [x, Math.max(0, sol)]], 9);
    const a = place(C, -3, 0), b = place(C, 3, 0); T.trait([...souple([[C.x - 4.7, C.y + 2.2 + monte * 0.2], [C.x - 3.2, C.y + 3.6], [C.x - 1.7, C.y + 2.6], a], 14), ...tete(C).slice(1, -1), ...souple([b, [b[0] + 0.9, b[1] + 2.4], [b[0] + 2.6, b[1] + 1.8], [x - 0.5, C.y - 3], [x, main]], 14)], 15);
    T.trait([[x, main], [x, main + 1.6]], 15, { e: 1.7 }); regard(T, C, q.age < 0.9 ? 'clos' : 'ouverts', { dv: 1 }); return;
  }
  T.cacher([[x - 11, main - 1], [x + 2, main - 1], [x + 2, sol + 1], [x - 11, sol + 1]]); T.cacher([[x - 1.6, -1], [x + 1.6, -1], [x + 1.6, main], [x - 1.6, main]]);
  T.trait([[x, 0], [x, Math.max(0, sol)]], 9);
  T.trait([...souple([[C.x - 4.5, C.y + 2.6 + monte * 0.2], [C.x - 2.6, C.y + 3.8], [C.x - 1, C.y]], 5), ...tete(C), ...souple([[C.x + 1, C.y], [C.x + 2.2, C.y + 2.6], [x - 0.6, C.y - 0.5], [x, C.y - 5], [x, main]], 6)], 15);
  T.pt(x, main, 15); regard(T, C, q.age < 0.9 ? 'clos' : 'ouverts', { dv: 1 });
}
