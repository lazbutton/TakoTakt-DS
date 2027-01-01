// Les soixante-cinq sons de la DS et leurs quarante réglages, lus dans le synthé lui-même : ../source/patches.json
import { readFileSync, writeFileSync } from 'node:fs';
const m = new WebAssembly.Module(readFileSync(new URL('../source/fixe/synthe.wasm', import.meta.url))), { exports: X } = new WebAssembly.Instance(m, { env: { pow: Math.pow, exp2: (x) => 2 ** x, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, tanh: Math.tanh } }); X.demarrer();
const nom = (p) => { const b = new Uint8Array(X.memory.buffer); let n = p; while (b[n]) n++; return new TextDecoder().decode(b.slice(p, n)); };
const l = Array.from({ length: X.nb_sons() }, (_, i) => { X.son(0, i); return [nom(X.nom_son(i)), Array.from({ length: 40 }, (_, id) => X.lire(0, id))]; }); writeFileSync(new URL('../source/patches.json', import.meta.url), JSON.stringify(l)); console.log(l.length, 'sons');
