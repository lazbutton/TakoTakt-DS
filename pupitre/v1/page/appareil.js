'use strict';
// L'appareil dans la page : la façade, les doigts, l'image. Ce que font les molettes est dans gestes.js.
const { Toile, L, H } = M.toile, dalle = document.getElementById('dalle'), encre = dalle.getContext('2d', { alpha: false }), facade = document.querySelector('.facade'), boutonLecture = document.getElementById('lecture'), sous = [...document.querySelectorAll('#sous li')], ligneOu = document.getElementById('ou'), ligneTako = document.getElementById('tako');
const boutons = [0, 1, 2, 3, 4].map((i) => document.getElementById(`m${i}`)), angles = [20, -35, 60, -80, 0], toile = new ToileRentree(), GRIS = Array.from({ length: 16 }, (_, i) => `rgb(${Math.round(i * 16.4)},${Math.round(i * 16.75)},${i * 17})`), heureMur = () => performance.now() / 1000;
const appareil = document.querySelector('.appareil'), etroit = matchMedia('(max-width: 620px)'); let point = 4;
/** La plus grande taille où chaque point de la dalle couvre un nombre entier de points de ton écran ; la façade suit, à l'échelle. */
function mesurer() {
  const d = devicePixelRatio || 1, large = document.documentElement.clientWidth, tel = etroit.matches, part = (tel ? 118 : 61.41) / 131, libre = tel ? large * 0.95 : Math.min(large * 0.94, 860, Math.max(420, ((innerHeight - 300) * 131) / 106));
  point = Math.max(1, Math.floor((libre * part * d) / L + (tel ? 0 : 0.2))); appareil.style.width = `${(L * point) / d / part}px`; dalle.width = L * point; dalle.height = H * point; dalle.style.width = `${(L * point) / d}px`; dalle.style.height = `${(H * point) / d}px`;
}
function peindre(c, g, k, jeu = k > 3 ? 1 : 0) { c.fillStyle = '#000'; c.fillRect(0, 0, L * k, H * k); const par = Array.from({ length: 16 }, () => []); for (let i = 0; i < g.length; i++) if (g[i]) par[g[i]].push(i); for (let n = 1; n < 16; n++) { c.fillStyle = GRIS[n]; for (const i of par[n]) c.fillRect((i % L) * k, Math.floor(i / L) * k, k - jeu, k - jeu); } }
function tournerVu(i, n) { angles[i] += n * 18; boutons[i].style.setProperty('--tour', `${angles[i]}deg`); }
/** Une molette, telle que la main la prend : la page, la démonstration et le vrai Pupitre passent tous par ici. */
const main = {
  tourner(i, n) { tournerVu(i, n); tourner(i, n); }, presser(i, deja = 0) { boutons[i].classList.add('tenue'); presser(i, deja); }, relever(i, garde = false) { boutons[i].classList.remove('tenue', 'enfoncee'); relever(i, garde); },
  cliquer(i) { presser(i); relever(i); boutons[i].classList.add('enfoncee'); setTimeout(() => boutons[i].classList.remove('enfoncee'), 130); }, tenir(i) { main.presser(i, TENU); },
};
/** Un cran de main vaut-il un cran de molette ? Oui pour choisir dans une liste ; un réglage, lui, file plus vite. */
const large = (i) => { if (i === TAKO || auPlan()) return true; const p = ici(); if (p.vue) return true; const r = renvois(p)?.[i], m = ficheDe(p).molettes[i], f = r ? r.p.f : p.f, k = r ? r.k : i; return !!m?.choix || Math.abs((m?.a ?? 100) - (m?.de ?? 0)) < 33 || (f === 'ciel' && k < 3) || (f === 'oiseaux' && k < 3) || (f === 'escargot' && k !== 2) || (f === 'idee' && k === 0) || f === 'disques'; };
let interrompre = () => {};
boutons.forEach((b, i) => {
  let ou = null, reste = 0, chemin = 0, tient = false, minuteur = 0; const colle = () => b.classList.contains('collee');
  b.addEventListener('pointerdown', (e) => {
    interrompre(); facade.classList.add('main'); if (e.button === 2) return; if (colle()) { b.classList.remove('collee'); main.relever(i, true); } b.setPointerCapture(e.pointerId); ou = e.clientX - e.clientY; reste = chemin = 0; tient = false; b.classList.add('enfoncee');
    const s = i < TAKO && !auPlan() && /^ruban|^bras-relance/.test(ici().f) ? 0.14 : 0.42; minuteur = setTimeout(() => { tient = true; main.presser(i, s); }, s * 1000); e.preventDefault(); b.focus({ preventScroll: true });
  });
  b.addEventListener('pointermove', (e) => { if (ou === null) return; const u = e.clientX - e.clientY, d = u - ou; ou = u; chemin += Math.abs(d); if (chemin < 4) return; if (!tient) { clearTimeout(minuteur); b.classList.remove('enfoncee'); } reste += d / (large(i) ? 20 : 5); const n = Math.trunc(reste); if (n) { reste -= n; main.tourner(i, n); } });
  const finir = (e) => { if (ou === null) return; ou = null; clearTimeout(minuteur); b.classList.remove('enfoncee'); if (tient) main.relever(i, true); else if (chemin < 4 && e.type === 'pointerup') main.cliquer(i); };
  b.addEventListener('pointerup', finir); b.addEventListener('pointercancel', finir);
  b.addEventListener('wheel', (e) => { e.preventDefault(); interrompre(); reste -= (e.deltaY || e.deltaX) / (large(i) ? 60 : 16); const n = Math.trunc(reste); if (n) { reste -= n; main.tourner(i, n); } }, { passive: false });
  // à la souris, on n'a qu'une main : un clic droit garde la molette enfoncée, un autre la relâche
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (e.pointerType === 'touch') return; interrompre(); if (colle()) { b.classList.remove('collee'); main.relever(i); } else { b.classList.add('collee'); main.presser(i, 0.3); } });
  b.addEventListener('keydown', (e) => { const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); interrompre(); if (e.altKey && !S.enfonce[i]) main.presser(i); main.tourner(i, n); } else if (e.key === 'Enter') { e.preventDefault(); interrompre(); main.cliquer(i); } });
});
const ecrit = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
addEventListener('keydown', () => facade.classList.remove('main'), true);
addEventListener('keydown', (e) => {
  if (ecrit()) return; if (e.key === 'Shift' && !e.repeat) { interrompre(); main.presser(TAKO); } else if (e.key === ' ' && !/^(A|BUTTON)$/.test(document.activeElement?.tagName)) { e.preventDefault(); interrompre(); toucher(); lecture(!S.joue); }
  else if (/^Arrow(Left|Right)$/.test(e.key) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); interrompre(); main.tourner(TAKO, e.key === 'ArrowRight' ? 1 : -1); }
});
const toutRelever = () => { for (const i of Object.keys(S.enfonce)) { boutons[i].classList.remove('collee'); main.relever(+i); } };
addEventListener('keyup', (e) => { if (e.key === 'Shift' && S.enfonce[TAKO]) main.relever(TAKO); if (e.key === 'Alt') toutRelever(); }); addEventListener('blur', toutRelever);
boutonLecture.addEventListener('click', () => { interrompre(); toucher(); lecture(!S.joue); });

