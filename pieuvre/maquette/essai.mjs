// Les essais de la maquette, sans navigateur : chaque page se dessine, aucune cible de Compo sous 24 × 22 pixels,
// et des milliers de gestes au hasard (touchers, glissés, touches, le temps qui passe) ne cassent rien.
//   node essai.mjs [gestes] [graine]
import { neuf } from './morceau.js';
import { A, accueil, avancer, preparer, rendre, sous } from './pages.js';
import { PAGES } from './planche.mjs';

let echecs = 0, essais = 0; const verifier = (ok, ...dit) => { essais++; if (!ok) { echecs++; console.log('  ÉCHEC :', ...dit); } };
let graine = +(process.argv[3] ?? 1); const hasard = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 2 ** 32; }, entier = (n) => Math.floor(hasard() * n);
await preparer();

console.log('[essai] chaque page se dessine ; ses cibles tiennent dans l’écran ; en Compo, aucune sous 24 × 22');
for (const [nom, P] of Object.entries(PAGES)) {
  const S = neuf(); P.etat(S); let R; try { R = P.accueil ? accueil(S) : rendre(S); } catch (x) { verifier(false, nom, x.stack.split('\n').slice(0, 3).join(' | ')); continue; }
  verifier(R.haut.lumiere() > 0.01 && R.bas.lumiere() > 0.02, nom, 'un écran est vide');
  verifier(R.haut.lumiere() < 0.2 && R.bas.lumiere() < 0.2, nom, 'trop de lumière', R.haut.lumiere().toFixed(3), R.bas.lumiere().toFixed(3));
  verifier((R.bas.cadres ?? 0) <= 1, nom, `${R.bas.cadres} cadres en bas : un seul au plus, la croix`); verifier(!R.haut.cadres, nom, 'un cadre en haut');
  // l'écran du haut garde sa marge : celle du bas, rien d'allumé à moins de 4 pixels d'un bord
  { const { q, l, h } = R.haut; let sort = 0; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if ((x < 4 || x >= l - 4 || y < 4 || y >= h - 4) && q[(y * l + x) * 3 + 1] > 0.05) sort++; verifier(!sort, nom, `${sort} pixels allumés dans la marge de l'écran du haut`); }
  for (const c of R.cibles) {
    verifier(c.x >= 0 && c.y >= 0 && c.x + c.l <= 256.5 && c.y + c.h <= 192, nom, c.nom, 'sort de l’écran', c.x, c.y, c.l, c.h);
    if (S.mode === 'compo' && !c.piano) verifier(c.l >= 24 && c.h >= 22, nom, c.nom, `fait ${c.l} × ${c.h}`);   // le piano : des touches de 16, comme dans le jeu
  }
  // deux cibles ne se recouvrent pas (sauf un réglage dans sa rangée)
  for (let i = 0; i < R.cibles.length; i++) for (let j = i + 1; j < R.cibles.length; j++) { const a = R.cibles[i], b = R.cibles[j], lx = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), ly = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (lx > 2 && ly > 2 && !(a.piano && b.piano)) verifier(false, nom, `${a.nom} et ${b.nom} se recouvrent de ${lx.toFixed(0)} × ${ly.toFixed(0)}`); }
}

const N = +(process.argv[2] ?? 4000); console.log(`[essai] ${N} gestes au hasard`);
const S = neuf(), TOUCHES = [() => A.lecture(S), () => A.mode(S), () => A.ongletSuivant(S), () => A.pisteSuivante(S), () => A.suivante(S), () => A.rejouer(S)]; let vues = new Set(), dernier = '';
for (let i = 0; i < N; i++) {
  try {
    if (i === Math.floor(N / 2)) { S.table = 0; S.M.pistes[0].table = 1; }     // la seconde moitié : un son qui se lit à une place
    const R = rendre(S); verifier((R.bas.cadres ?? 0) <= 1, `au geste ${i}, après « ${dernier} » : ${R.bas.cadres} cadres`); vues.add(`${S.mode}.${S.page[S.mode]}.${S.piste}.${S.groupe}.${S.section}.${S.liste}`);
    const q = hasard();
    if (q < 0.08) { dernier = 'touche'; TOUCHES[entier(TOUCHES.length)](); }
    else if (q < 0.25) { dernier = 'temps'; avancer(S, hasard() * 9); }
    else { const c = R.cibles[entier(R.cibles.length)]; dernier = c.nom; verifier(sous(R.cibles, c.x + c.l / 2, c.y + c.h / 2) !== undefined, 'cible introuvable', c.nom); if (c.glisser && hasard() < 0.5) { c.glisser((hasard() - 0.5) * 200, c.valeur?.(), hasard() * 256, hasard() * 192); c.lacher?.(); } else c.faire(); }
    // le morceau reste dans ses bornes
    const M = S.M; verifier(M.tempo >= 40 && M.tempo <= 240 && M.accords.length >= 1 && M.accords.length <= 16 && S.accord < M.accords.length && S.scene < M.scenes.length && S.vue < 4 && S.pas >= 0 && S.pas < 16, 'hors bornes après', dernier, JSON.stringify({ tempo: M.tempo, accords: M.accords.length, accord: S.accord, scene: S.scene, vue: S.vue, pas: S.pas }));
    for (const P of [...M.pistes, M.batterie]) verifier(P.longueur >= 1 && P.longueur <= 64 && S.vue * 16 < Math.max(16, Math.ceil(M.pistes[Math.min(S.piste, 3)].longueur / 16) * 16 + 48), 'longueur', P.longueur);
  } catch (x) { verifier(false, `au geste ${i}, après « ${dernier} » :`, x.stack.split('\n').slice(0, 4).join(' | ')); break; }
}
console.log(`  ${vues.size} pages différentes vues`);
console.log(`${essais} essais, ${echecs} échecs`); process.exit(echecs ? 1 : 0);
