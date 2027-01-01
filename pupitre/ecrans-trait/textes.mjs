// Ce qui s'écrit est-il le même sur le Pupitre et en haute définition ? node textes.mjs [nom…] : chaque écran, à des valeurs quelconques, sur les deux toiles.
import { existsSync } from 'node:fs';
import { Toile } from './toile.js'; import { Fine } from './toile-hd.js'; import { MODES, HORS_PAGES } from './pages.js';
class Muette extends Fine { _ligne() {} _grain() {} _pave() {} _cache() {} _fenetre() {} _voile() {} _effacer() {} coller() {} refleter() {} photo() { return null; } neuve() { return new Muette(); } }
const args = process.argv.slice(2), tous = args.length ? args : [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((q) => q.f)), ...HORS_PAGES])].filter((n) => existsSync(`./${n}.js`)), fautes = new Map();
const lire = (T) => T.textes.map((q) => q.s).join(' | ');
for (const n of tous) {
  const { FICHE: F, dessiner, cachette } = await import(`./${n}.js`);
  for (let k = 0; k < 60; k++) {
    // des valeurs prises n'importe où dans leur course : entières, à un cheveu d'un entier, ou au milieu ; une courte course se compte en entiers
    const v = F.molettes.map((m, i) => { if (m.choix) return (k + i) % m.choix.length; const de = m.de ?? 0, a = m.a ?? 100, x = de + (a - de) * ((k * 0.0731 + i * 0.29) % 1); if (Number.isInteger(de) && Number.isInteger(a) && Math.abs(a - de) < 20) return Math.round(x); return k % 3 === 0 ? Math.round(x) : k % 3 === 1 ? (Math.round(x) / 100) * 100 : x; });
    const e = { actif: (k % 5) - 1, ...F.repos, ...(k % 2 ? F.tourne : {}), v: F.molettes.some((m) => m.nom) ? v : F.repos.v }, t = (F.repos.t ?? 0) + k * 0.413, A = new Toile(), B = new Muette();
    // l'arrondi est celui de la dernière toile effacée : on efface juste avant de dessiner
    for (const T of [A, B]) { T.effacer(); dessiner(T, e, t); cachette?.(T, e, t, 1); }
    const a = lire(A), b = lire(B); if (a !== b && !fautes.has(n)) fautes.set(n, `${a.slice(0, 110)}\n${' '.repeat(18)}${b.slice(0, 130)}`);
  }
}
for (const [n, m] of fautes) console.log(n.padEnd(18) + m); console.log(`${tous.length} écrans, ${fautes.size} qui n'écrivent pas pareil`); process.exitCode = fautes.size ? 1 : 0;
