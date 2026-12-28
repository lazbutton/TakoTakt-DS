// La maquette qu'on touche : les deux écrans de `pages.js`, aux vrais pixels de la DS, le stylet à la souris (ou au doigt),
// les touches de la DS au clavier : les flèches, A B X Y L R, Entrée (START), Maj (SELECT). Sans le son.
import { neuf } from './morceau.js';
import { A, accueil, avancer, preparer, rendre, sous, vivant } from './pages.js';

const S = neuf(), toile = { haut: document.getElementById('haut'), bas: document.getElementById('bas') };
const ctx = { haut: toile.haut.getContext('2d', { alpha: false }), bas: toile.bas.getContext('2d', { alpha: false }) };
const image = { haut: ctx.haut.createImageData(256, 192), bas: ctx.bas.createImageData(256, 192) };
let cibles = [], sale = true, geste = null, depart = performance.now(), avant = depart, dernier = 0;
window.S = S;     // pour regarder l'état depuis la console du navigateur

function peindre(E, nom) { const d = image[nom].data, o = E.rvb(); for (let i = 0, j = 0; i < o.length; i += 3, j += 4) { d[j] = o[i]; d[j + 1] = o[i + 1]; d[j + 2] = o[i + 2]; d[j + 3] = 255; } ctx[nom].putImageData(image[nom], 0, 0); }
function dessiner(t = performance.now()) { const R = t - depart < 1500 ? accueil(S) : rendre(S); cibles = R.cibles; peindre(R.haut, 'haut'); peindre(R.bas, 'bas'); dernier = t; sale = false; }
/** Après un geste : on redessine tout de suite, pour que le geste suivant trouve les cibles de la page qu'on voit. */
const refaire = () => dessiner();
/** La console tient dans la fenêtre : un pixel de la DS vaut un nombre entier de pixels de l'écran (sur un écran fin, 1,5 fois
 *  la taille font trois vrais pixels), jamais un pixel étalé. */
function mesurer() {
  const etroit = innerWidth / innerHeight < 0.75, l = etroit ? 256 + 16 : 256 + 2 * 37 + 16, h = etroit ? 192 * 2 + 17 * 2 + 3 + 88 : 192 * 2 + 17 * 2 + 3, fin = Math.max(1, Math.round(devicePixelRatio || 1));
  document.documentElement.style.setProperty('--k', Math.max(1, Math.floor(Math.min((innerWidth - 8) / l, (innerHeight - 8) / h) * fin) / fin));
}

// --- Les touches -----------------------------------------------------------------------------------------------------
const surLesPas = () => S.mode === 'compo' && S.page.compo === 0;
function bouger(d) {
  if (!surLesPas()) return; const P = S.piste === 4 ? S.M.batterie : S.M.pistes[S.piste], pages = Math.ceil(P.longueur / 16); let j = S.pas + d; S.croix = null;
  if (j > 15 && S.vue + 1 < pages) { S.vue++; j -= 16; } else if (j < 0 && S.vue > 0) { S.vue--; j += 16; }
  S.pas = Math.min(15, Math.max(0, j));
}
function touche(nom) {
  const live = S.mode === 'live';
  if (nom === 'START') A.lecture(S);
  else if (nom === 'R') A.mode(S);
  else if (nom === 'L') A.ongletSuivant(S);
  else if (nom === 'SELECT') A.pisteSuivante(S);
  else if (nom === 'gauche') { if (live) A.rejouer(S); else bouger(-1); }
  else if (nom === 'droite') { if (live) A.suivante(S); else bouger(1); }
  else if (nom === 'haut') bouger(-8);
  else if (nom === 'bas') bouger(8);
  else if (nom === 'A') { if (surLesPas()) { const j = S.pas, P = S.piste === 4 ? S.M.batterie.futs[S.fut] : S.M.pistes[S.piste]; if (!P.pas[S.vue * 16 + j]) A.pas(S, j); } }
  else if (nom === 'B') { if (S.liste) { S.liste = false; S.tenu = -1; } else if (surLesPas()) { const P = S.piste === 4 ? S.M.batterie.futs[S.fut] : S.M.pistes[S.piste]; delete P.pas[S.vue * 16 + S.pas]; } }
  else if (nom === 'X') { if (!live) A.piste(S, S.piste); }
  refaire();
}
const CLAVIER = { Enter: 'START', Shift: 'SELECT', ArrowLeft: 'gauche', ArrowRight: 'droite', ArrowUp: 'haut', ArrowDown: 'bas', a: 'A', b: 'B', x: 'X', y: 'Y', l: 'L', r: 'R', ' ': 'START' };
const bouton = (nom) => document.querySelector(`[data-touche="${nom}"]`);
addEventListener('keydown', (e) => { const nom = CLAVIER[e.key] ?? CLAVIER[e.key.toLowerCase()]; if (!nom || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat && !['gauche', 'droite', 'haut', 'bas'].includes(nom)) return; bouton(nom)?.classList.add('tenue'); touche(nom); });
addEventListener('keyup', (e) => { const nom = CLAVIER[e.key] ?? CLAVIER[e.key.toLowerCase()]; if (nom) bouton(nom)?.classList.remove('tenue'); });
for (const b of document.querySelectorAll('[data-touche]')) b.addEventListener('click', () => { touche(b.dataset.touche); b.blur(); });

