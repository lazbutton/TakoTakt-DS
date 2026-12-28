// TakoTakt sur Mac : ce que toutes les pages partagent. Un réglage est le même objet partout : son nom, sa valeur, sa valeur de départ, ce
// qui peut le faire bouger (`vers`), et s'il peut changer à chaque pas (`pas`). Une page n'a plus qu'à dire lesquels elle montre.
import { AMBRE, BLANC, CLAIR, FAIBLE, FOND, MOT, barre, dessin, forme, grain, largeurMot, largeurNombre, mot, nombre, rond, trait } from './ds/outils.js';
import { arc } from './ds/dessins/toile.js';
import * as Mo from './morceau.js';
import * as Tel from './telephone.js';
import { EFFETS, GROUPES, dessinDuSon, direId, enMs, molette } from './reglages.js';
import { secondes, taper } from './musique.js';
import { dire, etat } from './son.js';
import { GLYPHES } from './glyphes.js';
import { D_INSTRUMENT, GENRES, genreDe } from './plugins.js';

export { AMBRE, BLANC, CLAIR, FAIBLE, FOND, MOT, barre, dessin, forme, grain, largeurMot, largeurNombre, mot, nombre, rond, trait, arc, Mo, Tel, EFFETS, GROUPES, dire, etat, secondes, taper, GLYPHES };
export const { FUTS, KITS, FAMILLES, LETTRES, COULEURS, ROMAINS, NOTES, GAMMES, TYPES, borne, mod, copie, garder, son, nomAccord, accordAu } = Mo;
export const { A, COUL, FICHES, SIGNES, lib, sous, plus, chevron, corbeille, choix, court, sync, syncTout, piste, clip, moment, table, duSon, lie, regl, tenirNotes } = Tel;
export const ROUGE = Tel.t5(31, 12, 14), ROSE = Tel.t5(31, 19, 24);

/** Le même état, vu autrement par une pièce de l'iPhone (une autre page) ; ce qu'elle écrit va au vrai. */
export const comme = (S, o) => new Proxy(S, { get: (t, k) => (k in o ? o[k] : t[k]), set: (t, k, v) => { if (k in o) o[k] = v; t[k] = v; return true; } });
export const mixer = () => dire(Mo.mixage());
const signe = (v) => (v > 0 ? `+${v}` : String(v)), cent = (v) => Math.round(v / 1.27);
export const db = (v) => (v <= 0 ? '-INF' : `${(40 * Math.log10(v / 80)).toFixed(1).replace('-0.0', '0.0')}`);

// --- Les plugins, les étapes d'un son ----------------------------------------------------------------------------------
/** Un plugin mène l'effet qui sonne à sa place, par ses quatre premiers réglages. */
export function mener(f) { FICHES[f.nom].molettes.forEach((m, i) => { const r = molette(m, f.v, i); r.v = r.choix ? Math.min(r.choix.length - 1, Math.floor((f.w[i] / 100.1) * r.choix.length)) : f.w[i]; }); }
export const vstNeuf = (nom) => { const k = genreDe(nom), G = GENRES[k], f = { nom: G.sonne, v: [...FICHES[G.sonne].repos.v], vst: nom, genre: k, w: [...G.repos] }; mener(f); return f; };
export const effetNeuf = (id) => ({ nom: id, v: [...FICHES[id].repos.v] });
export const rangFx = (e) => (/^fx\d/.test(e) ? +e.slice(2) : -1);
export function etapes(q) { if (!q) return []; const s = son(q); return [...(q.type === 'DRUMS' ? ['KIT', 'HIT'] : q.type === 'LOOP' ? ['LOOP'] : s.vst ? ['SYNTH', 'LFO'] : ['OSC', 'FILTER', 'ENV', 'LFO']), ...q.fx.map((_, i) => `fx${i}`)]; }
export const nomFx = (f) => f.vst ?? EFFETS.find((e) => e[0] === f.nom)[1], nomEtape = (q, e) => { const i = rangFx(e); return i >= 0 ? nomFx(q.fx[i]) : e === 'SYNTH' ? son(q).vst : e; };
/** Les pages d'une étape : un oscillateur, un filtre ou un LFO de plus. */
export const pagesDe = (e) => ({ OSC: ['OSC 1 AND 2', 'OSC 3', 'BODY'], FILTER: ['FILTER 1', 'FILTER 2'], ENV: ['VOLUME', 'FILTER'], LFO: ['LFO 1', 'LFO 2', 'LFO 3', 'LFO 4'] })[e] ?? null;
export const pageDe = (S, e = S.etape) => borne(S.pages[e] ?? 0, 0, (pagesDe(e)?.length ?? 1) - 1);

