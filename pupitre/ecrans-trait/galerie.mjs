// Tous les écrans vivants dans une page, leurs molettes à la souris : node galerie.mjs [sortie.html]
// Un seul fichier, sans réseau : le code même des écrans, mis bout à bout. Rien n'y est recopié à la main.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { MODES, EFFETS, VUES, CARTONS, MOMENTS, PIEUVRE } from './pages.js';

const sortie = process.argv[2] ?? 'images/_galerie.html', la = (n) => existsSync(`./${n}.js`);
const page = (nom, k = 'pages') => MODES.find((m) => m.nom === nom)[k].map((p) => p.f);
const FAMILLES = [
  ['bras', 'Ses huit bras', 'Huit bras, huit pistes : le Live, le mixage, la relance.', PIEUVRE.bras],
  ['vues-pieuvre', 'La pieuvre en Live', 'Ni texte ni réglage : elle danse avec le morceau.', PIEUVRE.vues],
  ['joue', 'Elle joue', 'Une seconde, quand on change de piste : ses gestes sont les vraies notes.', PIEUVRE.joue],
  ['cartons-pieuvre', 'Une scène commence, avec elle', '', PIEUVRE.cartons],
  ['annonces', 'Elle annonce', 'Une seconde ou deux.', PIEUVRE.annonces],
  ['veilles', 'Quand rien ne joue', 'Le morceau est arrêté : elle vit sa vie.', PIEUVRE.veilles],
  ['passages', 'D’une page à l’autre', 'Moins d’un tiers de seconde.', PIEUVRE.passages],
  ['allumages', 'L’allumage, l’au revoir, les étapes', '', PIEUVRE.allumages],
  ['vues', 'Vues du Live', 'Aucun texte, aucun réglage : l’écran danse avec le morceau.', VUES],
  ['live', 'Live', 'Les effets, les scènes, les huit effets à tenir.', page('LIVE').filter((n) => !VUES.includes(n))],
  ['cartons', 'Une scène commence', 'Une image, un mot, une action.', CARTONS],
  ['effets', 'Un écran par effet', 'Un clic sur SLOT y entre.', EFFETS],
  ['son', 'Le son', '', page('SOUND')],
  ['kit', 'La batterie', '', page('SOUND', 'kit')],
  ['pas', 'Les pas', '', [...page('STEPS'), ...page('STEPS', 'kit')]],
  ['mixage', 'Le mixage', '', page('MIX')],
  ['morceau', 'Le morceau', '', page('SONG')],
  ['moments', 'Les petits moments', 'Une seconde ou deux, puis l’écran d’avant revient.', [...MOMENTS, 'metro', 'pieuvre', 'ficelle', 'veille']],
];
const vus = new Set(), familles = FAMILLES.map(([id, nom, mot, l]) => ({ id, nom, mot, l: l.filter((n) => la(n) && !vus.has(n) && vus.add(n)) })).filter((f) => f.l.length);

// le code des écrans, dans l'ordre où ils ont besoin les uns des autres
const code = [], faits = new Set();
async function poser(n) {
  if (faits.has(n)) return; faits.add(n);
  let s = readFileSync(`./${n}.js`, 'utf8');
  for (const [, d] of s.matchAll(/^import [^;]*? from '\.\/([\w-]+)\.js';?/gm)) await poser(d);
  s = s.replace(/^import \{([^}]*)\} from '\.\/([\w-]+)\.js';?/gm, (_, noms, d) => `const {${noms.replace(/ as /g, ': ')}} = M['${d}'];`).replace(/^export (?=const|let|function|class)/gm, '');
  if (/^(import|export) /m.test(s)) throw new Error(`${n}.js : un import ou un export que la page ne sait pas lire`);
  code.push(`M['${n}'] = (() => {\n${s}\nreturn { ${Object.keys(await import(`./${n}.js`)).join(', ')} };\n})();`);
}
for (const f of familles) for (const n of f.l) await poser(n);

