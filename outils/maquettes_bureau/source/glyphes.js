// Les trois appareils où vit un morceau, au même trait que le reste : la DS, le téléphone, le Mac. (x, y) : leur milieu ; `z` : leur taille.
import { forme, grain, trait } from './ds/outils.js';
import { bezier } from './ds/dessins/toile.js';
const T = (E, x, y, z) => ({ f: (a, b, l, h, n, r = 2, t = null) => forme(E, x + a * z, y + b * z, l * z, h * z, n, { r: r * z, teinte: t }), l: (P, n, o = {}) => trait(E, P.map(([a, b]) => [x + a * z, y + b * z]), n, o), g: (a, b, n, r = 0.8, t = null) => grain(E, x + a * z, y + b * z, n, r, t) });
export const GLYPHES = {
  DS: (E, x, y, n, z = 1, t = null) => { const q = T(E, x, y, z); q.f(-8, -9, 16, 9, n, 2, t); q.f(-8, 0, 16, 9, n, 2, t); if (z > 1.4) { q.f(-5, -7.4, 10, 5.6, n * 0.6, 0.6, t); q.f(-5, 1.6, 10, 5.6, n * 0.6, 0.6, t); } },
  PHONE: (E, x, y, n, z = 1, t = null) => { const q = T(E, x, y, z); q.f(-5, -9, 10, 18, n, 2.4, t); if (z > 1.4) q.l([[-1.4, -7.2], [1.4, -7.2]], n * 0.7, { teinte: t }); },
  MAC: (E, x, y, n, z = 1, t = null) => { const q = T(E, x, y, z); q.f(-9.5, -8, 19, 13, n, 1.6, t); q.l([[-12, 7], [12, 7]], n, { teinte: t }); },
  /** Une fiche au bout de son fil : un plugin. */
  PRISE: (E, x, y, n, z = 1) => { const q = T(E, x, y, z), b = (p0, p1, p2, p3) => bezier(p0, p1, p2, p3, 8); q.l([[-3.4, -15], [-3.4, -8]], n); q.l([[3.4, -15], [3.4, -8]], n); q.l([[-7, -8], [7, -8], [7, -2], ...b([7, -2], [7, 5], [1.4, 4], [1.4, 9]), [-1.4, 9], ...b([-1.4, 9], [-1.4, 4], [-7, 5], [-7, -2]), [-7, -8]], n); q.l([[0, 9], [0, 18]], n); },
};
