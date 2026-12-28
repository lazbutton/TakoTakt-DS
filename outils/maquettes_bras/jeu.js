// La maquette qu'on touche, avec le son. Sur un téléphone, toute la page est l'écran ; couché, c'est la scène. Sur un ordinateur, un
// iPhone au milieu, et deux boutons pour le tourner. Plusieurs doigts à la fois ; tenir un doigt fait un autre geste.
import { APPAREIL, A, avancer, composer, demarrer, donnerSons, neuf, nouvelle, preparer, sousDoigt } from './app.js';
import * as Mo from './morceau.js';
import { SONS } from './sons.js';
import * as Son from './son.js';

const S = neuf(), toile = document.getElementById('ecran'), c = toile.getContext('2d', { alpha: false }), scene = document.getElementById('scene'), bureau = !matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('bureau', bureau);
let cibles = [], sale = true, avant = performance.now(), dernier = 0, voulue = 'debout', T = null, ech = 1; const doigts = new Map(); window.S = S; window.Mo = Mo; window.A = A; window.Son = Son;

function mesurer() {
  const d = Math.min(3, window.devicePixelRatio || 1);
  if (bureau) { const Q = APPAREIL[voulue], r = scene.getBoundingClientRect(); ech = Math.min(1, (r.width - 40) / Q.w, (r.height - 40) / Q.h); T = { ...Q, d: d * ech }; document.body.style.setProperty('--r', `${52 * ech}px`); }
  else { ech = 1; T = { w: innerWidth, h: innerHeight, d, marges: { h: 4, b: 4, g: 0, d: 0 } }; }
  toile.width = Math.round(T.w * T.d); toile.height = Math.round(T.h * T.d); toile.style.width = `${T.w * ech}px`; toile.style.height = `${T.h * ech}px`; for (const id of ['debout', 'couche']) document.getElementById(id).setAttribute('aria-pressed', String(id === voulue)); sale = true;
}
function dessiner(t = performance.now()) { cibles = composer(c, S, T).cibles; window.cibles = cibles; dernier = t; sale = false; }

// --- Les doigts ------------------------------------------------------------------------------------------------------
const lieu = (e) => { const r = toile.getBoundingClientRect(); return [(e.clientX - r.left) / ech, (e.clientY - r.top) / ech]; };
toile.addEventListener('pointerdown', (e) => {
  e.preventDefault(); Son.ouvrir(); const [x, y] = lieu(e), q = sousDoigt(cibles, x, y); if (!q) return; try { toile.setPointerCapture(e.pointerId); } catch { /* le doigt est déjà parti */ }
  const g = { q, x, y, v0: q.valeur?.(), glisse: false, long: false }; doigts.set(e.pointerId, g); S.presse = q.nom; if (q.tenir) q.tenir(true); if (q.tenirA) q.tenirA(...q.vers(x, y), true);
  if (q.long) g.attente = setTimeout(() => { if (!g.glisse) { g.long = true; q.long(); dessiner(); } }, 330); dessiner();
});
toile.addEventListener('pointermove', (e) => {
  const g = doigts.get(e.pointerId); if (!g) return; const [x, y] = lieu(e);
  if (g.q.tenir) { const q = sousDoigt(cibles, x, y); if (q?.tenir && q.nom !== g.q.nom && !/^tenir/.test(q.nom)) { g.q.tenir(false); q.tenir(true); g.q = q; dessiner(); } return; }   // un doigt qui glisse sur la bande joue ce qu'il traverse
  if (g.q.tenirA) { g.q.tenirA(...g.q.vers(x, y), false); sale = true; return; }
  if (g.long || !g.q.glisser) { if (Math.hypot(x - g.x, y - g.y) > 12) g.glisse = !g.long; return; } if (!g.glisse && Math.hypot(x - g.x, y - g.y) < 5) return;
  g.glisse = true; clearTimeout(g.attente); const [a, b] = g.q.vers(x, y), [u, v] = g.q.vers(g.x, g.y); g.q.glisser(a - u - (b - v), g.v0, a, b); sale = true;
});
const lever = (e, annule) => { const g = doigts.get(e.pointerId); if (!g) return; doigts.delete(e.pointerId); clearTimeout(g.attente); S.presse = null; if (g.q.tenir) g.q.tenir(false); else if (!g.q.tenirA && !g.glisse && !g.long && !annule) g.q.faire?.(); g.q.lacher?.(); Mo.finGeste(); dessiner(); };
toile.addEventListener('pointerup', (e) => { Son.ouvrir(); lever(e, false); });   // au doigt, le navigateur n'autorise le son que quand le doigt se lève
 toile.addEventListener('pointercancel', (e) => lever(e, true));
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault()); toile.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey) { if (e.key === 'z') { e.preventDefault(); A[e.shiftKey ? 'refaire' : 'defaire'](S); sale = true; } return; } if (e.key === ' ') { e.preventDefault(); Son.ouvrir(); A.lecture(S); sale = true; } });

// --- Le temps --------------------------------------------------------------------------------------------------------
Son.quandNouvelle((n) => { nouvelle(S, n); sale = true; });
function tour(t) {
  const dt = Math.min(0.1, (t - avant) / 1000), vit = S.joue || S.moment || S.niveaux.some((v) => v > 0.004); avant = t; avancer(S, dt, Son.ouvert() ? Son.ou(Mo.M.tempo) : null);
  if (sale || (vit && t - dernier > 32)) dessiner(t); requestAnimationFrame(tour);
}
for (const id of ['debout', 'couche']) document.getElementById(id).addEventListener('click', () => { voulue = id; mesurer(); });
addEventListener('resize', mesurer); mesurer(); await preparer(); donnerSons(SONS);
// Republiée, la page se recharge : elle reprend le morceau, et où l'on était.
const OU = ['mode', 'i', 'groupe', 'slot', 'fut', 'visuel', 'geste'];
window.claude?.hot?.snapshot?.(() => ({ M: Mo.M, ...Object.fromEntries(OU.map((k) => [k, S[k]])), page: { ...S.page } }));
function commencer(d) { if (d?.M?.pistes?.length === 8 && d.M.scenes) { Mo.remettre(d.M); for (const k of OU) if (d[k] !== undefined) S[k] = d[k]; Object.assign(S.page, d.page ?? {}); } demarrer(S); dessiner(); document.body.classList.add('pret'); requestAnimationFrame(tour); }
if (window.claude?.hot?.ready) window.claude.hot.ready(commencer); else commencer(window.claude?.hot?.data ?? {});
