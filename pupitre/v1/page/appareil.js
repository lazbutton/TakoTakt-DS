'use strict';
// L'appareil dans la page : la façade, les doigts, l'image. Tout ce qu'il fait est dans coeur.js.
const { Toile, L, H } = M.toile, dalle = document.getElementById('dalle'), encre = dalle.getContext('2d', { alpha: false }), facade = document.querySelector('.facade'), legende = document.getElementById('legende'), boutonLecture = document.getElementById('lecture');
const boutons = [0, 1, 2, 3, 4].map((i) => document.getElementById(`m${i}`)), angles = [20, -35, 60, -80, 0], toile = new Toile(), GRIS = Array.from({ length: 16 }, (_, i) => `rgb(${Math.round(i * 16.4)},${Math.round(i * 16.75)},${i * 17})`), heureMur = () => performance.now() / 1000;
let point = 4, verrou = false;
const appareil = document.querySelector('.appareil'), etroit = matchMedia('(max-width: 620px)');
/** La plus grande taille où chaque point de la dalle couvre un nombre entier de points de ton écran ; la façade suit, à l'échelle. */
function mesurer() {
  const d = devicePixelRatio || 1, large = document.documentElement.clientWidth, tel = etroit.matches, part = (tel ? 118 : 61.41) / 131, libre = tel ? large * 0.95 : Math.min(large * 0.94, 900, Math.max(420, ((innerHeight - 250) * 131) / 106));
  point = Math.max(1, Math.floor((libre * part * d) / L + (tel ? 0 : 0.2))); appareil.style.width = `${(L * point) / d / part}px`; dalle.width = L * point; dalle.height = H * point; dalle.style.width = `${(L * point) / d}px`; dalle.style.height = `${(H * point) / d}px`;
}
function peindre(c, g, k, jeu = k > 3 ? 1 : 0) { c.fillStyle = '#000'; c.fillRect(0, 0, L * k, H * k); const par = Array.from({ length: 16 }, () => []); for (let i = 0; i < g.length; i++) if (g[i]) par[g[i]].push(i); for (let n = 1; n < 16; n++) { c.fillStyle = GRIS[n]; for (const i of par[n]) c.fillRect((i % L) * k, Math.floor(i / L) * k, k - jeu, k - jeu); } }
function tournerVu(i, n) { angles[i] += n * 18; boutons[i].style.setProperty('--tour', `${angles[i]}deg`); }
/** Une molette, telle que la main la prend : la page, la démonstration et le vrai Pupitre passent tous par ici. */
const main = {
  tourner(i, n, tenue = false) { tournerVu(i, n); tourner(i, n, tenue); },
  cliquer(i) { cliquer(i); verrou = false; boutons[i].classList.add('enfoncee'); setTimeout(() => boutons[i].classList.remove('enfoncee'), 130); },
  tenir(i) { boutons[i].classList.add('tenue'); if (i === TAKO) plan(true); },
  lacher(i, garde = false) { boutons[i].classList.remove('tenue', 'enfoncee'); if (i === TAKO) { if (garde && S.commandes && !S.choisitPiste) verrou = true; else plan(false); } else lacher(i); },
};
const large = (i) => { if (i === TAKO || S.tako) return true; const p = ici(); return p.vue || !!ficheDe(p).molettes[i]?.choix || (p.f === 'ciel' && i < 3) || (p.f === 'lampions' && i === 0) || /^(oiseaux|vague|escargot|disques|gue)$/.test(p.f); };
let interrompre = () => {};
boutons.forEach((b, i) => {
  let ou = null, reste = 0, chemin = 0, tient = false, minuteur = 0;
  b.addEventListener('pointerdown', (e) => { interrompre(); b.setPointerCapture(e.pointerId); ou = e.clientX - e.clientY; reste = chemin = 0; tient = false; b.classList.add('enfoncee'); minuteur = setTimeout(() => { tient = true; main.tenir(i); }, 420); e.preventDefault(); b.focus({ preventScroll: true }); });
  b.addEventListener('pointermove', (e) => { if (ou === null) return; const u = e.clientX - e.clientY, d = u - ou; ou = u; chemin += Math.abs(d); if (chemin < 4) return; if (!tient) { clearTimeout(minuteur); b.classList.remove('enfoncee'); } reste += d / (large(i) ? 20 : 5); const n = Math.trunc(reste); if (n) { reste -= n; main.tourner(i, n, tient); } });
  const finir = (e) => { if (ou === null) return; ou = null; clearTimeout(minuteur); b.classList.remove('enfoncee'); if (tient) main.lacher(i, true); else if (chemin < 4 && e.type === 'pointerup') main.cliquer(i); };
  b.addEventListener('pointerup', finir); b.addEventListener('pointercancel', finir);
  b.addEventListener('wheel', (e) => { e.preventDefault(); interrompre(); reste -= (e.deltaY || e.deltaX) / (large(i) ? 60 : 16); const n = Math.trunc(reste); if (n) { reste -= n; main.tourner(i, n, tient); } }, { passive: false });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => { const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); interrompre(); main.tourner(i, n, e.altKey); } else if (e.key === 'Enter') { e.preventDefault(); interrompre(); main.cliquer(i); } });
});
addEventListener('keydown', (e) => {
  if (e.key === 'Alt') return; if (e.key === 'Shift' && !e.repeat) { interrompre(); main.tenir(TAKO); } else if (e.key === ' ' && !/^(A|BUTTON|INPUT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); interrompre(); toucher(); lecture(!S.joue); }
  else if (/^Arrow(Left|Right)$/.test(e.key) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); interrompre(); main.tourner(TAKO, e.key === 'ArrowRight' ? 1 : -1); }
});
addEventListener('keyup', (e) => { if (e.key === 'Shift') main.lacher(TAKO); if (e.key === 'Alt') for (let i = 0; i < 4; i++) lacher(i); });
addEventListener('blur', () => { if (S.tako && !verrou) main.lacher(TAKO); });
boutonLecture.addEventListener('click', () => { interrompre(); toucher(); lecture(!S.joue); });

/** Ce que dit la page sous l'appareil : la démonstration, sinon l'écran où l'on est. */
let dit = '', texte = null;
function dire() {
  const p = ici(), t = texte ?? (S.tako ? 'Le plan. Sous les quatre molettes : avant et après, lecture, annuler, garder.' : S.tire ? 'Tenue et tournée : le réglage bouge tout seul.' : `${MODES[S.ligne].nom} › ${p.nom || ficheDe(p).titre.split('· ').pop()} : ${ficheDe(p).figure}`);
  if (t !== dit) legende.textContent = dit = t; boutonLecture.dataset.joue = S.joue; boutonLecture.setAttribute('aria-label', S.joue ? 'Arrêter' : 'Lire'); facade.classList.toggle('plan', S.tako);
}
let dernier = 0;
function battre() {
  requestAnimationFrame(battre); const n = heureMur(); if (n - dernier < 0.03) return; dernier = n;
  avancer(n, window.horloge?.()); if (verrou && (!S.tako || n > S.touche + 6)) { verrou = false; plan(false); }
  window.entendre?.(); composer(toile); const g = toile.gris(); peindre(encre, g, point); window.auVrai?.(g); dire();
}
new ResizeObserver(mesurer).observe(document.documentElement); addEventListener('resize', mesurer); mesurer(); boutons.forEach((b, i) => b.style.setProperty('--tour', `${angles[i]}deg`));
MAINTENANT = heureMur(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) S.joue = false; else S.allume = { f: 'pieuvre', debut: MAINTENANT + 0.2, duree: 2.1 };
battre();