const total = familles.reduce((q, f) => q + f.l.length, 0); let cachees = 0; for (const f of familles) for (const n of f.l) if ((await import(`./${n}.js`)).cachette) cachees++;
writeFileSync(sortie, `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Le Pupitre : ${total} visuels</title>
<style>
:root { color-scheme: dark; --fond: #0b0b0d; --bord: #26262b; --texte: #ededf0; --doux: #9a9aa3; }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 4.5rem; }
body { margin: 0; background: var(--fond); color: var(--texte); font: 15px/1.45 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; }
header { padding: 3rem clamp(1rem, 4vw, 3rem) 1.5rem; }
h1 { margin: 0 0 .5rem; font-size: clamp(1.8rem, 4vw, 2.8rem); font-weight: 300; letter-spacing: -.02em; line-height: 1.1; }
header p { margin: 0; max-width: 62ch; color: var(--doux); }
nav { position: sticky; top: 0; z-index: 2; display: flex; gap: 1.1rem; align-items: center; padding: .75rem clamp(1rem, 4vw, 3rem); background: var(--fond); border-bottom: 1px solid var(--bord); }
nav button[aria-pressed=false] { color: var(--doux); text-decoration: line-through; }
header b { color: var(--texte); font-weight: 500; }
nav div { flex: 1; display: flex; gap: 1.1rem; min-width: 0; overflow-x: auto; scrollbar-width: none; }
nav a { color: var(--doux); text-decoration: none; white-space: nowrap; padding: .25rem 0; }
nav a:hover, nav a:focus-visible { color: var(--texte); }
nav button { flex: none; font: inherit; color: var(--texte); background: none; border: 1px solid var(--bord); border-radius: 99px; padding: .3rem .9rem; cursor: pointer; }
section { padding: 2rem clamp(1rem, 4vw, 3rem) .5rem; }
h2 { margin: 0; font-size: 1.25rem; font-weight: 500; }
section > p { margin: .1rem 0 0; color: var(--doux); }
.grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 1.75rem 1.25rem; margin-top: 1.1rem; }
article { min-width: 0; }
article.grand { grid-column: 1 / -1; max-width: 1024px; }
canvas { display: block; width: 100%; aspect-ratio: 2; image-rendering: pixelated; background: #000; border: 6px solid #000; border-radius: 6px; cursor: zoom-in; }
.grand canvas { cursor: zoom-out; }
.molettes { display: grid; grid-template-columns: repeat(4, 1fr); padding: .55rem 6px .3rem; }
.molette { justify-self: center; width: 30px; height: 30px; border-radius: 50%; border: 1px solid #55555d; background: #17171a; position: relative; cursor: grab; touch-action: none; padding: 0; }
.molette::after { content: ""; position: absolute; left: 50%; top: 4px; width: 2px; height: 7px; margin-left: -1px; border-radius: 1px; background: #d9d9de; transform-origin: 1px 10px; transform: rotate(var(--tour, 0deg)); }
.molette:hover, .molette:focus-visible { border-color: var(--texte); outline: none; }
.molette:active { cursor: grabbing; }
.molette.vide { visibility: hidden; }
article p { margin: 0; color: var(--doux); font-size: .85rem; }
article b { color: var(--texte); font-weight: 500; }
footer { padding: 2.5rem clamp(1rem, 4vw, 3rem) 4rem; color: var(--doux); }
</style></head><body>
<header><h1>Le Pupitre : ${total} visuels</h1>
<p>Chaque écran est vivant, comme sur l’appareil : 128 × 64 points, 16 gris, 25 images par seconde, sur un morceau de démonstration à 140. Tourne une molette en la faisant glisser, ou à la roulette ; un double clic la remet en place. Un clic sur l’écran l’agrandit. <b>Une petite pieuvre se cache dans ${cachees} d’entre eux</b> : ne touche à rien trois secondes, elle sort ; tourne une molette, elle file.</p></header>
<nav><div>${familles.map((f) => `<a href="#${f.id}">${f.nom}</a>`).join('')}</div><button type="button" id="cachee" aria-pressed="true">Pieuvre cachée</button><button type="button" id="pause">Pause</button></nav>
<main>${familles.map((f) => `<section id="${f.id}"><h2>${f.nom}</h2>${f.mot ? `<p>${f.mot}</p>` : ''}<div class="grille">${f.l.map((n) => `<article data-ecran="${n}"></article>`).join('')}</div></section>`).join('')}</main>
<footer>Fabriqué par <code>galerie.mjs</code>, d’après le code des écrans.</footer>
<script>
const M = {};
${code.join('\n').replace(/<\/script/g, '<\\/script')}
const { Toile, L, H } = M.toile, { secondes, TEMPO } = M.musique, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const GRIS = Array.from({ length: 16 }, (_, i) => [i * 17 * 0.965, i * 17 * 0.985, i * 17]);
/** Un cran de molette : un choix, un centième de la course, ou un vingtième d'octave quand elle est large. */
function tourner(m, v, cran) {
  if (m.choix) return borne(v + cran, 0, m.choix.length - 1);
  const { de = 0, a = 100 } = m, fine = !Number.isInteger(de) || !Number.isInteger(v);
  if (de >= 0 && (a - de > 200 || fine)) { const bas = Math.max(de, a / 2000), x = v <= bas ? (cran > 0 ? bas * 1.12 ** cran : de) : v * 1.07 ** cran; return borne(+(Math.abs(x - v) < 1 && !fine ? v + Math.sign(cran) : x).toPrecision(3), de, a); }
  return borne(v + cran * Math.max(1, Math.round((a - de) / 100)), de, a);
}
const ecrans = [...document.querySelectorAll('[data-ecran]')].map((boite) => {
  const { FICHE: F, dessiner, cachette } = M[boite.dataset.ecran], etat = { actif: -1, ...F.repos, v: [...F.repos.v] }, toile = new Toile();
  const c = Object.assign(document.createElement('canvas'), { width: L, height: H }), x = c.getContext('2d'), image = x.createImageData(L, H), rang = document.createElement('div'), mot = document.createElement('p');
  c.title = 'Agrandir'; c.onclick = () => boite.classList.toggle('grand'); rang.className = 'molettes';
  mot.innerHTML = '<b></b> · '; mot.firstChild.textContent = F.titre.replace('SHIFT TENU', 'SHIFT'); mot.append(F.figure);
  const e = { boite, vu: false, lache: 0, vie: 0, montrer(t) {
    if (etat.actif >= 0 && performance.now() > e.lache) etat.actif = -1;
    const T = toile.effacer(), tour = secondes(F.boucle ?? 32, F.repos.tempo ?? TEMPO); T.sansTexte = false; const ici = (F.repos.t ?? 0) + (t % tour); dessiner(T, etat, ici);
    if (cachette) { const sort = avecElle && etat.actif < 0 && performance.now() > e.lache + 3000; e.vie = borne(e.vie + (sort ? 0.04 : -0.16), 0, 1); if (e.vie > 0) cachette(T, F.calme && !e.touche ? { ...etat, ...F.calme } : etat, ici, e.vie); }
    const g = T.gris(), d = image.data;
    for (let i = 0; i < g.length; i++) { const q = GRIS[g[i]]; d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; } x.putImageData(image, 0, 0);
  } };
  F.molettes.forEach((m, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = m.nom ? 'molette' : 'molette vide'; rang.append(b); if (!m.nom) { b.disabled = true; return; }
    b.setAttribute('aria-label', m.nom); b.title = m.nom; let tour = 0, reste = 0, y0 = null;
    const cran = (n) => { if (!n) return; etat.v[i] = tourner(m, etat.v[i], n); etat.actif = i; e.lache = performance.now() + 1200; tour += n * 12; b.style.setProperty('--tour', tour + 'deg'); if (arret) e.montrer(fige); };
    b.onpointerdown = (q) => { b.setPointerCapture(q.pointerId); y0 = q.clientX - q.clientY; reste = 0; etat.actif = i; e.lache = Infinity; };
    b.onpointermove = (q) => { if (y0 === null) return; const u = q.clientX - q.clientY; reste += (u - y0) / (m.choix ? 16 : 4); y0 = u; const n = Math.trunc(reste); reste -= n; cran(n); if (y0 !== null) e.lache = Infinity; };
    b.onpointerup = b.onpointercancel = () => { y0 = null; e.lache = performance.now() + 700; };
    b.ondblclick = () => { etat.v[i] = F.repos.v[i]; };
    b.addEventListener('wheel', (q) => { q.preventDefault(); reste -= q.deltaY / (m.choix ? 60 : 14); const n = Math.trunc(reste); reste -= n; cran(n); }, { passive: false });
    b.onkeydown = (q) => { const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[q.key]; if (n) { q.preventDefault(); cran(n); } };
  });
  if (F.molettes.some((m) => m.nom)) boite.append(c, rang, mot); else { mot.style.paddingTop = '.55rem'; boite.append(c, mot); } return e;
});
let avecElle = true; const secret = document.getElementById('cachee'); secret.onclick = () => { avecElle = !avecElle; secret.setAttribute('aria-pressed', avecElle); };
let arret = matchMedia('(prefers-reduced-motion: reduce)').matches, fige = 0, debut = performance.now(), derniere = 0;
const bouton = document.getElementById('pause'), dire = () => { bouton.textContent = arret ? 'Lecture' : 'Pause'; }; dire();
bouton.onclick = () => { arret = !arret; if (!arret) debut = performance.now() - fige * 1000; dire(); };
const veilleur = new IntersectionObserver((l) => l.forEach((q) => { const e = ecrans.find((r) => r.boite === q.target); e.vu = q.isIntersecting; if (e.vu) e.montrer(fige); }), { rootMargin: '120px' });
ecrans.forEach((e) => veilleur.observe(e.boite));
(function battre(ici) { requestAnimationFrame(battre); if (arret || !(ici - derniere > 38)) return; derniere = ici; fige = (ici - debut) / 1000; for (const e of ecrans) if (e.vu) e.montrer(fige); })(performance.now());
</script></body></html>
`);
console.log(total, 'écrans dans', sortie, Math.round(readFileSync(sortie).length / 1024), 'Ko');
