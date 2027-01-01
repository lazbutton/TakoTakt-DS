// L'onglet « Try it » : cinq molettes, et l'écran qui les suit. Trois écrans du son, dans leur ordre : TUNE, TONE, ENV ; Tako tenue : le plan ;
// Tako tenue et la 2 cliquée : lecture, arrêt. Les traits sont ceux des dessins du Pupitre. node try_it.mjs PROJET
import { writeFileSync } from 'node:fs';
import { Plume, simplifier, gris } from './plume.mjs';
import { arc, grille } from '../../../ecrans-trait/toile.js';
import { secondes } from '../../../ecrans-trait/musique.js';
import { MODES as AVANT } from '../../../ecrans-trait/pages.js';
import { MODES } from '../../pages.js';
const PROJET = process.argv[2], S = 0.48, r2 = (v) => +v.toFixed(2), mm = (v) => (Math.abs(v) < 0.005 ? 0 : `${r2(v)} mm`), X = (x) => (x - 63.5) * S, Y = (y) => (31.5 - y) * S;
const NOIR = '#050509', props = {}, sorties = [], Z = -0.12, SOUS = 1.3;
/** Un trait du dessin ; (ox, oy) : le point de la dalle où est l'origine de l'objet qui le porte. */
const fil = ({ P, n }, ox = 63.5, oy = 31.5, z = 0) => (P.length === 1
  ? { box: ['0.42 mm', '0.42 mm', '0.1 mm'], at: [mm((P[0][0] - ox) * S), mm((oy - P[0][1]) * S), mm(z)], color: gris(n), finish: 'glow', ghost: true }
  : { tube: P.map(([x, y]) => [mm((x - ox) * S), mm((oy - y) * S), mm(z)]), d: '0.42 mm', color: gris(n), finish: 'glow', ghost: true });
