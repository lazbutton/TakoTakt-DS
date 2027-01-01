// Le cœur de la maquette sans navigateur : node essai.mjs. Des parcours écrits, puis des gestes au hasard.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const ici = import.meta.dirname, lire = (f) => readFileSync(`${ici}/${f}`, 'utf8');
export function monter() { const c = vm.createContext({ console, Math, JSON, performance, structuredClone }); vm.runInContext(`${lire('sortie/ecrans.js')}\n${lire('page/coeur.js')}\nglobalThis.V1 = { M, S, get D() { return D; }, get REPERES() { return REPERES; }, tourner, lacher, cliquer, plan, avancer, composer, pourLeSon, ici, lire, valeurs, pagesDe, rang, montrer, annuler, garder, allerA, ficheDe, SONS, MODES, PISTES, TAKO, melange };`, c); return c.V1; }
let echecs = 0, vus = 0; const dire = (ok, quoi) => { vus++; if (!ok) { echecs++; console.log('  ÉCHEC', quoi); } };
if (process.argv[1] === import.meta.filename) {
  const V = monter(), { S, M } = V, T = new M.toile.Toile(); let n = 0; const image = (dt = 0.04) => { n += dt; V.avancer(n); V.composer(T); return T.gris(); }, attendre = (s) => { for (let i = 0; i < s / 0.04; i++) image(); };
  attendre(0.2); dire(V.ici().f === 'iris', 'on commence sur TONE'); const coupure = () => V.lire({ f: 'iris' })[0], c0 = coupure();
  V.tourner(0, 10); dire(coupure() === c0 + 10, 'dix crans ouvrent la coupure de dix'); V.cliquer(0); dire(coupure() === c0, 'un clic rend la valeur d’avant'); V.cliquer(0); dire(coupure() === c0 + 10, 'un second clic rend la sienne');
  V.tourner(0, 15, true); image(); dire(V.D.bouge[1]['iris||0']?.dose === 30, 'tenir et tourner la fait bouger'); V.lacher(0); const vues = new Set(); for (let i = 0; i < 60; i++) { image(); vues.add(V.valeurs({ f: 'iris' })[0]); } dire(vues.size > 8, `elle bouge seule (${vues.size} valeurs)`); dire(new Set(Array.from({ length: 60 }, () => { image(); return V.pourLeSon().patches[1][9]; })).size > 8, 'et le son avec elle');
  V.annuler(); dire(!V.D.bouge[1]['iris||0'], 'annuler retire le mouvement'); V.annuler(); V.annuler(); V.annuler(); dire(coupure() === c0, 'annuler encore rend la coupure du départ');
  const noms = V.pagesDe().map((p) => p.nom).join(' '); console.log('  ligne SOUND de la basse :', noms); for (let i = 0; i < V.pagesDe().length; i++) { V.tourner(4, 1); image(); } dire(V.ici().f === 'iris', 'un tour complet revient au même écran');
  V.cliquer(4); dire(V.ici().f === 'mobile', 'cliquer Tako : LIVE'); V.tourner(0, 40, true); dire(V.D.valeurs.mobile[0] === 40, 'le filtre du Live se tient'); V.lacher(0); dire(V.D.valeurs.mobile[0] === 0, 'et revient quand on lâche'); V.tourner(0, 25); dire(V.D.valeurs.mobile[0] === 25, 'tourné sans tenir, il reste'); V.cliquer(4); dire(V.ici().f === 'iris', 'recliquer : on retrouve son écran');
  V.montrer({ f: 'mime' }); const avant = [...V.melange(1)]; V.tourner(1, 100); dire(JSON.stringify(V.melange(1)) === JSON.stringify(V.D.gardes[1][1].p), 'MORPH à fond : exactement le son visé'); V.cliquer(1); dire(JSON.stringify(V.melange(1)) === JSON.stringify(avant), 'à zéro : exactement le sien'); V.tourner(1, 50); V.montrer({ f: 'iris' }); const m = coupure(); V.tourner(0, 3); dire(coupure() === m + 3 && !V.D.poids[1].some(Boolean), 'régler ailleurs fait du mélange le nouveau son');
  V.plan(true); V.cliquer(3); dire(V.D.gardes[1][0].nom === 'ACID 2', `garder (${V.D.gardes[1][0].nom})`); V.plan(true); V.tourner(4, 3); dire(S.piste === 4, 'Tako tenue et tournée change de piste'); V.plan(false); image(); console.log('  ligne SOUND de la batterie :', V.pagesDe().map((p) => p.nom).join(' '));
  // des gestes au hasard : jamais d'erreur, jamais une valeur hors de sa course
  let g = +(process.argv[2] ?? 12345); const h = (k) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g % k; }; const t0 = performance.now(); let images = 0;
  for (let k = 0; k < 6000; k++) {
    const q = h(14); if (q < 6) V.tourner(h(4), h(2) ? 1 + h(9) : -1 - h(9), h(5) === 0); else if (q < 8) V.tourner(4, h(2) ? 1 : -1, h(4) === 0); else if (q < 10) V.cliquer(h(4)); else if (q === 10) V.cliquer(4); else if (q === 11) V.plan(!S.tako); else if (q === 12) V.lacher(h(4)); else if (h(3) === 0) V.annuler();
    if (k % 4 === 0) { const G = image(0.02 + h(5) * 0.03); images++; if (G.some((x) => !Number.isFinite(x))) dire(false, `image ${k}`); }
    const p = V.ici(); if (!p.vue) { const v = V.lire(p); V.ficheDe(p).molettes.forEach((mo, i) => { if (!mo.nom) return; const [de, a] = mo.choix ? [0, mo.choix.length - 1] : [mo.de ?? 0, mo.a ?? 100]; if (!Number.isFinite(v[i]) || (v[i] < de - 0.51 && !['ciel'].includes(p.f)) || (v[i] > a + 0.51 && !['ciel', 'roue'].includes(p.f))) dire(false, `${p.f} ${mo.nom} vaut ${v[i]} (${de} à ${a}) au geste ${k}`); }); }
    const e = V.pourLeSon(); if (e.patches.some((x) => x.length !== 40 || x.some((y) => !Number.isFinite(y) || y < 0 || y > 127))) { dire(false, `patch faux au geste ${k}, sur ${p.f}`); if (echecs > 8) break; }
  }
  console.log(`  6 000 gestes, ${images} images, ${((performance.now() - t0) / 1000).toFixed(1)} s`); console.log(`${vus} contrôles, ${echecs} échec${echecs > 1 ? 's' : ''}`); process.exit(echecs ? 1 : 0);
}
