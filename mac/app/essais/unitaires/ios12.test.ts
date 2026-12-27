// La réécriture pour le moteur d'un iPad resté à iOS 12 (outils/ios12.mjs) : un programme réécrit dit la même chose. Les
// dessins eux-mêmes, un par un : essais/app/aquarium-page.test.ts.
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { parRangs } from '../../outils/ios12.mjs';

/** Ce que rend un bout de programme, en texte ; ou ce qu'il lève. */
const rendre = (programme: string): string => {
  try {
    return String(runInNewContext(`${programme}; JSON.stringify(resultat())`));
  } catch (e) {
    return String(e);
  }
};
const CAS = [
  // des déclarations
  'const [x, y] = [1, 2]; return [x, y];',
  'const f = () => [3, 4], [x, y] = f(), z = 5; return [x, y, z];',
  'const [a = 5, , b = a + 1, ...r] = [undefined, 2, undefined, 4, 5]; return [a, b, r];',
  'const [l, h] = null === null ? [1, 2] : [3, 4]; return l + h;',
  'const f = (q) => q, [a, b] = f([({ z: 1 }).z, (1, 2)]); return a + b;',
  'const [a, b] = [(1, 5), (() => 3)()]; return a + b;',
  'const [{ x, y }, [z]] = [{ x: 1, y: 2 }, [3]]; return x + y + z;',
  // des affectations
  'let [a, b] = [1, 2]; [a, b] = [b, a]; return [a, b];',
  'let [a, b] = [1, 2]; if (a) [a, b] = [b, a]; else a = 9; return [a, b];',
  'let a, b; const f = (k) => [k, k + 1]; if (1) [a, b] = f(3); return [a, b];',
  'const o = {}; [o.x, o.y] = [1, 2]; return o;',
  'let [p, q] = [1, 2]; for (let i = 0; i < 3; i++) { const [m, n] = [p + 1, q + i]; [p, q] = [m, n]; } return [p, q];',
  // des arguments
  'return [[1, 2], [3, 4]].map(([x, y]) => x + y);',
  'return [[1, 2], [3, 4]].map(([x, y], i) => ({ x, y, i }));',
  'return [[1, [2, 5]], [3, [4, 6]]].map(([x, [y, z]]) => { const q = x + y; return q * z; });',
  'const f = (a, [x0, y0] = [7, 8], k = 2) => (x0 + y0) * k + a; return [f(1), f(1, [1, 1]), f(1, [1, 1], 3)];',
  'const f = ([x, y], r = x) => x + y + r; return f([1, 2]);',
  'function f([x, y]) { x += 1; return [x, y]; } return f([1, 2]);',
  'const f = ({ a: [x, y] }) => x + y; return f({ a: [1, 2] });',
  'return [[0, 0], [1, 0]].map(([x, y]) => [x, y].map((v) => [v, 1]).map(([p, q]) => p + q));',
  // des boucles
  'const r = []; for (const [x, y] of [[1, 2], [3, 4]]) r.push(x * y); return r;',
  'const r = []; for (const [k, v] of new Map([[1, 2], [3, 4]])) { if (k === 1) continue; r.push(k, v); } return r;',
  'const r = []; for (const x of new Set([1, 1, 2])) r.push(() => x); return r.map((f) => f());',
  'const r = []; for (const c of "a.b") for (const d of [1, 2]) if (c !== ".") r.push(c + d); return r;',
  'const l = [1, 2, 3], r = []; for (const x of l) { if (x < 3 && l.length < 8) l.push(x + 10); r.push(x); } return r;',
  'let s = 0; for (const [[a, b], c] of [[[1, 2], 3]]) s += a * b * c; return s;',
  // des longueurs
  'const p = [3, 4]; return [Math.hypot(3, 4), Math.hypot(...p), Math.hypot(1, 2, 2), Math.hypot(-5)];',
];

describe('la réécriture pour iOS 12', () => {
  it.each(CAS)('%s', (cas) => {
    const avant = `const resultat = () => { ${cas} }`;
    const apres = parRangs(avant);
    expect(rendre(apres)).toBe(rendre(avant));
    expect(rendre(avant)).not.toMatch(/Error/);
  });
  it('ne laisse ni motif ni itérateur sur le chemin des dessins', () => {
    const programme = parRangs(
      'export const f = (l) => { const r = []; for (const [x, y] of l) r.push(Math.hypot(x, y)); return r.map(([a]) => a); };',
    );
    expect(programme).not.toMatch(/ of |hypot|\(\[|const \[/);
  });
});