const boite = (l, h, texte, encre) => ({ box: [mm(l * S), mm(h * S), '0.02 mm'], color: NOIR, ghost: true, ...(texte ? { text: texte, ink: encre } : {}) });
const mot = (t, n = 9) => ({ ...boite(t.l + 3, t.h + 3, t.s, gris(n)), at: [mm(X(t.x + (t.l - 1) / 2)), mm(Y(t.y + (t.h - 1) / 2)), '-0.07 mm'] });
/** Un écran : il monte de sous la dalle quand c'est son tour ; ce qu'il porte monte avec lui. */
function ecran(nom, quand, shapes, debut = false) { props[nom] = { on: 'ecran', at: [0, 0, mm(debut ? Z : Z - SOUS)], shapes }; sorties.push({ change: nom, shift: [0, 0, debut ? `if(${quand}, 0, ${-SOUS} mm)` : `if(${quand}, ${SOUS} mm, 0)`] }); }
/** Un morceau d'écran qui bouge avec sa molette. */
function morceau(nom, sur, shapes, [x, y], sortie) { props[nom] = { on: sur, at: [mm(X(x)), mm(Y(y)), 0], shapes }; if (sortie) sorties.push({ change: nom, ...sortie }); }
/** Un nombre, ou un choix : `textes` : [condition, texte]. */
function nombre(nom, sur, [cx, cy, l, h], textes) { props[nom] = { on: sur, at: [mm(X(cx)), mm(Y(cy)), '-0.06 mm'], shapes: [boite(l, h, ' ', '#fcfcff')] }; for (const [c, t] of textes) sorties.push({ screen: nom, ...(c ? { when: c } : {}), text: t }); }
async function dessin(f, e = {}, t) { const M = await import(`${f === 'boulier' ? '../../dessins' : '../../../ecrans-trait'}/${f}.js`), T = new Plume(); grille.fine = true; M.dessiner(T, { ...M.FICHE.repos, actif: -1, piste: 'BASS', nom: 'ACID', ...e }, t ?? M.FICHE.repos.t ?? 1); return { L: T.L.map((q) => ({ n: q.n, P: simplifier(q.P) })), mots: T.textes }; }
const cle = (q) => JSON.stringify([Math.round(q.n), q.P.map((p) => p.map((v) => Math.round(v * 10)))]), nombreux = (m) => /^[+\d][\d.]*$/.test(m.s), milieu = (m) => m.x + (m.l - 1) / 2;
props.fond = { on: 'ecran', at: [0, 0, '-0.27 mm'], shapes: [boite(134.5, 67.2)] };
const V = { tune: [7, 0, 60, 0], tone: [58, 35, 60, 25], env: [56.4, 71.1, 55, 77] };
// --- TUNE : le boulier ; la perle du milieu suit SEMI et FINE, sa largeur LEVEL
{
  const d = await dessin('boulier'), perle = d.L.filter((q) => q.n > 14.5 && q.P.length > 6), autres = d.L.filter((q) => !perle.includes(q)), y0 = 21 - 7 * (17 / 24), M = ['MIX', 'SYNC', 'FM', 'RING'];
  ecran('tune', 'is(vue, 0)', [...autres.map((q) => fil(q)), fil({ P: [[64, 14], [64, 18]], n: 9 }), ...d.mots.filter((m) => !nombreux(m) && !M.includes(m.s)).map((m) => mot(m))]);
  morceau('perle', 'tune', [{ ball: [mm(9.6 * S), mm(6 * S), '0.06 mm'], at: [0, 0, '0.25 mm'], color: NOIR, ghost: true }, fil({ P: arc(0, 0, 4.8, 3), n: 15 }, 0, 0, 0.3)], [64, y0], { shift: [0, `(t1 + t2 / 100 - 7) * ${r2((17 / 24) * S)} mm`, 0], scale: ['(3 + 0.03 * t3) / 4.8', 1, 1] });
  for (let i = 0; i < 3; i++) nombre(`tune_${i + 1}`, 'tune', [16 + i * 32, 57, 30, 14], [[null, `{t${i + 1}}`]]); nombre('tune_4', 'tune', [112, 57, 30, 12], M.map((t, k) => [`is(round(t4), ${k})`, t]));
}
// --- TONE : l'iris, à sept ouvertures ; ses lames suivent CUTOFF
{
  const N = 7, pas = 100 / (N - 1), D = []; for (let k = 0; k < N; k++) D.push(await dessin('iris', { v: [k * pas, 35, 60, 25] })); const vus = D.map((d) => new Set(d.L.map(cle))), partout = (q) => vus.every((s) => s.has(cle(q))), base = await dessin('iris');
  ecran('tone', 'is(vue, 1)', [...D[0].L.filter(partout).map((q) => fil(q)), ...base.mots.filter((m) => !nombreux(m)).map((m) => mot(m, m.h > 9 ? 15 : 9))], true);
  for (let k = 0; k < N; k++) { morceau(`iris_${k}`, 'tone', D[k].L.filter((q) => !partout(q)).map((q) => fil(q)), [63.5, 31.5], { opacity: `is(round(s1 / ${r2(pas)}), ${k})` }); if (k !== Math.round(V.tone[0] / pas)) props[`iris_${k}`].opacity = 0; }
  base.mots.filter(nombreux).forEach((m, i) => nombre(`tone_${i + 1}`, 'tone', [milieu(m), m.y + 6, 27, 14], [[null, `{s${i + 1}}`]]));
}
// --- ENV : la voie des montagnes russes, morceau par morceau ; chaque molette tient le sien
{
  const d = await dessin('montagnes'), ease = (a, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * (1.5 * t - 1.5 * t * t + t ** 3), a[1] + (b[1] - a[1]) * (3 * t * t - 2 * t ** 3)]; });
  ecran('env', 'is(vue, 2)', [fil({ P: [[0, 61.6], [127, 61.6]], n: 5 }), ...d.mots.filter((m) => m.h < 9 && m.s !== 'S').map((m) => mot(m))]);
  const bas = `(26 - plat) * ${S} mm`, M = (nom, x, y, P, o) => morceau(nom, 'env', [fil({ P: simplifier(P, 0.1), n: 14 }, x, y)], [x, y], o);
  M('env_a0', 1, 60, [[1, 60], [31, 60]], { scale: ['(31 - la) / 30', 1, 1] }); M('env_a1', 32, 60, ease([2, 60], [32, 26]), { scale: ['la / 30', 1, 1] });
  M('env_d0', 32, 26, ease([32, 26], [62, 59]), { scale: ['ld / 30', '(plat - 26) / 33', 1] }); M('env_d1', 64, 26, [[34, 26], [64, 26]], { scale: ['(32 - ld) / 30', 1, 1], shift: [0, bas, 0] });
  M('env_s', 64, 26, [[64, 26], [96, 26]], { shift: [0, bas, 0] }); M('env_r0', 96, 60, ease([96, 28], [126, 60]), { scale: ['lr / 30', '(60 - plat) / 32', 1] }); M('env_r1', 126, 60, [[96, 60], [126, 60]], { scale: ['max(0.02, (30 - lr) / 30)', 1, 1] });
  for (let i = 1; i <= 4; i++) nombre(`env_${i}`, 'env', [[16, 48, 79, 112][i - 1], 14, 30, 13], [[null, i === 3 ? '{e3}' : `{sec${i}:2} s`]]);
}
// --- Tako tenue : le plan, une station par écran ; la 2 cliquée : ses yeux
{
  AVANT.splice(0, AVANT.length, ...MODES); const noms = ['TUNE', 'TONE', 'ENV'], rangs = noms.map((n) => MODES[0].pages.findIndex((p) => p.nom === n)), D = []; for (const r of rangs) D.push(await dessin('metro', { v: [0, r, 1, 140], pages: [r, 0, 2, 0, 0] }));
  const vus = D.map((d) => new Set(d.L.map(cle))), partout = (q) => vus.every((s) => s.has(cle(q))), ou = D.map((d) => { const P = d.L.find((q) => !partout(q) && q.P.length > 6 && q.n > 14).P, x = P.map((p) => p[0]), y = P.map((p) => p[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; });
  const la = D[1].mots.find((m) => m.s === 'TONE'); ecran('plan', 'is(vue, 3)', [...D[1].L.filter((q) => !q.P.every(([x, y]) => Math.hypot(x - ou[1][0], y - ou[1][1]) < 3.3)).map((q) => fil(q)), fil({ P: simplifier(arc(...ou[1], 2)), n: 10 }), ...D[1].mots.filter((m) => m !== la).map((m) => mot(m, m.s === 'SOUND' || m.h > 9 ? 15 : 8))]);
  const va = (a) => `if(is(page, 0), ${r2((ou[0][a] - ou[1][a]) * S * (a ? -1 : 1))} mm, if(is(page, 2), ${r2((ou[2][a] - ou[1][a]) * S * (a ? -1 : 1))} mm, 0 mm))`;
  morceau('gare', 'plan', [{ cylinder: [mm(6 * S), '0.04 mm'], at: [0, 0, '0.25 mm'], color: NOIR, ghost: true }, fil({ P: arc(0, 0, 3), n: 15 }, 0, 0, 0.3), { cylinder: [mm(2.4 * S), '0.04 mm'], at: [0, 0, '0.3 mm'], color: '#fcfcff', finish: 'glow', ghost: true }], ou[1], { shift: [va(0), va(1), 0] });
  nombre('nom', 'plan', [15, la.y + 6, 34, 15], noms.map((n, k) => [`is(page, ${k})`, n]));
  for (const [nom, joue, v] of [['joue', 1, 4], ['stop', 0, 5]]) { const d = await dessin('lance-yeux', { joue, ou: joue ? 'DROP' : 'BAR 24', film: '', depuis: 0 }, secondes(6)); ecran(nom, `is(vue, ${v})`, [...d.L.map((q) => fil(q)), ...d.mots.map((m) => mot(m, m.h > 9 ? 15 : 8))]); }
}
// --- ce que font les molettes. Vers la droite, ça monte : l'angle du joint, lui, descend. 2 degrés par point ; un cran, 18 degrés, par écran, demi-ton ou choix
const L = {}; for (let i = 1; i <= 4; i++) { L[`r${i}`] = `pret * not(tenu) * (p${i} - a${i}) / 1 deg`; L[`p${i}`] = `a${i}`; }
Object.assign(L, { rt: 'pret * (pt - at) / 1 deg', pt: 'at', et: 'max(tt > 0.3 N, zt < -0.3 mm)', tenu: 'et * (held(et) > 0.4 s)', n: 'if(pret, clamp(n + not(et) * rt / 18, -0.45, 2.45), 1)', page: 'clamp(round(n), 0, 2)' });
const reglage = (nom, page, i, debut, deg, bas, haut) => { L[nom] = `if(pret, clamp(${nom} + is(page, ${page}) * r${i} / ${deg}, ${bas}, ${haut}), ${debut})`; };
V.tune.forEach((v, i) => reglage(`t${i + 1}`, 0, i + 1, v, [18, 2, 2, 18][i], [-24, -50, 0, 0][i], [24, 50, 100, 3][i])); V.tone.forEach((v, i) => reglage(`s${i + 1}`, 1, i + 1, v, 2, 0, 100)); V.env.forEach((v, i) => reglage(`e${i + 1}`, 2, i + 1, v, 2, 0, 100));
for (const i of [1, 2, 4]) L[`sec${i}`] = `exp(e${i} * ${(Math.log(10) / 25).toFixed(5)}) / 1000`;
const large = (i) => `4 + 26 * exp(0.34 * ${(Math.log(10)).toFixed(5)} * (e${i} / 25 - 4))`; Object.assign(L, { la: large(1), ld: large(2), lr: large(4), plat: '59 - 0.31 * e3' });
Object.assign(L, { clic: 'max(c2 > 0.3 N, z2 < -0.3 mm)', ordre: 'tenu * rose(clic)', lecture: 'if(pret, mod(lecture + ordre, 2), 1)', fait: 'et * max(fait, ordre)', annonce: 'fait * (since(ordre) < 1.4 s)', vue: 'if(annonce, if(lecture, 4, 5), if(tenu * not(fait), 3, page))', pret: '1' });
const sensors = { at: { joint: 'molette_tako' }, zt: { joint: 'molette_tako.z' }, tt: { touch: 'bouton_tako' }, z2: { joint: 'molette_2.z' }, c2: { touch: 'bouton_2' } }; for (let i = 1; i <= 4; i++) sensors[`a${i}`] = { joint: `molette_${i}` };
const joints = {}; for (const m of ['1', '2', '3', '4', 'tako']) { joints[`molette_${m}`] = { friction: '0.008 N·m', sound: 'ratchet' }; joints[`molette_${m}.z`] = { spring: '6 N/mm', rest: '0.4 mm', damping: '0.02 N·s/mm' }; }
const pince = (m, c) => ({ kind: 'pinch', at: [0, 0, `0.6 * bouton_${m}.tall`], from: [c * 0.85, -0.35, 0.4], thumb: [0, -1, 0] }), doigt = (m, c) => ({ kind: 'finger', at: [0, 0, `axe_${m}.above + bouton_${m}.tall - bouton_${m}.bore`], from: [c * 0.6, -0.1, 0.79] });
const o = {
  title: 'Try it', about: 'Tourner, cliquer : trois écrans du son, et le plan', show: 'world', format: '4.161', physics: 8, result: 'simulated', place: 'desk', joints,
  props: { laptop: { model: 'laptop', at: ['all.xmin - 14 mm', 'all.ymax + 199 mm', 'all.zmin'] }, casque: { model: 'headphones', at: ['all.xmax + 150 mm', 'all.ymax + 95 mm', 'all.zmin'], turn: [0, 0, '25 deg'] }, ...props },
  grips: { bouton_1: pince('1', -1), bouton_2: pince('2', 1), bouton_3: pince('3', 1), bouton_4: pince('4', 1), bouton_tako: pince('tako', -1), axe_2: doigt('2', 1), axe_tako: doigt('tako', -1) },
  camera: { from: ['-15 deg', '48 deg'], at: ['0 mm', '-3 mm', '54 mm'], span: '266 mm' },
  electronics: { sensors, loop: L, outputs: sorties },
  scenes: [{ title: 'Essayer les écarts', duration: '12 s', expect: ['design stays upright', 'joint of molette_tako over 15 deg'], inputs: [], steps: [
    { t: '0.5 s', for: '1.2 s', drive: 'molette_1', to: '70 deg', grip: 'bouton_1', button: 'Fermer le filtre' }, { t: '2.2 s', for: '1.4 s', drive: 'molette_1', to: '-60 deg', grip: 'bouton_1', button: 'L’ouvrir' },
    { t: '4 s', for: '0.5 s', drive: 'molette_tako', to: '-18 deg', grip: 'bouton_tako', button: 'Le dessin d’après' }, { t: '5 s', for: '1.1 s', drive: 'molette_3', to: '80 deg', grip: 'bouton_3' },
    { t: '6.6 s', for: '0.7 s', drive: 'molette_tako', to: '18 deg', grip: 'bouton_tako', button: 'Celui d’avant' }, { t: '7.7 s', for: '0.9 s', drive: 'molette_1', to: '-150 deg', grip: 'bouton_1' },
    { t: '9.1 s', for: '1.8 s', push: 'axe_tako', force: [0, 0, '-7 N'], button: 'Tenir Tako, cliquer la 2' }, { t: '10.2 s', for: '0.3 s', push: 'axe_2', force: [0, 0, '-7 N'] }] }],
};
writeFileSync(`${PROJET}/try_it.tab.txt`, JSON.stringify(o)); console.log(Object.keys(props).length, 'objets,', sorties.length, 'sorties,', Object.keys(L).length, 'lignes de logique,', Object.keys(sensors).length, 'capteurs,', Math.round(JSON.stringify(o).length / 1024), 'Ko');
