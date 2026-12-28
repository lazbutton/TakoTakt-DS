// Les traits de quelques pages de la maquette, en points de 1/16 de pixel, pour la ROM d'essai : source/donnees.h.
// Pour chacune : le dessin (sans ses lettres), les lettres, l'écran du bas (sans ses lettres), ses lettres. Les courbes sont
// allégées (un point de moins quand le trait n'y bouge pas de plus de 0,12 pixel) : c'est ce que ferait la version en C.
import { writeFileSync } from 'node:fs';
import { Vue } from '../ecran.js';
import { preparer, rendre } from '../pages.js';
import { PAGES } from '../planche.mjs';
import { neuf } from '../morceau.js';
const NOMS = ['live-jouer', 'pas-basse', 'son-filtre', 'son-osc', 'reglages-lecture', 'moment-page'];
let L; const l0 = Vue.prototype._ligne;
Vue.prototype._ligne = function (P, v, w, tirets) { const e = new Error().stack; L.push({ E: this.E, lettre: e.includes('lettres.js'), v, w: w * this.z, P: P.map(([x, y]) => [x * this.z + this.ox, y * this.z + this.oy]) }); return l0.call(this, P, v, w, tirets); };
Error.stackTraceLimit = 30;
function alleger(P, tol = 0.12) { if (P.length < 3) return P; const [a, b] = [P[0], P.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let m = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((P[i][0] - a[0]) * dy - (P[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m <= tol ? [a, b] : [...alleger(P.slice(0, k + 1), tol).slice(0, -1), ...alleger(P.slice(k), tol)]; }
await preparer(); let c = '// Fabriqué par exporter.mjs\n#include <stdint.h>\n', T = [];
for (const n of NOMS) {
  const S = neuf(); PAGES[n].etat(S); L = []; const R = rendre(S);
  [[R.haut, false, 'dessin'], [R.haut, true, 'lettres_haut'], [R.bas, false, 'bas'], [R.bas, true, 'lettres_bas']].forEach(([E, lettre, quoi]) => {
    const Q = L.filter((q) => q.E === E && q.lettre === lettre && q.P.length > 0).map((q) => ({ ...q, P: alleger(q.P) })), id = `${n.replace(/-/g, '_')}_${quoi}`, D = []; let seg = 0, brut = 0;
    for (const q of Q) { D.push(q.P.length, Math.round((q.v / 15) ** 0.82 * 31), Math.round(q.w * 8)); for (const [x, y] of q.P) D.push(Math.round(x * 16), Math.round(y * 16)); seg += Math.max(0, q.P.length - 1); }
    D.push(0); c += `static const int16_t ${id}[] = {${D.join(',')}};\n`; T.push(`    { "${n}", "${quoi}", ${id}, ${seg} },`);
  });
}
c += `static const struct { const char *page, *quoi; const int16_t *d; int seg; } LOTS[] = {\n${T.join('\n')}\n};\n#define NB_LOTS ${T.length}\n`;
writeFileSync(new URL('source/donnees.h', import.meta.url).pathname, c); console.log(T.join('\n'));