/** Ce que dit la page : sous chaque molette, ce qu'elle fait ; dessous, où l'on est, et ce que fait Tako. */
let ditAvant = '', texte = null;
function dire() {
  const D_ = [0, 1, 2, 3].map((k) => { const d = ditsDe(k); return d && [...d, muetIci(k)]; }), t = ouEstTako(), q = JSON.stringify([D_, t, texte, S.joue, S.rec, auPlan()]); if (q === ditAvant) return; ditAvant = q;
  sous.forEach((li, k) => { const d = D_[k]; li.classList.toggle('vide', !d); li.classList.toggle('muet', !!d?.[3]); const [a, b, c] = li.children; a.textContent = d?.[0] ?? ''; b.textContent = d?.[1] ?? ''; c.textContent = d?.[2] ?? ''; b.hidden = !d?.[1]; c.hidden = !d?.[2]; });
  ligneOu.innerHTML = texte !== null ? '' : `<b>${t.ou}</b> ${t.quoi}`; if (texte !== null) ligneOu.textContent = texte; ligneTako.innerHTML = [t.derriere && `Tako cliquée <b>${t.derriere}</b>`, t.deux && `deux clics <b>${t.deux}</b>`].filter(Boolean).join('<i></i>'); boutonLecture.dataset.joue = S.joue; boutonLecture.setAttribute('aria-label', S.joue ? 'Arrêter' : 'Lire'); facade.classList.toggle('plan', auPlan()); facade.classList.toggle('rec', S.rec);
}
// la marge du prototype, réglée en regardant le vrai écran ; la page s'en souvient
{ const p = document.getElementById('marge'), dite = () => { p.querySelector('output').textContent = toile.marge ? `${toile.marge} points` : 'aucune'; }, garder_ = (x) => { try { if (x === undefined) return localStorage.getItem('marge'); localStorage.setItem('marge', x); } catch { /* la page n'a pas le droit de se souvenir */ } return null; }; const la = garder_(); toile.marge = la === null ? MARGE_DU_PROTOTYPE : borne(+la || 0, 0, 12); dite(); p.addEventListener('click', (e) => { const n = +e.target.dataset?.pas; if (!n) return; toile.marge = borne(toile.marge + n, 0, 12); dite(); garder_(toile.marge); }); }
let dernier = 0;
function battre() {
  requestAnimationFrame(battre); const n = heureMur(); if (n - dernier < 0.03) return; dernier = n; avancer(n, window.horloge?.()); window.entendre?.(); composer(toile); const g = toile.gris(); peindre(encre, g, point); window.auVrai?.(g); dire();
}
new ResizeObserver(mesurer).observe(document.documentElement); addEventListener('resize', mesurer); mesurer(); boutons.forEach((b, i) => b.style.setProperty('--tour', `${angles[i]}deg`));
MAINTENANT = heureMur(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) S.joue = false; else S.allume = { f: 'pieuvre', debut: MAINTENANT + 0.2, duree: 2.1 };
battre();