// --- Le stylet -------------------------------------------------------------------------------------------------------
const lieu = (e) => { const r = toile.bas.getBoundingClientRect(); return [((e.clientX - r.left) * 256) / r.width, ((e.clientY - r.top) * 192) / r.height]; };
toile.bas.addEventListener('pointerdown', (e) => {
  const [x, y] = lieu(e), c = sous(cibles, x, y); if (!c) return; e.preventDefault(); toile.bas.setPointerCapture(e.pointerId);
  geste = { c, x, y, v0: c.valeur?.(), glisse: false };
});
toile.bas.addEventListener('pointermove', (e) => {
  if (!geste?.c.glisser) return; const [x, y] = lieu(e), d = x - geste.x - (y - geste.y);
  if (!geste.glisse && Math.abs(x - geste.x) + Math.abs(y - geste.y) < 3) return;
  geste.glisse = true; geste.c.glisser(d, geste.v0, x, y); refaire();
});
const lacher = () => { if (!geste) return; if (!geste.glisse) geste.c.faire(); geste.c.lacher?.(); geste = null; refaire(); };
toile.bas.addEventListener('pointerup', lacher); toile.bas.addEventListener('pointercancel', () => { geste?.c.lacher?.(); geste = null; refaire(); });

// --- Le temps --------------------------------------------------------------------------------------------------------
function tour(t) {
  const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
  const bouge = vivant(S);
  if (bouge) avancer(S, (dt * S.M.tempo) / 15);       // une double croche : 15 / tempo secondes
  if (bouge && !vivant(S)) sale = true;                // ce qui bougeait vient de finir : une dernière image, pour le montrer
  if (sale || ((bouge || t - depart < 1600) && t - dernier > 60)) dessiner(t);
  requestAnimationFrame(tour);
}
addEventListener('resize', mesurer); mesurer();
await preparer();
// Republiée, la page se recharge : elle reprend où l'on était (le mode, la page, la piste), sans repasser par l'accueil.
const OU = ['mode', 'piste', 'groupe', 'section', 'fut'];
window.claude?.hot?.snapshot?.(() => ({ ...Object.fromEntries(OU.map((k) => [k, S[k]])), page: { ...S.page } }));
function commencer(d) { if (d?.mode) { for (const k of OU) if (d[k] !== undefined) S[k] = d[k]; Object.assign(S.page, d.page ?? {}); depart = -1e9; } requestAnimationFrame(tour); }
if (window.claude?.hot?.ready) window.claude.hot.ready(commencer); else commencer(window.claude?.hot?.data ?? {});
