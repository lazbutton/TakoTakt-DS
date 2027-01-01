// La maquette de la V1 : node construire.mjs. Elle prend les dessins dans ../ecrans-trait, tels quels, les deux de la V1 dans
// dessins/, le synthé de la DS et les effets du site, et écrit sortie/.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { moteur } from '../site/synthe/assembler.mjs';
import { BAC, COUVERCLE, FENETRE, LOGO, MOLETTES, RANGEE, SIGNE, SIGNES, TAKO } from './cotes.mjs';
const ICI = import.meta.dirname, TRAIT = `${ICI}/../ecrans-trait`, SITE = `${ICI}/../site`, SORTIE = `${ICI}/sortie`, lire = (f) => readFileSync(f, 'utf8');
const chemin = (n) => (n === 'pages' ? `${ICI}/pages.js` : existsSync(`${ICI}/dessins/${n}.js`) ? `${ICI}/dessins/${n}.js` : `${TRAIT}/${n}.js`), module = (n) => import(pathToFileURL(chemin(n)));
/** Quelques lignes changées, à l'emballage seulement : les fichiers des dessins ne bougent pas. */
const RETOUCHES = {
  // une piste qui se tait se tait aussi à l'écran
  musique: (s) => { for (const [a, b] of [['function frappe(f, t) {', 'if (!JEU.pistes[4]) return { age: 99, force: 0 };'], ['function prochaine(f, t) {', 'if (!JEU.pistes[4]) return { dans: 99, force: 0 };'], ['function note(piste, t) {', 'if (JEU.pistes[PISTES.findIndex((q) => q.nom === piste)] === 0) return { age: 99, n: 60, f: 0, l: 0, tenue: false };'], ['function niveau(i, t) {', 'if (JEU.pistes[i] === 0) return 0;']]) s = remplacer(s, a, `${a} ${b}`); return `const JEU = { pistes: [1, 1, 1, 1, 1] };\n${s}`; },
  // la marionnette dit le vrai nom du réglage qu'elle bouge
  marionnette: (s) => remplacer(remplacer(s, 'function dessiner(T, { v, actif }, t)', 'function dessiner(T, { v, actif, mot }, t)'), 'fin(T, 27, 29, VERS[vers], 2', 'fin(T, 27, 29, mot ?? VERS[vers], 2'),
};
function remplacer(s, a, b) { if (!s.includes(a)) throw new Error(`introuvable : ${a}`); return s.replace(a, () => b); }
const code = [], faits = new Set();
async function poser(n) {
  if (faits.has(n)) return; faits.add(n); let s = lire(chemin(n)); const M = /^import \{([^}]*)\} from '(?:\.\/|\.\.\/ecrans-trait\/|\.\.\/\.\.\/ecrans-trait\/)([\w-]+)\.js';?/gm;
  if (n === 'pages') s = s.replace(M, (_, noms) => { const a = lire(`${TRAIT}/pages.js`).replace(/^export /gm, ''); return `const {${noms.replace(/ as /g, ': ')}} = (() => {\n${a}\nreturn { MODES, EFFETS, VUES, CARTONS, MOMENTS, PIEUVRE, HORS_PAGES };\n})();`; });
  else { for (const [, , d] of s.matchAll(M)) await poser(d); s = s.replace(M, (_, noms, d) => `const {${noms.replace(/ as /g, ': ')}} = M['${d}'];`); }
  s = s.replace(/^export (?=const|let|function|class)/gm, ''); if (RETOUCHES[n]) s = RETOUCHES[n](s); if (/^(import|export) /m.test(s)) throw new Error(`${n}.js : un import que la page ne sait pas lire`);
  code.push(`M['${n}'] = (() => {\n${s}\nreturn { ${[...Object.keys(await module(n)), ...(n === 'musique' ? ['JEU'] : [])].join(', ')} };\n})();`);
}
const { MODES, EFFETS, VUES, CARTONS, MOMENTS, PIEUVRE, CHAINE } = await module('pages');
const tous = [...new Set([...MODES.flatMap((m) => [...m.pages, ...(m.kit ?? [])].map((p) => p.f)), ...EFFETS, ...CHAINE.filter(Boolean).map((c) => c.f), ...VUES, ...CARTONS, ...MOMENTS, ...Object.values(PIEUVRE).flat(), 'metro', 'pieuvre', 'ficelle', 'veille', 'lance-yeux', 'veille-suit', 'veille-toc', 'veille-buee', 'yoyo', 'bocal'])].filter((n) => existsSync(chemin(n)));
for (const n of ['pages', 'toile-hd', ...tous]) await poser(n);
rmSync(SORTIE, { recursive: true, force: true }); mkdirSync(SORTIE, { recursive: true });
writeFileSync(`${SORTIE}/ecrans.js`, `'use strict';\n// Les ${tous.length} dessins du Pupitre, tels quels : assemblés par construire.mjs.\nconst M = {}, SONS = ${lire(`${SITE}/source/patches.json`)};\n${code.join('\n')}\n`);
const OREILLE = `${moteur().replace(/^export /gm, '')}\n${lire(`${ICI}/page/moteur-v1.js`)}\n${remplacer(lire(`${SITE}/source/oreille.js`), 'new Moteur(', 'new MoteurV1(').replace('if (data.etat)', 'if (data.coup !== undefined) this.m.frapper(data.coup, 1); if (data.etat)')}`;
writeFileSync(`${SORTIE}/oreille.js`, OREILLE);
writeFileSync(`${SORTIE}/synthe.js`, `// Le synthé de la DS (source/coeur) en WebAssembly, en toutes lettres.\nconst SYNTHE = '${readFileSync(`${SITE}/source/fixe/synthe.wasm`).toString('base64')}';\n// Le fil du son, en toutes lettres aussi : pour une page ouverte sans serveur.\nconst OREILLE = ${JSON.stringify(OREILLE)};\n`);
// la façade, en millimètres, d'après les cotes
const mm = (x) => +x.toFixed(3), X = (x) => mm(x + COUVERCLE.l / 2), Y = (y) => mm(COUVERCLE.p / 2 - y), pieuvre = lire(`${ICI}/pieuvre.svg`).match(/ d="([^"]+)"/)[1];
const molette = (i, x, y, nom) => `<div class="molette" id="m${i}" style="--x:${X(x)};--y:${Y(y)}" role="slider" tabindex="0" aria-label="${nom}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>`;
const signe = (s, i) => `<svg class="signe" style="--x:${X(MOLETTES[i])};--y:${Y(SIGNES)}" viewBox="-4 -4 8 8" aria-hidden="true">${s.trait ? `<path d="${s.trait}"/>` : ''}${s.plein ? `<path class="plein" d="${s.plein}"/>` : ''}</svg>`;
const FACADE = `<div class="facade" role="group" aria-label="La façade du Pupitre : cinq molettes et un écran">
        <svg class="logo" style="--x:${X(LOGO.x)};--y:${Y(LOGO.y)};--l:${LOGO.l}" viewBox="0 0 16 16" aria-hidden="true"><path d="${pieuvre}"/></svg>
        <div class="vitre" style="--x:${X(FENETRE.x - FENETRE.l / 2)};--y:${Y(FENETRE.y + FENETRE.p / 2)}"><canvas id="dalle" width="512" height="256" role="img" aria-label="L’écran du Pupitre"></canvas></div>
        ${molette(4, TAKO.x, TAKO.y, 'Molette Tako')}
        ${MOLETTES.map((x, i) => molette(i, x, RANGEE, `Molette ${i + 1}`)).join('\n        ')}
        ${SIGNE.map(signe).join('\n        ')}
      </div>`;
for (const f of readdirSync(`${ICI}/page`)) if (f !== 'moteur-v1.js') { if (f === 'vrai.js') writeFileSync(`${SORTIE}/vrai.js`, `'use strict';\n(() => { // à part : les noms d'ici ne gênent pas ceux de la page\n${lire(`${ICI}/logiciel/outils/suites.mjs`).replace(/^export /gm, '')}\n${lire(`${ICI}/page/vrai.js`)}})();\n`); else if (f === 'index.html') writeFileSync(`${SORTIE}/index.html`, lire(`${ICI}/page/index.html`).replaceAll('{{facade}}', FACADE).replaceAll('{{pieuvre}}', pieuvre).replaceAll('{{nb}}', String(tous.length))); else cpSync(`${ICI}/page/${f}`, `${SORTIE}/${f}`); }
console.log(`${tous.length} dessins ; ${readdirSync(SORTIE).join(', ')} ; façade ${COUVERCLE.l} × ${COUVERCLE.p}, bac ${BAC.l} × ${BAC.p}`);