// --- Qui fait bouger quoi --------------------------------------------------------------------------------------------
export const SOURCES = [['lfo1', '1'], ['lfo2', '2'], ['lfo3', '3'], ['lfo4', '4'], ['env', 'ENV'], ['kick', 'KICK'], ['vel', 'VEL']], NOM_SOURCE = { lfo1: 'LFO 1', lfo2: 'LFO 2', lfo3: 'LFO 3', lfo4: 'LFO 4', env: 'ENVELOPE', kick: 'THE KICK', vel: 'VELOCITY' };
/** Là où va un LFO quand on le dit d'un mot. */
export const BUTS = [['m.hauteur', 'PITCH'], ['p.9', 'CUTOFF'], ['p.10', 'RESO'], ['p.14', 'DRIVE'], ['p.5', 'PULSE'], ['m.vol', 'VOLUME'], ['m.pan', 'PAN'], ['m.large', 'WIDTH'], ['m.echo', 'ECHO'], ['m.reverbe', 'REVERB']];
const NATIFS = { 'm.hauteur': 26, 'p.9': 27, 'p.5': 28, 'm.vol': 39 };     // ce que le premier LFO du synthé sait déjà mener seul
export function liensDe(q) { const s = son(q), L = []; if (s.p) for (const [vers, id] of Object.entries(NATIFS)) if (s.p[id] > 0) L.push({ de: 'lfo1', vers, q: cent(s.p[id]) }); return [...L, ...(s.liens ?? [])]; }
export const lienDe = (q, de, vers) => liensDe(q).find((l) => l.de === de && l.vers === vers);
/** Lier, doser ou délier (0). */
export function poserLien(q, de, vers, dose) { const s = son(q), d = Math.round(borne(dose, -100, 100)); if (de === 'lfo1' && s.p && vers in NATIFS) { s.p[NATIFS[vers]] = Math.round(Math.abs(d) * 1.27); return; } const L = (s.liens ??= []), i = L.findIndex((l) => l.de === de && l.vers === vers); if (!d) { if (i >= 0) L.splice(i, 1); } else if (i >= 0) L[i].q = d; else L.push({ de, vers, q: d }); }
/** Un effet s'en va, ou change de place : ses liaisons le suivent. */
export function suivre(q, place) { const s = son(q); if (s.liens) s.liens = s.liens.flatMap((l) => { const m = l.vers.match(/^fx\.(\d+)\.(\d)$/); if (!m) return [l]; const z = place(+m[1]); return z < 0 ? [] : [{ ...l, vers: `fx.${z}.${m[2]}` }]; }); for (const C of q.clips) for (const x of [...Object.values(C.pas), ...Object.values(C.futs).flatMap((L) => Object.values(L))]) if (x.fxv) { const o = {}; for (const [z, v] of Object.entries(x.fxv)) { const n = place(+z); if (n >= 0) o[n] = v; } if (Object.keys(o).length) x.fxv = o; else delete x.fxv; } }
const enLog = (m) => m.de > 0 && m.a / m.de >= 50;
Mo.poserLiens((q) => (son(q).liens ?? []).flatMap((l) => { const [g, a, b] = l.vers.split('.'), o = { de: l.de, q: l.q }; if (g === 'p') return [{ ...o, p: +a }]; if (g === 'm') return [{ ...o, m: a }]; if (g === 'f2') { const m = FICHES.cafe.molettes[+a]; return [{ ...o, z: 'f2', i: +a, min: m.de, max: m.a, log: enLog(m) }]; } const f = q.fx[+a], m = f && FICHES[f.nom]?.molettes[+b]; return !m || m.choix ? [] : [{ ...o, z: +a, i: +b, min: m.de, max: m.a, log: enLog(m) }]; }));
Mo.poserTraduction((q, x) => { if (!x.fxv) return undefined; const o = {}; for (const [z, L] of Object.entries(x.fxv)) { const f = q.fx[z]; if (!f) continue; const v = [...f.v]; for (const [i, u] of Object.entries(L)) if (i < 4) { const m = molette(FICHES[f.nom].molettes[i], v, i); m.v = m.choix ? Math.min(m.choix.length - 1, f.vst ? Math.floor((u / 100.1) * m.choix.length) : u) : u; (o[z] ??= {})[i] = v[i]; } } return o; });
const onde = (f, p) => { const k = Math.floor(p), q = p - k; return f === 0 ? Math.sin(q * 2 * Math.PI) : f === 1 ? (q < 0.25 ? q * 4 : q < 0.75 ? 2 - q * 4 : q * 4 - 4) : f === 2 ? (q < 0.5 ? 1 : -1) : f === 3 ? q * 2 - 1 : f === 4 ? 1 - q * 2 : f === 5 ? (Math.sin(k * 127.1 + 5 * 311.7) * 43758.5453 % 1 + 1) % 1 * 2 - 1 : Math.floor(q * 5) / 2 - 1; }, TOURS = [128, 64, 32, 16, 8, 4, 2, 1, 0.5];
/** Ce que vaut une source à l'image : pour voir un réglage bouger. */
export function valeurSource(S, q, de) {
  const s = son(q), t = S.joue ? S.t : etat().libre ?? 0; if (de[0] === 'l') { const k = +de[3]; if (k === 1 && s.p) return onde([1, 2, 3, 5, 0][s.p[24]], (t * 15 * Mo.hzLfo(s.p[25])) / Mo.M.tempo); const L = s.lfos?.[k - 1]; return L ? onde(L.f, t / TOURS[L.r] + L.ph / 100) : 0; }
  if (!S.joue) return 0; const cycle = (i, f) => { const C = Tel.cycle(i); if (!C) return [99, 0]; const p = mod(S.t, C.c); let m = 99, v = 0; for (const e of C.ev) if (f === undefined || e.fut === f) { const a = mod(p - e.p, C.c); if (a < m) { m = a; v = e.f; } } return [m, v]; }; if (de === 'kick') { const i = Mo.M.pistes.findIndex((x) => x?.type === 'DRUMS'); return i < 0 ? 0 : Math.exp((-cycle(i, 0)[0] * 15) / Mo.M.tempo / 0.1); } const [a, v] = cycle(Mo.M.pistes.indexOf(q)); return de === 'env' ? Math.exp((-a * 15) / Mo.M.tempo / 0.24) : v;
}

