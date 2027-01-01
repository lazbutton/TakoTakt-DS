// AU REPOS : un mur rayé. Elle est devant ; elle s'efface, il ne reste que ses yeux ; ils se ferment. Plus rien, sinon les rayures
// qui bougent quand elle passe. Les yeux se rouvrent ailleurs : la tête en bas. Puis tout contre nous, énormes.
import { bezier, borne, grille, lisse, mel } from './toile.js';
import { bras, corps, place, regard } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 240;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre se camoufle',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'de combien le mur est décalé, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(48) }, tourne: { t: secondes(176) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };
/** Ses trois places. `corps` : ce qu'on voit d'elle ; `oeil` : quand ses yeux sont ouverts ; `clin` : quand elle cligne ; `vers` : où elle regarde. */
const LA = [
  { x: 32, y: 45, r: 11, sol: 62, corps: [[-24, 0], [-8, 1], [26, 1], [44, 0]], oeil: [-18, 68], clin: [6, 55], vers: [[10, 0], [13, -2.4], [18, -2.4], [21, 2.4], [26, 2.4], [29, 0], [46, 0], [49, 2.4], [56, 2.4], [59, -2.4], [65, -2.4], [67, 0]] },
  { x: 98, y: 18, r: 11, sol: 1, envers: true, corps: [[108, 0], [120, 1], [134, 1], [146, 0]], oeil: [98, 154], clin: [103, 127, 149], vers: [[104, 0], [107, 2.4], [114, 2.4], [117, 0], [150, 0]] },
  { x: 64, y: 104, r: 46, corps: [[184, 0], [194, 0.42], [200, 0.42], [205, 0]], oeil: [164, 207], clin: [172, 189, 190.6], vers: [[174, 0], [177, -1.6], [181, -1.6], [184, 1.4], [188, 1.4], [191, 0]] },
];
/** La bosse qu'elle fait dans les rayures : [moment, x, y, rayon, force]. Entre deux places, elle glisse, à peine visible. */
const BOSSE = [[-14, 32, 29, 15, 0.9], [68, 32, 29, 15, 0.9], [74, 32, 29, 15, 0.28], [92, 98, 34, 15, 0.28], [98, 98, 34, 15, 0.9], [153, 98, 34, 15, 0.9], [158, 98, 34, 15, 0.28], [163, 64, 40, 30, 0.35], [168, 64, 38, 44, 1], [206, 64, 38, 44, 1], [213, 60, 34, 22, 0.28], [222, 32, 29, 15, 0.28], [226, 32, 29, 15, 0.9]];

export function dessiner(T, { place: pl = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, q = p > 212 ? p - B : p, dx = Math.round(pl * 8), b = [1, 2, 3, 4].map((k) => cle(p, BOSSE.map((e) => [e[0], e[k]])));
  const vu = LA.map((e) => cle(e.x === 32 ? q : p, e.corps));
  // les rayures : son corps les gonfle, comme une loupe ; quand on la voit, elles passent derrière elle
  const hx = b[0] + dx, tetes = LA.map((e) => place({ ...e, x: e.x + dx, rot: e.envers ? 0.5 : 0 }, 0, 16)), plein = (x, y) => LA.reduce((m, e, i) => { if (!vu[i] || e.r > 20) return m; const c = tetes[i], n = Math.abs(x - e.x - dx) < 3.6 && (e.envers ? y < 20 : y > 40); return Math.hypot(x - c[0], y - c[1]) < 11.5 || n ? Math.max(m, vu[i]) : m; }, 0);
  for (let y0 = 2 + ((pl * 3) | 0); y0 < 64; y0 += 7) {
    const L = []; for (let x = 0; x <= 128; x += 2) { const u = (x - hx) / b[2], w = (y0 - b[1]) / b[2], d = Math.hypot(u, w), k = d < 1.5 ? b[3] * 0.62 * (0.5 + 0.5 * Math.cos((d / 1.5) * Math.PI)) : 0; L.push([x, y0 + (y0 - b[1]) * k]); }
    T.trait(L, (_, x, y) => 3.2 * (1 - plein(x, y)));
  }
  LA.forEach((e, i) => {
    const h = e.x === 32 ? q : p, C = { x: e.x + dx, y: e.y, r: e.r }, R = { ...C, rot: e.envers ? 0.5 : 0 }, [o, f] = e.oeil;
    if (vu[i] > 0.05) { const s = e.envers ? 2 * e.y - e.sol : e.sol ?? 200, P = corps(C, bras(C, -1, { sol: s }), bras(C, 1, { sol: s })); T.trait(e.envers ? P.map(([x, y]) => [x, 2 * e.y - y]) : P, 11 * vu[i]); }
    if (h < o || h > f) return;
    const clos = h < o + 1 || h > f - 1.2 || e.clin.some((c) => Math.abs(h - c) < 0.5), n = 15 * borne(Math.min((h - o) * 2 + 0.3, (f - h) * 2 + 0.3)), du = cle(h, e.vers);
    if (e.r < 20) regard(T, R, clos ? 'clos' : 'ouverts', { du: e.envers ? -du : du, n });
    else for (const c of [-1, 1]) { const X = grille(C.x + c * 19 + du * 3), Y = 40; if (clos) T.trait(T.hd ? bezier([X - 5, Y + 1], [X - 2.5, Y + 3], [X + 2.5, Y + 3], [X + 5, Y + 1]) : [[X - 5, Y + 2], [X + 5, Y + 2]], n, { e: T.hd ? 1.6 : 1 }); else if (T.hd) T.carre(X, Y, 7, n); else for (let j = 0; j < 7; j++) T.trait([[X - 3, Y - 3 + j], [X + 3, Y - 3 + j]], n); }
  });
}
