// Rendre un écran et le vérifier.
//   node rendre.mjs <nom>             : images/<nom>.png (au repos), -molette.png (qu'on tourne), -vraie-taille.png, .gif (animé), et le bilan
//   node rendre.mjs <nom> --travail f : une planche de huit états dans le fichier f, pour regarder en travaillant
//   node rendre.mjs <nom> --etat '{"v":[0,8,0,45],"actif":0}' f.png [t] : un état précis, à 8 points d'image par point
import { Toile, L, H } from '../ecrans-trait/toile.js';
import { Image, planche } from '../ecrans-trait/image.mjs';
import { ecrireGif } from '../ecrans-trait/gif.mjs';
import { secondes, TEMPO } from '../ecrans-trait/musique.js';

const [, , nom, quoi, a, b, c] = process.argv, { FICHE: F, dessiner, cachette } = await import(`./dessins/${nom}.js`);
const etatDe = (o = {}) => ({ actif: -1, ...F.repos, ...o }), M = F.molettes, tempo = F.repos.tempo ?? TEMPO, repos = F.repos.t ?? 0, boucle = secondes(F.boucle ?? 32, tempo);
const image = (etat, t, sansTexte = false) => { const T = new Toile(); T.sansTexte = sansTexte; dessiner(T, etat, t); return T; };
const grand = (g, f, k = 8) => { const m = k >= 4 ? 16 : 20; new Image(L * k + 2 * m, H * k + 2 * m, [0, 0, 0]).poser(g, m, m, k).ecrire(f); };
const bout = (q, i) => etatDe({ v: M.map((s, j) => (i === undefined || i === j ? q(s) : F.repos.v[j])) }), bas = (s) => s.de ?? 0, haut = (s) => s.a ?? (s.choix ? s.choix.length - 1 : 100);

if (quoi === '--etat') { const e = etatDe(JSON.parse(a)); grand(image(e, c === undefined ? e.t ?? repos : +c).gris(), b); process.exit(); }
if (quoi === '--travail') {
  const E = [[etatDe(), repos], [etatDe(F.tourne), F.tourne?.t ?? repos], [bout(bas), repos], [bout(haut), repos], ...[1, 2, 3, 4].map((q) => [etatDe(), repos + (boucle * q) / 4.6])];
  planche(a, E.map(([e, t]) => image(e, t).gris()), 6, 2); process.exit();
}

/** L'écran, puis la pieuvre cachée par-dessus. */
const avecElle = (etat, t, vie = 1) => { const T = image(etat, t); cachette(T, etat, t, vie); return T; };
if (quoi === '--cachette') { planche(a, [0.25, 0.5, 0.75, 1].map((q) => avecElle(etatDe(F.calme), repos, q).gris()).concat([1, 2, 3, 4].map((q) => avecElle(etatDe(F.calme), repos + (boucle * q) / 4.6).gris())), 6, 2); process.exit(); }

grand(image(etatDe(), repos).gris(), `images/${nom}.png`); grand(image(etatDe(F.tourne), F.tourne?.t ?? repos).gris(), `images/${nom}-molette.png`); grand(image(etatDe(), repos).gris(), `images/${nom}-vraie-taille.png`, 2);
const N = Math.max(2, Math.round(boucle * 25)), film = Array.from({ length: N }, (_, i) => image(etatDe(), repos + (i / N) * boucle).gris()); ecrireGif(`images/${nom}.gif`, film, 4, 4);

if (cachette) { grand(avecElle(etatDe(F.calme), repos).gris(), `images/${nom}-cachette.png`); ecrireGif(`images/${nom}-cachette.gif`, film.map((_, i) => avecElle(etatDe(F.calme), repos + (i / N) * boucle, Math.min(1, i / 25, (N - 1 - i) / 6)).gris()), 4, 4); }

