// Le son, sans navigateur : le morceau de départ joué par le vrai moteur, mesuré ; puis chaque type, un verrou, une capture, les gestes.
import { ailleurs } from './construire.mjs';
import * as Mo from './morceau.js';
import { SYNTHE } from './synthe.js';
const { Moteur } = await import(`${ailleurs()}/moteur.js`);
const mod = new WebAssembly.Module(Buffer.from(SYNTHE, 'base64')); let echecs = 0; const v = (ok, q, p = '') => { if (!ok) echecs++; console.log(ok ? '  ok   ' : '  ÉCHEC', q, p); };
const m = new Moteur(mod), G = new Float32Array(32), D = new Float32Array(32), FREQ = 32768;
const envoyer = () => { for (let i = 0; i < 8; i++) m.faire(Mo.pourLeSon(i)); m.faire({ tempo: Mo.M.tempo }); };
const jouer = (s, sur = null) => { let haut = 0, q = 0, n = 0, nan = false; const t = process.hrtime.bigint(), N = Math.floor((s * FREQ) / 32); for (let b = 0; b < N; b++) { m.bloc(G, D); for (let k = 0; k < 32; k++) { const x = G[k]; if (!Number.isFinite(x)) nan = true; haut = Math.max(haut, Math.abs(x)); q += x * x; n++; } sur?.push(...G); } return { haut, rms: Math.sqrt(q / n), nan, charge: Number(process.hrtime.bigint() - t) / 1e9 / s }; };
const db = (x) => (20 * Math.log10(x + 1e-9)).toFixed(1);
envoyer(); m.faire({ joue: true });
Mo.M.scenes.forEach((s) => { m.faire({ aller: { clips: Object.fromEntries(s.clips.map((c, i) => [i, c])), scene: 0 } }); jouer(2.2); const r = jouer(4); v(!r.nan && r.rms > 0.02 && r.haut <= 1, `la scène ${s.nom}`, `${db(r.rms)} dB, crête ${db(r.haut)}, charge ${(r.charge * 100).toFixed(1)} %`); });
// chaque bras seul
for (let i = 0; i < 7; i++) { m.faire({ aller: { clips: Object.fromEntries([...Array(8)].map((_, k) => [k, k === i ? 0 : -1])) } }); jouer(2.5); const r = jouer(4); v(r.rms > 0.004 && !r.nan, `${Mo.M.pistes[i].nom} seul`, `${db(r.rms)} dB, crête ${db(r.haut)}`); }
// les types, l'un après l'autre, sur le même bras
m.faire({ aller: { clips: { 0: -1, 6: -1, 2: 0 } } }); for (const t of ['BASS', 'ARP', 'MELODY', 'DRUMS', 'CHORDS']) { Mo.changerType(2, t); m.faire(Mo.pourLeSon(2)); jouer(2.2); const r = jouer(3); v(r.rms > 0.004 && !r.nan, `le même bras en ${t}`, `${db(r.rms)} dB, ${Object.keys(Mo.M.pistes[2].clips[0].pas).length} pas`); }
// la boucle attrapée
m.faire({ aller: { clips: Object.fromEntries(Mo.M.scenes[3].clips.map((c, i) => [i, c])) } }); jouer(8); const i = Mo.ajouter('LOOP'); m.faire(Mo.pourLeSon(i)); m.nouvelles = []; m.faire({ capturer: i }); v(m.nouvelles.some((n) => n.capture === i && n.forme.length === 64), 'deux mesures attrapées', `${m.pistes[i].boucle?.n} trames`);
m.faire({ aller: { clips: Object.fromEntries([...Array(8)].map((_, k) => [k, k === i ? 0 : -1])) } }); jouer(4.2); const r = jouer(4); v(r.rms > 0.01 && !r.nan, 'la boucle seule joue', `${db(r.rms)} dB`);
// un verrou : un pas change la coupure, le suivant la rend
Mo.M.pistes[1].clips[0].pas[0].verr = { 9: 10 }; m.faire(Mo.pourLeSon(1)); m.faire({ aller: { clips: { 1: 0, [i]: -1 } } }); let vu = new Set(); for (let k = 0; k < 6000; k++) { m.bloc(G, D); vu.add([...m.pistes[1].verrous].join()); } v(vu.has('9') && vu.has(''), 'un pas verrouille CUTOFF, le suivant le rend');
for (const g of ['FILTER', 'ECHO', 'CRUSH', 'SPACE']) { m.pistes.forEach((p) => { p.vise = true; }); m.faire({ geste: [g, 0.3, 0.6] }); const a = jouer(1.5); m.faire({ lache: g }); jouer(0.6); v(!a.nan && a.haut <= 1 && !m.tenus.size, `le geste ${g}, puis lâché`, `${db(a.rms)} dB`); }
m.faire({ geste: ['flocon', [180, 30, 0, 100]], tout: true }); const f = jouer(1); m.faire({ lache: 'flocon' }); v(!f.nan, 'FREEZE', `${db(f.rms)} dB`);
m.faire({ joue: false }); jouer(6); const s = jouer(1); v(s.rms < 0.002, 'arrêté, il se tait', `${db(s.rms)} dB`);
console.log(echecs ? `${echecs} échec(s)` : '0 échec'); process.exit(echecs ? 1 : 0);