// --- Les réglages ----------------------------------------------------------------------------------------------------
const base = (q) => { const s = son(q); return Mo.DE[s.nom] ? Tel.preregle(Mo.DE[s.nom]) : s.p; };
const duSynthe = (S, g, B) => ({ id: g.id, repos: B?.[g.id], pas: !g.choix, vers: g.choix || [2, 6, 12, 13].includes(g.id) ? null : `p.${g.id}`, r: duSon(S, g) });
const R_ = (id, repos, r, o = {}) => ({ id, repos, r, ...o });
export const panoDe = (q) => R_('m.pan', 0, lie('PAN', { get x() { return Math.round(q.pan * 100); }, set x(v) { q.pan = v / 100; } }, 'x', { de: -100, a: 100, dit: (v) => (v ? (v < 0 ? `L${-v}` : `R${v}`) : 'C') }), { vers: 'm.pan' });
export const largeurDe = (q) => R_('m.large', 100, lie('WIDTH', q, 'large', { de: 0, a: 200 }), { vers: 'm.large' }), echoDe = (q) => R_('m.echo', 0, lie('ECHO', q, 'echo'), { vers: 'm.echo' }), reverbeDe = (q) => R_('m.reverbe', 0, lie('REVERB', q, 'reverbe'), { vers: 'm.reverbe' }), volumeDe = (q) => R_('m.vol', 80, lie('VOLUME', q, 'vol', { dit: db }), { vers: 'm.vol' });
/** Un fût : ses huit réglages, les mêmes que ceux d'un kit de l'app. */
export function reglagesFut(S) {
  const s = son(piste(S)), F = Mo.futs(s)[S.fut], N = Mo.futNeuf(S.fut, F.kit), l = (nom, k, o = {}) => R_(`fut.${k}`, N[k], lie(nom, F, k, { de: 0, a: 100, ...o })), c127 = { a: 127, dit: (v) => String(cent(v)) };
  return [l('TUNE', 'a', { a: 127, dit: (v) => signe(Math.round((v - 64) / 3)) }), l('TONE', 't', c127), l('DRIVE', 'drive'), l('NOISE', 'bruit'), l('SNAP', 'snap'), l('DECAY', 'd', c127), l('WIDTH', 'large'), l('REVERB', 'espace')];
}
/** Les huit réglages de tous les sons : les mêmes pour chacun, à la même place. Ce qu'on tourne d'abord. */
export function macros(S) {
  const q = piste(S), s = son(q), B = base(q); if (q.type === 'DRUMS') return reglagesFut(S); if (q.type === 'LOOP') return [volumeDe(q), panoDe(q), largeurDe(q), reverbeDe(q)]; if (s.vst) return reglages(S, 'SYNTH');
  const P = s.p, un = (id, nom, plus = {}) => ({ ...duSynthe(S, { ...Object.values(GROUPES).flat().find((x) => x.id === id), nom }, B), ...plus });
  const fin = { get x() { return Math.round((P[21] + P[23]) / 2); }, set x(v) { const d = Math.round(v) - Math.round((P[21] + P[23]) / 2); P[21] = borne(P[21] + d, 0, 127); P[23] = borne(P[23] + d, 0, 127); } }, vib = { get x() { return cent(P[26]); }, set x(v) { if (v > 0 && P[26] === 0 && P[25] < 60) { P[25] = 96; P[24] = 4; } P[26] = Math.round(v * 1.27); } };
  return [un(9, 'CUTOFF'), un(10, 'RESO'), un(14, 'DRIVE'), un(15, 'NOISE'), R_('vibrato', cent(B[26]), lie('VIBRATO', vib, 'x')), R_('fin', Math.round((B[21] + B[23]) / 2), lie('DECAY', fin, 'x', { a: 127, dit: (v) => { const m = enMs(v); return m >= 1000 ? `${(m / 1000).toFixed(1)}S` : String(Math.round(m)); } })), largeurDe(q), reverbeDe(q)];
}
const TABLES = ['VOWELS', 'GLASS', 'SHAPES', 'HARMONICS', 'RESONANCE', 'ORGAN', 'PULSE', 'BELL'], TORSIONS = ['OFF', 'BEND', 'FOLD', 'SYNC', 'MIRROR', 'WIDTH'], FORMES = ['SINE', 'TRI', 'SQUARE', 'SAW', 'DOWN', 'RANDOM', 'STAIRS'], DIVISIONS = ['8 BARS', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'];
/** Les réglages d'une étape du son : huit au plus. */
export function reglages(S, e = S.etape, page = pageDe(S, e)) {
  const q = piste(S); if (!q) return []; const s = son(q), z = rangFx(e), B = s.p ? base(q) : null;
  if (z >= 0) { const f = q.fx[z]; if (!f) return []; if (f.vst) return GENRES[f.genre].noms.map((nom, i) => ({ id: `fx.${z}.${i}`, repos: GENRES[f.genre].repos[i], pas: i < 4, vers: i < 4 && !FICHES[f.nom].molettes[i].choix ? `fx.${z}.${i}` : null, r: { nom, de: 0, a: 100, get v() { return f.w[i]; }, set v(x) { f.w[i] = Math.round(x); mener(f); } } })); return FICHES[f.nom].molettes.map((m, i) => ({ id: `fx.${z}.${i}`, repos: molette(m, [...FICHES[f.nom].repos.v], i).v, pas: true, vers: m.choix ? null : `fx.${z}.${i}`, r: molette(m, f.v, i) })); }
  if (e === 'KIT') { const F = Mo.futs(s)[S.fut], N = Mo.futNeuf(S.fut, F.kit); return [R_('kit.fut', 0, lie('DRUM', S, 'fut', { choix: FUTS })), R_('kit.de', s.kit, lie('FROM KIT', { get x() { return F.kit; }, set x(k) { Mo.futs(s)[S.fut] = Mo.futNeuf(S.fut, k); } }, 'x', { choix: KITS })), R_('kit.v', N.v, lie('LEVEL', F, 'v', { a: 127, dit: (v) => (v ? `${((v / 104 ? 40 * Math.log10(v / 104) : -60)).toFixed(0).replace('-0', '0')}` : 'OFF') })), R_('kit.pan', 0, lie('PAN', F, 'pan', { de: -100, a: 100, dit: (v) => (v ? (v < 0 ? `L${-v}` : `R${v}`) : 'C') }))]; }
  if (e === 'HIT') return reglagesFut(S); if (e === 'LOOP') return [volumeDe(q), panoDe(q), largeurDe(q), reverbeDe(q)];
  if (e === 'SYNTH') return D_INSTRUMENT.noms.map((nom, i) => ({ id: D_INSTRUMENT.ids[i], repos: B[D_INSTRUMENT.ids[i]], pas: true, vers: `p.${D_INSTRUMENT.ids[i]}`, r: duSon(S, { id: D_INSTRUMENT.ids[i], nom, de: 0, a: 127, dit: (v) => String(cent(v)) }) }));
  if (e === 'OSC' && page === 1) { const o = s.o3, D = Mo.enPlus().o3; return [R_('o3.niv', 0, lie('LEVEL', o, 'niv', { dit: (v) => (v ? String(v) : 'OFF') })), R_('o3.t', D.t, lie('TABLE', o, 't', { choix: TABLES })), R_('o3.pos', D.pos, lie('POSITION', o, 'pos'), { vers: 'm.pos' }), R_('o3.semi', 0, lie('SEMI', o, 'semi', { de: -24, a: 24, dit: signe })), R_('o3.warp', D.warp, lie('WARP', o, 'warp', { choix: TORSIONS })), R_('o3.am', D.am, lie('AMOUNT', o, 'am')), R_('o3.fin', 0, lie('DETUNE', o, 'fin', { de: -50, a: 50, dit: signe }))]; }
  if (e === 'OSC') return GROUPES[page ? 'MORE' : 'OSC'].map((g) => duSynthe(S, g.id === 5 ? { ...g, nom: 'PULSE' } : g, B));
  if (e === 'FILTER' && page === 1) { const M = FICHES.cafe.molettes, D = Mo.enPlus().f2.v; return [R_('f2.on', 0, lie('FILTER 2', s.f2, 'on', { choix: ['OFF', 'ON'] })), ...M.map((m, i) => R_(`f2.${i}`, molette(m, [...D], i).v, plat(molette(m, s.f2.v, i), () => { s.f2.on = 1; }), m.choix ? {} : { vers: `f2.${i}` }))]; }
  if (e === 'LFO') {
    const k = page + 1, de = `lfo${k}`, L = liensDe(q).filter((l) => l.de === de), un = L[0], buts = BUTS.map((b) => b[1]), autre = un && !BUTS.some((b) => b[0] === un.vers), noms = ['NOTHING', ...buts, ...(autre ? [nomBut(q, un.vers)] : [])];
    const tete = k === 1 && s.p ? [duSynthe(S, GROUPES.LFO[0], B), { ...duSynthe(S, { ...GROUPES.LFO[1], dit: (v) => { const h = Mo.hzLfo(v); return h < 10 ? h.toFixed(1) : String(Math.round(h)); }, nom: 'RATE HZ' }, B), vers: null }] : [R_(`${de}.f`, 0, lie('SHAPE', lfoDe(s, k), 'f', { choix: FORMES })), R_(`${de}.r`, 5, lie('RATE', lfoDe(s, k), 'r', { choix: DIVISIONS }))];
    return [...tete.map((x) => ({ ...x, pas: false, vers: null })), R_(`${de}.q`, 0, { nom: 'DEPTH', de: -100, a: 100, dit: (v) => (un ? String(v) : '-'), get v() { return un?.q ?? 0; }, set v(x) { if (un) poserLien(q, de, un.vers, x || 1); } }), R_(`${de}.vers`, undefined, { nom: 'MOVES', choix: noms, get v() { return un ? (autre ? noms.length - 1 : 1 + BUTS.findIndex((b) => b[0] === un.vers)) : 0; }, set v(x) { const dose = un?.q ?? 40; if (un) poserLien(q, de, un.vers, 0); if (x > 0 && x <= BUTS.length) poserLien(q, de, BUTS[x - 1][0], dose); } }), ...(k > 1 || !s.p ? [R_(`${de}.ph`, 0, lie('START', lfoDe(s, k), 'ph'))] : [])];
  }
  if (e === 'ENV') return GROUPES.ENV.slice(page * 4, page * 4 + 4).map((g, i) => duSynthe(S, { ...g, nom: GROUPES.ENV[i].nom }, B));
  return (GROUPES[e] ?? []).map((g) => duSynthe(S, g, B));
}
/** Le réglage qu'on trouve choisi en arrivant : celui qu'on tourne le plus. */
export const premier = (S, R, e = S.etape, page = pageDe(S, e)) => R.find((g) => g.id === { OSC: [4, 'o3.pos', 37], FILTER: [9, 'f2.1'], ENV: [21, 17], LFO: [`lfo${page + 1}.q`] }[e]?.[e === 'LFO' ? 0 : page])?.id ?? (R.find((g) => g.vers) ?? R[0])?.id ?? null;
const plat = (r, puis) => ({ nom: r.nom, choix: r.choix, de: r.de, a: r.a, dit: r.dit, continu: r.continu, get v() { return r.v; }, set v(x) { r.v = x; puis(); } });
const lfoDe = (s, k) => { s.lfos ??= [null, { f: 0, r: 5, ph: 0 }, { f: 1, r: 3, ph: 0 }, { f: 5, r: 7, ph: 0 }]; return (s.lfos[k - 1] ??= { f: 0, r: 5, ph: 0 }); };
/** Le nom d'un but, tel que son réglage s'appelle à l'écran. */
export function nomBut(q, vers) { const b = BUTS.find((x) => x[0] === vers); if (b) return b[1]; const [g, a, i] = vers.split('.'); if (g === 'f2') return `FILTER 2 ${FICHES.cafe.molettes[+a].nom}`; if (g === 'p') return Object.values(GROUPES).flat().find((x) => x.id === +a)?.nom ?? '?'; if (g === 'm') return a === 'pos' ? 'POSITION' : a.toUpperCase(); const f = q.fx[+a]; return f ? `${nomFx(f)} ${f.vst ? GENRES[f.genre].noms[+i] : FICHES[f.nom].molettes[+i].nom}` : '?'; }

/** Le dessin d'un son, là où l'on en est : [nom, état, dossier, mots]. */
export function dessinEtape(S, e, notes, { petit = false, page = pageDe(S, e) } = {}) {
  const q = piste(S), s = son(q), z = rangFx(e), t = S.joue ? secondes(S.t) : secondes(8.2), R = petit ? [] : reglages(S, e, page), rang = R.findIndex((x) => x.id === S.croix), P = 'pupitre';
  if (z >= 0) { const f = q.fx[z]; if (f.vst) { const G = GENRES[f.genre], bas = rang >= 4 ? 4 : 0; return ['prise', { nom: f.vst, noms: G.noms.slice(bas, bas + 4), v: f.w.slice(bas, bas + 4), actif: rang < 0 ? -1 : rang % 4, film: 0, fort: S.joue ? borne((S.niveaux[S.i] ?? 0) * 3) : 0.2, t: secondes(40) + t }, P]; } return [f.nom, { v: f.v, piste: q.nom, nom: q.nom, actif: rang, t }, P]; }
  if (e === 'KIT') { const F = Mo.futs(s), vers = (v) => (v ? Math.round(40 * Math.log10(v / 104)) : -60); return ['verres', { v: [S.fut, F[S.fut].kit, vers(F[S.fut].v), F[S.fut].pan], kits: KITS, futs: F.map((x) => [x.kit, vers(x.v)]), actif: rang, t }, P]; }
  if (e === 'HIT') return dessinFut(S, rang, t); if (e === 'LOOP' || !s.p) return ['joue-platine', { piste: q.nom, son: s.nom, notes: notes[q.nom], t }, P];
  const p = S.tient !== null ? s.p.map((v, k) => clip(S).pas[S.tient]?.verr?.[k] ?? v) : s.p;
  if (e === 'SYNTH') { const bas = rang >= 4 ? 4 : 0; return ['prise', { nom: s.vst, noms: D_INSTRUMENT.noms.slice(bas, bas + 4), v: D_INSTRUMENT.ids.slice(bas, bas + 4).map((k) => cent(p[k])), actif: rang < 0 ? -1 : rang % 4, film: 0, fort: S.joue ? borne((S.niveaux[S.i] ?? 0) * 3) : 0.2, t: secondes(40) + t }, P]; }
  if (e === 'OSC' && page === 1) { const o = s.o3; return ['kaleidoscope', { v: [o.t, o.pos, o.warp, o.am], actif: { 1: 0, 2: 1, 4: 2, 5: 3 }[rang] ?? -1, niveau: o.niv / 100, t }, P]; }
  if (e === 'FILTER' && page === 1) return ['cafe', { v: s.f2.v, piste: q.nom, actif: rang - 1, t }, P];
  if (e === 'LFO') { const k = page + 1, L = liensDe(q).filter((l) => l.de === `lfo${k}`), x = k === 1 && s.p ? { f: [1, 2, 4, 5, 0][s.p[24]], r: Math.round((1 - s.p[25] / 127) * 8) } : { ...lfoDe(s, k) }; if (!(k === 1 && s.p)) x.f = [0, 1, 2, 3, 4, 5, 6][x.f]; return ['bateau', { v: [x.f, x.r, Math.abs(L[0]?.q ?? 0), 0], lfo: k, vers: L[0] ? court(nomBut(q, L[0].vers), 60, 1) : 'NOTHING', actif: rang === 4 ? 0 : rang, dits: k === 1 && s.p ? [direId(GROUPES.LFO[0], s.p[24]), `${Mo.hzLfo(s.p[25]).toFixed(1)} HZ`] : undefined, t }, 'dessins-ds']; }
  const D = dessinDuSon(e === 'OSC' && page === 2 ? 'MORE' : e, p, petit ? null : e === 'ENV' && page === 1 && !(S.croix >= 16 && S.croix <= 19) ? 17 : S.croix); if (e === 'OSC' && D[1].noms) D[1].noms = D[1].noms.map((x) => (x === 'WIDTH' ? 'PULSE' : x)); if (e === 'ENV') D[1].noms = GROUPES.ENV.slice(0, 4).map((g) => g.nom); if (S.joue) D[1].t = t; return D;
}
export function dessinFut(S, rang, t) { const F = Mo.futs(son(piste(S)))[S.fut], bas = rang >= 4; return [bas ? 'ronds' : 'goutte', { v: bas ? [F.snap, cent(F.d), F.large, F.espace] : [Math.round((F.a - 64) / 3), cent(F.t), F.drive, F.bruit], fut: S.fut, actif: rang < 0 ? -1 : rang % 4, t }, 'pupitre', bas ? { 3: 'REVERB' } : null]; }
/** Le dessin des huit réglages de COMPO : l'iris pour les quatre premiers, le diapason pour les autres. */
export function dessinMacros(S, notes) {
  const q = piste(S), s = son(q), M = macros(S), rang = M.findIndex((x) => x.id === S.croix), t = S.joue ? secondes(S.t) : secondes(8.2); if (q.type === 'DRUMS') return dessinFut(S, rang, t); if (q.type === 'LOOP') return dessinEtape(S, 'LOOP', notes); if (s.vst) return dessinEtape(S, 'SYNTH', notes);
  if (rang >= 4) return ['diapason', { v: [M[4].r.v, cent(M[5].r.v), Math.round(q.large / 2), q.reverbe], actif: rang - 4, nom: '', piste: q.nom, t }, 'pupitre', { 3: 'REVERB' }]; const D = dessinDuSon('FILTER', s.p, S.croix); if (S.joue) D[1].t = t; return D;
}

// --- Les pièces ------------------------------------------------------------------------------------------------------
/** Un réglage : tirer, tourner la roulette, double clic pour la valeur de départ. S'il bouge tout seul, un point le montre. */
export function reglage(X, x, y, l, h, g, o = {}) {
  const { S, E } = X, i = X.C.length, q = piste(S); regl(X, x, y, l, h, g.r, { id: g.id, teinte: COUL[S.i], ...o }); const c = X.C.at(-1); if (X.C.length === i || !c?.reglage) return; const fini = o.apres ?? (() => sync(S));
  Object.assign(c, { boite: true, double: g.repos === undefined ? null : () => { garder(); g.r.v = g.repos; S.croix = g.id; fini(); } }); const y0 = y + (h - 39) / 2, de = g.r.de ?? 0, au = g.r.choix ? g.r.choix.length - 1 : g.r.a, a = x + 9, b = x + l - 9;
  if (S.lier) { if (!g.vers) { c.faire = () => {}; c.glisser = null; return; } trait(E, [[a, y0 + 36], [b, y0 + 36]], BLANC, { teinte: AMBRE, tirets: [3, 2.4], gras: 1 }); c.glisser = null; c.double = null; c.nom = `lier ${g.id}`; c.faire = () => { garder(); poserLien(q, S.lier.de, g.vers, 40); S.croix = g.id; S.etape = S.lier.retour; S.lier = null; sync(S); }; return; }
  if (g.vers && q && o.vif !== false) { const L = liensDe(q).filter((z) => z.vers === g.vers); if (L.length) { let v = (g.r.v - de) / (au - de); for (const z of L) v += valeurSource(S, q, z.de) * (z.q / 100) * (/^l/.test(z.de) ? 0.5 : 1); grain(E, a + (b - a) * borne(v), y0 + 36, BLANC, 1.7, COUL[S.i]); } }
}
/** Des réglages, par rangs de quatre. */
export const rangees = (X, x, y, L, r, o) => L.forEach((g, i) => reglage(X, x + (i % 4) * 62, y + Math.floor(i / 4) * r, 62, r, g, o));
export const tourDe = (x, y, l, h, r = 4) => { const a = x, b = y, c = x + l, d = y + h; return [...arc(c - r, b + r, r, r, 0, 0.25), ...arc(c - r, d - r, r, r, 0.25, 0.5), ...arc(a + r, d - r, r, r, 0.5, 0.75), ...arc(a + r, b + r, r, r, 0.75, 1), [c - r, b]]; };
export const bouton = (X, x, y, l, h, s, f, { la = false, z = 1.5, n = CLAIR, teinte = null, a = 'c', nom = s, cadre = false, attend = false, ...o } = {}) => { const E = X.E, w = largeurMot(s, z), cx = a === 'c' ? x + l / 2 : a === 'd' ? x + l - w / 2 : x + w / 2; if (cadre) { trait(E, tourDe(cx - w / 2 - 7, y + h / 2 - 9, w + 14, 18), la ? BLANC : MOT, { gras: 0.8 }); lib(E, cx, y + h / 2 - 2.5 * z, s, { z, a: 'c', n: la ? BLANC : n }); } else choix(E, cx, y + h / 2 - 2.5 * z, s, la, { z, n, teinte, attend }); X.cible(x, y, l, h, { nom, faire: f, boite: !cadre, ...o }); };
/** Des mots sur une ligne, l'un après l'autre : [mot, faire, options]. Rend où finit le dernier. */
export function mots(X, x, y, h, L, { z = 1.5, ecart = 16, n = CLAIR, teinte = null } = {}) { let u = x; for (const [m, f, o = {}] of L) { const w = largeurMot(m, o.z ?? z); bouton(X, u - ecart / 2, y, w + ecart, h, m, f, { z, n, teinte, ...o }); u += w + ecart; } return u - ecart; }
export const voile = (X, a, f) => { const c = X.E.c; c.save(); c.globalAlpha = a; f(); c.restore(); };
export const chevronBas = (E, x, y, n = CLAIR) => trait(E, [[x, y - 2], [x + 4, y + 2.5], [x + 8, y - 2]], n);
/** Un trait qu'on tire : une dose, dans une ligne. `milieu` : elle part du milieu. */
export function ligneDose(X, x, y, l, h, r, { teinte = null, la = false, milieu = false, nom, apres, repos }) { const E = X.E, m = y + h / 2, u = (r.v - r.de) / (r.a - r.de), o = milieu ? x + l / 2 : x, v = x + l * u; trait(E, [[x, m], [x + l, m]], 3, { gras: 0.6 }); if (Math.abs(v - o) > 0.8) trait(E, [[o, m], [v, m]], la ? BLANC : 9, { gras: 1, teinte }); if (milieu) trait(E, [[o, m - 2], [o, m + 2]], 4, { gras: 0.6 }); grain(E, v, m, la ? BLANC : CLAIR, 1.6); X.cible(x - 4, y, l + 8, h, { nom, boite: true, curseur: 'ew-resize', tenirA: (a, b, debut) => { garder(debut ? null : nom); r.v = Math.round(r.de + borne((a - x) / l) * (r.a - r.de)); apres(); }, double: repos === undefined ? null : () => { garder(); r.v = repos; apres(); } }); }
/** Un anneau : où en est un morceau sur un appareil. */
export function anneau(E, x, y, etat_, r = 6) { if (etat_ === 'la') { rond(E, x, y, r, BLANC); grain(E, x, y, BLANC, r * 0.42); } else if (etat_ === 'neuf') { trait(E, arc(x, y, r), BLANC, { teinte: AMBRE, tirets: [3, 2.6] }); grain(E, x, y, BLANC, r * 0.42, AMBRE); } else if (etat_ === 'vieux') rond(E, x, y, r, MOT); else grain(E, x, y, FAIBLE, 0.9); }
/** Un nom qu'on écrit : le clavier y va, Entrée le pose, Échap le laisse. */
export const nommer = (S, quoi, avant, poser) => { S.saisie = { quoi, texte: avant, neuf: true, poser }; };
export function champ(E, S, x, y, z = 2) { const w = largeurMot(S.saisie.texte || ' ', z); if (S.saisie.neuf) forme(E, x - 3, y - 3, w + 6, 5 * z + 6, MOT, { r: 3 }); if (S.saisie.texte) mot(E, x, y, S.saisie.texte, { n: BLANC, z }); if (S.horloge % 4 < 2.4 || !S.joue) trait(E, [[x + w + 3, y - 2], [x + w + 3, y + 5 * z + 2]], BLANC, { gras: 1.1 }); }
/** Un grand dessin qui se règle : on y prend le réglage sous la souris (quatre colonnes), et on le tire. */
export function regler(X, C, x, y, z, R, S) { const larg = 128 * z; X.cible(x, y, larg, 64 * z, { nom: 'dessin', curseur: 'ns-resize', prendre: (u) => { const k = R.findIndex((g) => g.id === S.croix), bas = k >= 4 ? 4 : 0, g = R[bas + borne(Math.floor(((u - x) / larg) * 4), 0, 3)] ?? R[Math.max(0, k)]; if (g) S.croix = g.id; }, glisser: (d, v0) => { C.find((o) => o.nom === `réglage ${S.croix}`)?.glisser?.(d * 0.6, v0); }, valeur: () => C.find((o) => o.nom === `réglage ${S.croix}`)?.valeur?.() ?? 0, faire: () => {} }); }
/** Les effets d'un bras, un par ligne : allumé ou non, son nom, sa dose ; et de quoi en ajouter un. */
export function effetsEnLigne(X, y, h, B) {
  const { E, S } = X, q = piste(S), teinte = COUL[S.i], r = Math.min(24, h / Math.max(3, q.fx.length + 1)); q.fx.forEach((f, i) => { const m = y + i * r + r / 2, off = f.off, M = FICHES[f.nom].molettes, k = M[3] && !M[3].choix ? 3 : 1, dose = f.vst ? { nom: '', de: 0, a: 100, get v() { return f.w[3]; }, set v(x) { f.w[3] = x; mener(f); } } : molette(M[k], f.v, k); rond(E, 14, m, 4, off ? MOT : BLANC); if (!off) grain(E, 14, m, BLANC, 1.7, teinte); X.cible(4, m - r / 2, 22, r, { nom: `allumer l’effet ${i + 1}`, boite: true, faire: () => { garder(); f.off = !f.off; sync(S); } });
    lib(E, 30, m - 4, court(nomFx(f), 108), { n: off ? FAIBLE : CLAIR }); X.cible(26, m - r / 2, 118, r, { nom: `finir l’effet ${i + 1}`, boite: true, faire: () => { B.lieu(S, 'sound'); S.etape = `fx${i}`; S.croix = null; } }); ligneDose(X, 156, m - r / 2, 92, r, dose, { teinte: off ? null : teinte, nom: `dose de l’effet ${i + 1}`, apres: () => sync(S) }); });
  if (q.fx.length < 8) { const m = y + q.fx.length * r + r / 2; plus(E, 14, m, CLAIR, 4); lib(E, 30, m - 4, 'ADD AN EFFECT', { n: MOT }); X.cible(4, m - r / 2, 248, r, { nom: 'un effet de plus', boite: true, faire: () => { B.lieu(S, 'sound'); S.tiroir = 'effets'; } }); }
}
/** Le nom du son, et ses voisins de part et d'autre ; le nom ouvre la banque. */
export function nomDuSon(X, y, h, B) {
  const { E, S } = X, q = piste(S), s = son(q), nom = s.vst ?? s.nom; if (q.type !== 'LOOP' && !s.vst) { chevron(E, 14, y + h / 2, -1); chevron(E, 242, y + h / 2, 1); X.cible(4, y, 34, h, { nom: 'son d’avant', boite: true, faire: () => B.voisin(S, -1) }); X.cible(218, y, 34, h, { nom: 'son d’après', boite: true, faire: () => B.voisin(S, 1) }); }
  const w = mot(E, 124, y + h / 2 - 5, nom, { n: BLANC, a: 'c' }); if (q.type !== 'LOOP') { chevronBas(E, 124 + w / 2 + 7, y + h / 2); X.cible(40, y, 176, h, { nom: 'la banque de sons', boite: true, faire: () => B.banque(S) }); }
}