// le bilan : ce que l'écran coûte, et ce qui ne va pas
const cas = [...film.map((_, i) => [`t ${i}`, etatDe(), repos + (i / N) * boucle]), ['tourne', etatDe(F.tourne), F.tourne?.t ?? repos], ['tout au plus bas', bout(bas), repos], ['tout au plus haut', bout(haut), repos], ...M.flatMap((s, i) => (s.nom ? [[`${s.nom} au plus bas, tournée`, { ...bout(bas, i), actif: i }, repos], [`${s.nom} au plus haut, tournée`, { ...bout(haut, i), actif: i }, repos]] : []))];
const suites = (g) => { let n = 0; for (let i = 0; i < g.length;) { let j = i; const max = g[i] ? 8 : 2048; while (j < g.length && g[j] === g[i] && j - i < max) j++; n += !g[i] && j - i > 7 ? 2 : 1; i = j; } return n; };
let ms = 0, pire = 0, octets = 0, lumiere = 0; const plaintes = new Map(), dire = (s, ou) => plaintes.set(s, [...(plaintes.get(s) ?? []), ou]);
for (const [ou, e, t] of cas) {
  const t0 = performance.now(), T = image(e, t), d = performance.now() - t0; ms += d; pire = Math.max(pire, d);
  if (T.p.some((v) => !Number.isFinite(v))) dire('un point n’est pas un nombre', ou);
  const g = T.gris(); octets = Math.max(octets, suites(g)); lumiere = Math.max(lumiere, g.reduce((s, v) => s + v, 0) / 15 / 8192);
  const fond = image(e, t, true).gris();
  T.textes.forEach((q, i) => {
    if (q.x < 0 || q.y < 0 || q.x + q.l > L || q.y + q.h > H) dire(`« ${q.s} » sort de l'écran`, ou);
    for (const r of T.textes.slice(i + 1)) if (q.x < r.x + r.l && r.x < q.x + q.l && q.y < r.y + r.h && r.y < q.y + q.h) dire(`« ${q.s} » et « ${r.s} » se touchent`, ou);
    let sous = 0; for (let y = Math.max(0, q.y); y < Math.min(H, q.y + q.h); y++) for (let x = Math.max(0, q.x); x < Math.min(L, q.x + q.l); x++) if (fond[y * L + x] > 2) sous++;
    if (sous > 1) dire(`un dessin passe sous « ${q.s} »`, ou);
  });
}
// la pieuvre cachée : rien tant qu'elle n'est pas là, jamais sur un mot
if (cachette) for (const [ou, e] of [['au repos', etatDe()], ['au calme', etatDe(F.calme)], ['réglages tournés', etatDe({ ...F.tourne, actif: -1, t: repos })], ['tout au plus bas', bout(bas)], ['tout au plus haut', bout(haut)]]) for (let i = 0; i < N; i += 5) for (const vie of [0, 0.4, 1]) {
  const t = repos + (i / N) * boucle, T = image(e, t), avant = T.gris(), textes = [...T.textes]; cachette(T, e, t, vie); const g = T.gris(), change = (x, y) => Math.abs(g[y * L + x] - avant[y * L + x]) > 1;
  if (!vie) { if (g.some((v, j) => v !== avant[j])) dire('la pieuvre cachée se voit alors que `vie` vaut 0', ou); continue; }
  for (const q of textes) { let n = 0; for (let y = Math.max(0, q.y); y < Math.min(H, q.y + q.h); y++) for (let x = Math.max(0, q.x); x < Math.min(L, q.x + q.l); x++) if (change(x, y)) n++; if (n) dire(`la pieuvre cachée touche « ${q.s} »`, ou); }
}
console.log(`${nom} : ${F.titre} — ${F.figure}${cachette ? ' (et la pieuvre cachée)' : ''}`);
console.log(`  calcul ${(ms / cas.length).toFixed(2)} ms, au pire ${pire.toFixed(1)} (à tenir : 2) ; une image pèse au plus ${octets} octets (à tenir : 3000) ; lumière ${(lumiere * 100).toFixed(1)} % (à tenir : 20)`);
if (M.length !== 4) console.log('  ! il faut quatre molettes (une molette sans rôle : { nom: \'\' })');
for (const [s, ou] of plaintes) console.log(`  ! ${s} : ${ou.slice(0, 3).join(', ')}${ou.length > 3 ? ` et ${ou.length - 3} autres` : ''}`);
if (!plaintes.size) console.log('  rien à redire');
