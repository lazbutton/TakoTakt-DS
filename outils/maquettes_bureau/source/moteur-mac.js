
// ===== TakoTakt sur Mac ==================================================================================================
// Huit bras, chacun un synthé de la DS, un kit ou une boucle. Autour de lui : un troisième oscillateur à tables, un second filtre, quatre
// LFO et des liaisons (qui fait bouger quoi), huit effets. Puis le mixage : pano, largeur, envois, deux retours, et ce qui sort en dernier.
// Un kit a un exemplaire du synthé par fût : chacun se sale, se claque, s'élargit et s'éloigne sans toucher aux autres.

const COURT = 0.004 * FREQ, PEU = 4, enMs = (v) => 10 ** ((4 * v) / 127), tri = (u) => (u < 0.25 ? u * 4 : u < 0.75 ? 2 - u * 4 : u * 4 - 4), semis = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** L'onde d'un LFO : SINE, TRI, SQUARE, SAW, DOWN, RANDOM, STAIRS ; `p`, sa phase, en tours depuis le début. */
export function ondeLfo(f, p) { const k = Math.floor(p), q = p - k; return f === 0 ? Math.sin(q * DEUX_PI) : f === 1 ? tri(q) : f === 2 ? (q < 0.5 ? 1 : -1) : f === 3 ? q * 2 - 1 : f === 4 ? 1 - q * 2 : f === 5 ? semis(k, 5) * 2 - 1 : Math.floor(q * 5) / 2 - 1; }
/** Un tour de LFO, en doubles croches : 8 BARS à 1/32. */
export const TOURS = [128, 64, 32, 16, 8, 4, 2, 1, 0.5];
/** Les huit tables du troisième oscillateur, cinq formes chacune : de ce qu'on entend à gauche à ce qu'on entend à droite. */
const TABLES = [
  (h, p) => [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]][Math.round(p * 4)].reduce((s, f, i) => s + Math.exp(-(((h * 130 - f) / (90 + 40 * i)) ** 2)) * [1, 0.6, 0.35][i], h === 1 ? 0.35 : 0.02),
  (h, p) => (h === 1 ? 0.8 : [3, 7, 11, 15, 19].includes(h) ? (0.2 + 0.8 * p) / Math.sqrt(h) : 0), (h, p) => (h % 2 ? 1 : p) / h ** (2 - p), (h, p) => (h <= 1 + p * 22 ? 1 / Math.sqrt(h) : 0) * 0.7,
  (h, p) => 0.7 / h + 1.1 * Math.exp(-(((h - 2 - p * 20) / 1.6) ** 2)), (h, p) => ([1, 2, 4, 8, 16][Math.floor(Math.log2(h))] === h ? 1 / (1 + Math.abs(Math.log2(h) - p * 4)) : 0), (h, p) => Math.abs(Math.sin(Math.PI * h * (0.5 - 0.46 * p))) / h, (h, p) => (semis(h, 3) < 0.4 + 0.3 * p ? 1 / h ** (1.2 - 0.6 * p) : 0.05),
];
let ONDES3 = null;
const table3 = (t) => { ONDES3 ??= []; return (ONDES3[t] ??= Array.from({ length: 5 }, (_, k) => { const T = new Float32Array(257); let m = 0; for (let h = 1; h <= 24; h++) { const a = TABLES[t](h, k / 4); if (a > 0.001) for (let i = 0; i < 256; i++) T[i] += a * Math.sin((h * i * DEUX_PI) / 256 + (t === 0 ? h * 0.7 : 0)); } for (const x of T) m = Math.max(m, Math.abs(x)); for (let i = 0; i < 256; i++) T[i] /= m || 1; T[256] = T[0]; return T; })); };
const tordre = (w, a, u) => (w === 0 || !a ? u : w === 1 ? u ** (1 + a * 3) : w === 3 ? (u * (1 + a * 5)) % 1 : w === 4 ? (u < 0.5 ? u : mel(u, 1 - u, a)) : w === 5 ? Math.min(1, u * (1 + a * 4)) : u);

/** Un fût : son exemplaire du synthé, puis ce qu'on lui fait. */
class Fut {
  constructor(module, f) { this.s = synthe(module); this.v = f; this.i = 1e9; this.force = 0; this.b = 0; this.L = new Ligne(0.03); this.F = new Filtre(); this.F.regler(3800, 0.7); this.o = {}; this.g = new Float64Array(BLOC); this.d = new Float64Array(BLOC); }
  frapper(force) { this.force = force; this.i = 0; if (!this.son) this.s.X.frapper(this.v, Math.round(borne(force) * 127), 0); }
  /** Rend faux s'il n'y a plus rien à entendre. */
  bloc() {
    const { g, d, o } = this; if (this.i > FREQ * (this.son ? 5 : 3)) return false; const sale = (o.drive ?? 0) / 100, bruit = (o.bruit ?? 0) / 100, claque = (o.snap ?? 0) / 100, large = (o.large ?? 0) / 100, tau = FREQ * (0.012 + 0.2 * (o.d ?? 60) / 127), q = 1 + sale * 9, x = this.son ? null : this.s.bloc(), S = this.son, vit = S ? 2 ** (((o.a ?? 64) - 64) / 36) : 1, fin = S ? S.n * Math.max(0.05, (o.d ?? 127) / 127) : 0;
    for (let k = 0; k < BLOC; k++, this.i++) {
      let a = 0, b = 0; if (S) { const p = this.i * vit; if (p < fin) { const j = Math.floor(p), r = p - j, e = Math.min(1, (fin - p) / 400) * this.force * 0.85; a = (S.g[j] + ((S.g[j + 1] ?? 0) - S.g[j]) * r) * e; b = (S.d[j] + ((S.d[j + 1] ?? 0) - S.d[j]) * r) * e; } } else { a = x[k * 2] / 32768; b = x[k * 2 + 1] / 32768; }
      const t = this.i; if (claque) { const e = 1 + claque * 2.4 * Math.exp(-t / 130); a *= e; b *= e; } if (bruit) { this.b = Math.random() * 2 - 1; this.F.passer(this.b, 0); const n = this.F.h * bruit * this.force * 0.34 * Math.exp(-t / tau); a += n; b += n; } if (sale) { a = Math.tanh(a * q * 1.6) / (1 + sale * 1.9); b = Math.tanh(b * q * 1.6) / (1 + sale * 1.9); }
      if (large) { this.L.ecrire(a, b); const m = (a + b) / 2, z = this.L.lire(0, 260) * large * 0.7; a = m + (a - m) + z; b = m + (b - m) - z; } g[k] = a; d[k] = b;
    } return true;
  }
}

class Bras {
  constructor(module) { this.module = module; this.type = null; this.s = []; this.g = new Float64Array(BLOC); this.d = new Float64Array(BLOC); this.eg = new Float64Array(BLOC); this.ed = new Float64Array(BLOC); this.gain = 0; this.volume = 1; this.pan = 0; this.niveau = 0; this.clips = [null, null, null, null]; this.clip = -1; this.tenues = []; this.suites = []; this.effets = []; this.sortants = []; this.patch = []; this.verr = {}; this.vise = false; this.entend = 1; this.fixes = []; this.derange = false; this.large = 1; this.echo = 0; this.reverbe = 0; this.bas = 0; this.duck = 0; this.lfos = []; this.liens = []; this.bouge = {}; this.voix3 = []; this.note = { i: 1e9, f: 0, h: 0, n: 60 }; this.mods = { vol: 1, pan: 0, echo: 0, reverbe: 0, hauteur: 0, large: 0, pos: 0 }; this.dessus = [0, 0]; this.o3 = null; this.voix = []; }
  regler(e, m) {
    if (e.type !== undefined && e.type !== this.type) {
      this.taire(); const kit = e.type === 'DRUMS', avant = this.type; this.type = e.type; this.kit = kit; this.suites = []; this.voix = []; this.voix3 = []; if (e.type === null) this.clips = [null, null, null, null]; this.futs = null;
      if (e.type === null || e.type === 'LOOP') this.s = []; else if (kit) { this.s = []; this.futs = PLACES.map(([, f]) => new Fut(this.module, f)); } else if (!this.s.length || avant === 'DRUMS') { this.s = [synthe(this.module)]; this.patch = []; }
    }
    for (const k of ['volume', 'entend', 'pan', 'vise', 'clips', 'large', 'echo', 'reverbe', 'duck', 'relance', 'o3']) if (e[k] !== undefined) this[k] = e[k]; if (e.bas !== undefined && e.bas !== this.bas) { this.bas = e.bas; if (e.bas) { this.B ??= new Filtre(); this.B.regler(e.bas, 0.7); } }
    if (e.clip !== undefined) { if (this.clip !== e.clip) this.taire(); this.clip = e.clip; }
    if (e.patch && this.s.length && !this.kit) e.patch.forEach((x, id) => { if (this.patch[id] !== x) { this.patch[id] = x; if (this.bouge[id] === undefined) this.s[0].X.regler(0, id, this.verr[id] ?? x); } });
    if (e.f2 !== undefined) { this.f2v = e.f2; if (e.f2) { this.F2 ??= new Insert('cafe'); this.F2.part = false; this.F2.regler(e.f2); } else if (this.F2) this.F2.part = true; }
    e.effets?.forEach((q, i) => { const la = this.effets[i]; if (la && q && la.nom === q.nom) la.regler(q.v); else { if (la) { la.part = true; this.sortants.push(la); } this.effets[i] = null; if (q) { const n = new Insert(q.nom); n.regler(q.v); this.effets[i] = n; } } this.fixes[i] = q ? [...q.v] : null; });
    if (e.futs && this.kit) e.futs.forEach((z, i) => { const F = this.futs[i], cle = [z.mo, z.a, z.d, z.t, z.v].join(); F.o = z; if (F.cle !== cle) { F.cle = cle; F.s.X.fut(F.v, z.mo, z.a, z.d, z.t, 104); } F.son = z.son ? m.sons.get(z.son) ?? null : null; });
    if (e.lfos) this.lfos = e.lfos; if (e.liens) { this.liens = e.liens; const vifs = new Set(e.liens.filter((l) => l.p !== undefined).map((l) => l.p)); for (const id of Object.keys(this.bouge)) if (!vifs.has(+id)) { delete this.bouge[id]; if (this.s.length) this.s[0].X.regler(0, +id, this.verr[id] ?? this.patch[id] ?? 0); } this.effets.forEach((I, z) => { if (I && this.fixes[z]) I.regler(this.fixes[z]); }); if (this.F2 && this.f2v) this.F2.regler(this.f2v); this.mods = { vol: 1, pan: 0, echo: 0, reverbe: 0, hauteur: 0, large: 0, pos: 0 }; }
  }
  jouer(n, f) { this.note = { i: 0, f: borne(f), h: Math.random() * 2 - 1, n }; if (this.s.length && !this.kit) this.s[0].X.jouer(0, n, Math.round(borne(f) * 118)); if (this.o3) { if (this.voix3.length > 9) this.voix3.shift(); this.voix3.push({ n, f: borne(f), ph: Math.random(), i: 0, e: 0, la: true }); } }
  lacher(n) { if (this.s.length && !this.kit) this.s[0].X.lacher(0, n); for (const v of this.voix3) if (v.n === n) v.la = false; }
  taire() { for (const q of this.tenues) this.lacher(q.n); this.tenues = []; this.suites = []; for (const v of this.voix) v.fin = Math.min(v.fin, v.i + COURT); for (const v of this.voix3) v.la = false; }
  frapper(f, force, m) { if (!this.kit) return; this.futs[f].frapper(force); this.note = { i: 0, f: force, h: Math.random() * 2 - 1, n: 60 }; if (m.pistes.find((p) => p.kit) === this) m.ages[f] = 0; }
  tranche(e, m) { const B = this.boucle; if (!B) return; for (const v of this.voix) v.fin = Math.min(v.fin, v.i + COURT); const pas = B.n / B.pas, v = (B.tempo ? m.e.tempo / B.tempo : 1) * 2 ** ((e.ton ?? 0) / 12), long = ((e.l * 15) / m.e.tempo) * FREQ; this.note = { i: 0, f: e.f, h: Math.random() * 2 - 1, n: 60 }; this.voix.push({ de: e.s * (B.pas / 16) * pas, i: 0, fin: long, v, f: e.f, sens: e.sens }); }
  verrouiller(v) {
    if (!this.s.length || this.kit) return; const X = this.s[0].X; for (const id of Object.keys(this.verr)) if (!v || !(id in v)) { delete this.verr[id]; if (this.bouge[id] === undefined) X.regler(0, +id, this.patch[id] ?? 0); }
    if (v) for (const [id, x] of Object.entries(v)) { this.verr[id] = x; if (this.bouge[id] === undefined) X.regler(0, +id, x); }
  }
  tomber(e, p, m) { if (e.c < 100 && m.hasard() * 100 >= e.c) return; this.coup(e, p, m); const r = e.r ?? 1; for (let k = 1; k < r; k++) this.suites.push({ p: p + (k * (e.w ?? 1)) / r, e: { ...e, f: e.f * (1 - 0.14 * k) } }); }
  coup(e, p, m) {
    if (this.kit) { if (m.casse && e.fut === 0) return; if ((m.fill || this.enFill) && e.fut !== 0) return; this.frapper(e.fut, e.f, m); return; } if (this.type === 'LOOP') { this.tranche(e, m); return; } if (m.casse && this.type === 'BASS') return; if (!e.n) return;
    this.verrouiller(e.v); if (e.vx || this.derange) { this.derange = !!e.vx; this.vx = e.vx; this.effets.forEach((I, z) => { const b = this.fixes[z]; if (!I || !b) return; const w = [...b]; for (const [k, x] of Object.entries(e.vx?.[z] ?? {})) w[k] = x; I.regler(w); }); } for (const n of e.n) { this.jouer(n, e.f); this.tenues.push({ n, fin: p + e.l }); }
  }
  /** Ce que vaut une source, maintenant : un LFO va de −1 à 1 ; l'enveloppe, le kick et la force, de 0 à 1. */
  source(de, m) {
    if (de[0] === 'l') { const L = this.lfos[+de[3] - 1]; if (!L) return 0; const t = m.joue ? m.pos : m.libre; return ondeLfo(L.f, (L.hz ? (t * 15 * L.hz) / m.e.tempo : t / TOURS[L.r]) + L.ph / 100); }
    return de === 'env' ? Math.exp(-this.note.i / (0.24 * FREQ)) : de === 'kick' ? Math.exp(-m.ages[0] / (0.1 * FREQ)) : de === 'vel' ? this.note.f : this.note.h;
  }
  moduler(m) {
    if (!this.liens.length) return; const M = this.mods, P = {}, X = {}; M.vol = 1; M.pan = M.echo = M.reverbe = M.hauteur = M.large = M.pos = 0;
    for (const l of this.liens) { const lfo = l.de[0] === 'l' || l.de === 'hasard', x = this.source(l.de, m) * (l.q / 100) * (lfo ? 0.5 : 1); if (l.p !== undefined) P[l.p] = (P[l.p] ?? 0) + x * 127; else if (l.z !== undefined) ((X[l.z] ??= {})[l.i] ??= { x: 0, l }).x += x; else if (l.m === 'vol') M.vol *= Math.max(0, 1 + (lfo ? x * 2 : x)); else M[l.m] = (M[l.m] ?? 0) + x; }
    if (this.s.length) for (const [id, x] of Object.entries(P)) { const v = Math.round(borne((this.verr[id] ?? this.patch[id] ?? 0) + x, 0, 127)); if (this.bouge[id] !== v) { this.bouge[id] = v; this.s[0].X.regler(0, +id, v); } }
    for (const [z, R] of Object.entries(X)) { const I = z === 'f2' ? this.F2 : this.effets[z], b = z === 'f2' ? this.f2v : this.fixes[z]; if (!I || !b) continue; const w = [...b]; for (const [i, { x, l }] of Object.entries(R)) { const y = this.vx?.[z]?.[i] ?? b[i], log = l.log, u = borne((log ? Math.log(Math.max(1e-6, y) / l.min) / Math.log(l.max / l.min) : (y - l.min) / (l.max - l.min)) + x); w[i] = log ? l.min * (l.max / l.min) ** u : l.min + (l.max - l.min) * u; } I.regler(w); }
  }
  oscillateur3(g, d, a, da) {
    const o = this.o3, T = table3(o.t), pos = borne(o.pos / 100 + this.mods.pos) * 3.999, k0 = Math.floor(pos), r = pos - k0, A = T[k0], B = T[k0 + 1], p = this.patch, att = 1 / Math.max(24, (enMs(p[20] ?? 0) * FREQ) / 1000), dec = versCoef(enMs(p[21] ?? 60) / 1000 / 3), sou = (p[22] ?? 100) / 127, rel = versCoef(enMs(p[23] ?? 40) / 1000 / 3), n = (o.niv / 100) * 0.2, w = o.warp, am = o.am / 100; this.F3 ??= new Filtre(); const cut = this.bouge[9] ?? this.verr[9] ?? p[9] ?? 127; this.F3.regler(Math.min(15000, 20 * 2 ** (cut * 0.0785)), 0.6 + ((p[10] ?? 0) / 127) ** 2 * 6);
    for (const v of this.voix3) { const pas = (440 * 2 ** ((v.n - 69 + o.semi + o.fin / 100) / 12)) / FREQ; for (let k = 0; k < BLOC; k++) { if (v.la) { if (!v.haut) { v.e += att; if (v.e >= 1) { v.e = 1; v.haut = true; } } else v.e += (sou - v.e) * dec; } else v.e -= v.e * rel; v.ph += pas; v.ph -= Math.floor(v.ph); const u = tordre(w, am, v.ph) * 256, j = Math.min(255, Math.floor(u)), f = u - j; let y = (A[j] + (A[j + 1] - A[j]) * f) * (1 - r) + (B[j] + (B[j + 1] - B[j]) * f) * r; if (w === 2 && am) { y *= 1 + am * 3; if (y > 1) y = 2 - y; if (y < -1) y = -2 - y; } this.h3[k] += y * v.e * v.f * n; } }
    for (let k = 0; k < BLOC; k++) { const y = this.F3.passer(this.h3[k], 0) * (a + da * k); this.h3[k] = 0; g[k] += y; d[k] += y; } this.voix3 = this.voix3.filter((v) => v.la || v.e > 0.0005);
  }
  bloc(m) {
    const { g, d, eg, ed } = this; g.fill(0); d.fill(0); this.note.i += BLOC; if (m.tour % PEU === 0) this.moduler(m); const M = this.mods, but = this.volume * this.entend * M.vol * (1 - (this.duck / 100) * Math.exp(-m.ages[0] / (0.085 * FREQ))), a = this.gain; this.gain += (but - a) * 0.12; const da = (this.gain - a) / BLOC; let haut = 0; eg.fill(0); ed.fill(0);
    for (const s of this.s) { const x = s.bloc(); for (let k = 0; k < BLOC; k++) { const v = (a + da * k) / 32768; g[k] += x[k * 2] * v; d[k] += x[k * 2 + 1] * v; } }
    if (this.kit) for (const F of this.futs) if (F.bloc()) { const o = F.o, n = ((o.v ?? 104) / 104) ** 2, p = (o.pan ?? 0) / 100, G = n * Math.min(1, 1 - p), D = n * Math.min(1, 1 + p), e = (o.espace ?? 0) / 100; for (let k = 0; k < BLOC; k++) { const v = a + da * k, x = F.g[k] * G * v, y = F.d[k] * D * v; g[k] += x; d[k] += y; if (e) { eg[k] += x * e; ed[k] += y * e; } } }
    if (this.type === 'LOOP' && this.boucle) {
      const B = this.boucle; for (const v of this.voix) for (let k = 0; k < BLOC && v.i < v.fin; k++, v.i++) { const q = v.sens ? v.de + (v.fin - v.i) * v.v : v.de + v.i * v.v, i = Math.floor(q), r = q - i, A = ((i % B.n) + B.n) % B.n, Z = (A + 1) % B.n, o = v.f * Math.min(1, v.i / COURT, (v.fin - v.i) / COURT) * (a + da * k); g[k] += (B.g[A] + (B.g[Z] - B.g[A]) * r) * o; d[k] += (B.d[A] + (B.d[Z] - B.d[A]) * r) * o; } this.voix = this.voix.filter((v) => v.i < v.fin);
    }
    if (this.o3 && this.voix3.length) { this.h3 ??= new Float64Array(BLOC); this.oscillateur3(g, d, a, da); }
    if (M.hauteur || this.PL) { this.PL ??= new Ligne(0.05); this.ph_ = (this.ph_ ?? 0) + (M.hauteur * 90 - (this.ph_ ?? 0)) * 0.02; for (let k = 0; k < BLOC; k++) { this.PL.ecrire(g[k], d[k]); const l = 200 + this.ph_; g[k] = this.PL.lire(0, l); d[k] = this.PL.lire(1, l); } }
    if (this.F2) if (!this.F2.bloc(g, d, m)) this.F2 = null;
    const O = m.ecoute === this ? m.oreille : null; if (O) for (let k = 0; k < BLOC; k++) O[1][k] = (g[k] + d[k]) / 2; for (const e of this.effets) e?.bloc(g, d, m); if (this.sortants.length) this.sortants = this.sortants.filter((e) => e.bloc(g, d, m)); if (O) for (let k = 0; k < BLOC; k++) O[0][k] = (g[k] + d[k]) / 2;
    if (this.bas) for (let k = 0; k < BLOC; k++) { this.B.passer(g[k], 0); g[k] = this.B.h; this.B.passer(d[k], 1); d[k] = this.B.h; }
    const L = borne(this.large / 100 + M.large, 0, 2); if (L !== 1) { this.LL ??= new Ligne(0.03); for (let k = 0; k < BLOC; k++) { const x = (g[k] + d[k]) / 2; let s = (g[k] - d[k]) / 2; this.LL.ecrire(x, x); s = L < 1 ? s * L : s * L + this.LL.lire(0, 330) * (L - 1) * 0.55; g[k] = x + s; d[k] = x - s; } }
    const pan = borne(this.pan + M.pan, -1, 1), G = Math.min(1, 1 - pan), D = Math.min(1, 1 + pan), E = borne(this.echo / 100 + M.echo), R = borne(this.reverbe / 100 + M.reverbe); for (let k = 0; k < BLOC; k++) { g[k] *= G; d[k] *= D; const h = Math.max(Math.abs(g[k]), Math.abs(d[k])); if (h > haut) haut = h; }
    if (E) for (let k = 0; k < BLOC; k++) { m.eg[k] += g[k] * E; m.ed[k] += d[k] * E; } if (R || this.kit) for (let k = 0; k < BLOC; k++) { m.rg[k] += g[k] * R + eg[k]; m.rd[k] += d[k] * R + ed[k]; } this.niveau = Math.max(haut, this.niveau * 0.992);
  }
}
/** Les effets qu'on tient en LIVE, posés sur ce qui est visé : ce qu'en font les deux axes du doigt (de 0 à 1). */
const GESTES = {
  FILTER: ['cafe', (x, y) => (x < 0.5 ? [0, 120 * 110 ** (x * 2), 12 + 70 * y, 12] : [1, 30 * 160 ** (x * 2 - 1), 12 + 70 * y, 8])], ECHO: ['ricochets', (x, y, t) => [(15000 / t) * [1, 2, 3, 4, 6, 8][Math.min(5, Math.floor(x * 6))], 30 + 66 * y, 0, 85]],
  CRUSH: ['colline', (x, y) => [Math.round(12 - 9 * y), 30000 * 0.045 ** x, 0, 100]], SPACE: ['cathedrale', (x, y) => [4, 100, 1 + 14 * x, 25 + 75 * y]],
};
/** La force que l'oreille entend, en LUFS : deux filtres (BS.1770), puis la moyenne de trois secondes. */
class Force {
  constructor() { const f = (fc, q, db, haut) => { const K = Math.tan((Math.PI * fc) / FREQ), V = 10 ** (db / 20), B = V ** 0.4996667741545416, n = 1 + K / q + K * K; return haut ? { b: [1, -2, 1], a: [(2 * (K * K - 1)) / n, (1 - K / q + K * K) / n] } : { b: [(V + (B * K) / q + K * K) / n, (2 * (K * K - V)) / n, (V - (B * K) / q + K * K) / n], a: [(2 * (K * K - 1)) / n, (1 - K / q + K * K) / n] }; }; this.F = [f(1681.974450955533, 0.7071752369554196, 3.999843853973347, false), f(38.13547087602444, 0.5003270373238773, 0, true)]; this.z = Array.from({ length: 4 }, () => [0, 0]); this.q = []; this.s = 0; this.n = 0; }
  passer(x, c) { for (let k = 0; k < 2; k++) { const { b, a } = this.F[k], z = this.z[c * 2 + k], y = b[0] * x + z[0]; z[0] = b[1] * x - a[0] * y + z[1]; z[1] = b[2] * x - a[1] * y; x = y; } return x; }
  bloc(G, D) { for (let k = 0; k < BLOC; k++) this.s += this.passer(G[k], 0) ** 2 + this.passer(D[k], 1) ** 2; this.n += BLOC; if (this.n >= 3264) { this.q.push(this.s / this.n); if (this.q.length > 30) this.q.shift(); this.s = this.n = 0; } }
  get lufs() { const m = this.q.reduce((a, b) => a + b, 0) / Math.max(1, this.q.length); return m > 1e-9 ? -0.691 + 10 * Math.log10(m) : -99; }
}
export class Moteur {
  constructor(module) {
    this.pistes = Array.from({ length: 8 }, () => new Bras(module)); this.e = { tempo: 124 }; this.joue = false; this.pos = 0; this.libre = 0; this.mesure0 = 0; this.attente = null; this.depart = 1; this.ages = new Float64Array(8).fill(1e9); this.graine = 7; this.nouvelles = []; this.tenus = new Map(); this.ecoute = null; this.oreille = [new Float32Array(BLOC), new Float32Array(BLOC)]; this.sons = new Map(); this.casse = false; this.roule = 0; this.fill = false; this.tour = 0;
    this.N = Math.ceil(16 * FREQ); this.ring = [new Float32Array(this.N), new Float32Array(this.N)]; this.w = 0; this.barres = []; for (const k of ['A', 'B', 'Y', 'Z', 'eg', 'ed', 'rg', 'rd']) this[k] = new Float64Array(BLOC);
    this.retours = { echo: [363, 45, 10], reverbe: [4, 70, 2.6], ve: 0.8, vr: 0.8 }; this.LE = new Ligne(4.3); this.RE = new Reverbe(); this.RE.regler(0.9, 2.6, 0.45); this.te = 363; this.pe = 0; this.forces = new Force(); this.niv = { echo: 0, reverbe: 0, tout: 0 }; this.maitre = { eq: [0, 0, 0, 0], colle: 0, large: 100, gain: 0, plafond: -1, vol: 1 };
    this.EQ = new Insert('arbres'); this.CO = new Insert('diable'); this.LA = new Insert('rideau'); this.LI = new Insert('girafe'); for (const I of [this.EQ, this.CO, this.LA, this.LI]) I.f = 1; this.sortie();
  }
  /** Ce qui sort en dernier : l'égaliseur, la colle, la largeur, et le plafond. */
  sortie() { const q = this.maitre; this.EQ.regler(q.eq); this.CO.regler([-6 - q.colle * 0.2, 1.4 + q.colle * 0.036, 12, q.colle * 0.05]); this.LA.regler([(q.large - 100) * 0.9, 0, 140, 0]); this.LI.regler([q.gain, q.plafond, 160, 12]); }
  hasard() { this.graine = (this.graine * 1103515245 + 12345) & 0x7fffffff; return this.graine / 0x7fffffff; }
  faire(q) {
    if (q.ecoute !== undefined) this.ecoute = this.pistes[q.ecoute]; if (q.son) this.sons.set(q.son.cle, q.son); if (q.depart !== undefined) this.depart = q.depart; if (q.fill !== undefined) this.fill = q.fill;
    if (q.retours) { this.retours = q.retours; const [t, s, d] = q.retours.reverbe; this.RE.regler([0.35, 0.5, 0.8, 0.55, 1, 0.24][t] * mel(0.5, 1, s / 100), d, [0.5, 0.42, 0.38, 0.12, 0.45, 0.2][t]); } if (q.maitre) { this.maitre = q.maitre; this.sortie(); }
    if (q.tempo && q.tempo !== this.e.tempo) { this.e.tempo = q.tempo; this.barres = []; }
    if (q.piste !== undefined) this.pistes[q.piste].regler(q, this);
    if (q.aller) { if (this.joue) { const s = q.aller.scene !== undefined; this.attente = { ...this.attente, ...q.aller, clips: { ...this.attente?.clips, ...q.aller.clips }, pas: s ? this.depart : this.attente?.scene !== undefined ? this.attente.pas : 1 }; } else this.poser(q.aller); }
    if (q.oublier) this.attente = null;
    if (q.joue !== undefined && q.joue !== this.joue) { this.joue = q.joue; this.attente = null; this.barres = []; if (q.joue) { this.pos = 0; this.mesure0 = 0; this.barres.push(this.w); } else for (const p of this.pistes) { p.taire(); p.verrouiller(null); } }
    if (q.note) { const p = this.pistes[q.note.i]; if (q.note.v !== undefined) p.verrouiller(null); p.jouer(q.note.n, q.note.f); } if (q.lacher) this.pistes[q.lacher.i].lacher(q.lacher.n); if (q.frappe) this.pistes[q.frappe.i].frapper(q.frappe.f, q.frappe.force, this); if (q.tranche) { const p = this.pistes[q.tranche.i]; if (p.type === 'LOOP') p.tranche(q.tranche, this); }
    if (q.copier) this.pistes[q.copier[1]].boucle = this.pistes[q.copier[0]].boucle;
    if (q.casse !== undefined) this.casse = q.casse; if (q.roule !== undefined) this.roule = q.roule;
    if (q.geste) { const [nom, x, y] = q.geste, [effet, f] = GESTES[nom] ?? [q.effet ?? nom, () => x]; let I = this.tenus.get(nom); if (!I || I.part) { I = new Insert(effet); I.tout = !!q.tout; this.tenus.set(nom, I); } I.regler(f(x, y, this.e.tempo)); }
    if (q.lache) { const I = this.tenus.get(q.lache); if (I) I.part = true; }
    if (q.capturer !== undefined) this.capturer(q.capturer, q.mesures ?? 2);
  }
  capturer(i, mesures) {
    const n = this.barres.length; if (n <= mesures) { this.attend = { i, mesures }; return false; } const fin = this.barres[n - 1], long = Math.round((mesures * 16 * 15 * FREQ) / this.e.tempo); if (long > this.N * 0.9) return false;
    const de = (((fin - long) % this.N) + this.N) % this.N, B = { n: long, pas: mesures * 16, tempo: this.e.tempo, g: new Float32Array(long), d: new Float32Array(long) }; let haut = 0; for (let k = 0; k < long; k++) { const j = (de + k) % this.N; B.g[k] = this.ring[0][j]; B.d[k] = this.ring[1][j]; const h = Math.abs(B.g[k]); if (h > haut) haut = h; }
    const crete = Array.from({ length: 64 }, (_, k) => { let h = 0; for (let j = Math.floor((k * long) / 64); j < ((k + 1) * long) / 64; j += 3) h = Math.max(h, Math.abs(B.g[j])); return haut ? h / haut : 0; }); this.pistes[i].boucle = B; this.attend = null; this.nouvelles.push({ capture: i, forme: crete }); return true;
  }
  poser(a) { for (const [i, k] of Object.entries(a.clips ?? {})) { const p = this.pistes[i]; if (p.clip !== k) { p.taire(); p.clip = k; } } if (a.scene !== undefined) this.mesure0 = Math.round(this.pos / 16) * 16; this.nouvelles.push({ pose: a }); }
  sequencer() {
    const avant = this.pos, d = (BLOC / FREQ) * (this.e.tempo / 15); this.pos += d; const bar = Math.floor(this.pos / 16); if (Math.floor(avant / 16) !== bar) { this.barres.push(this.w); if (this.barres.length > 12) this.barres.shift(); if (this.attend) this.capturer(this.attend.i, this.attend.mesures); if (this.attente && (bar - Math.round(this.mesure0 / 16)) % (this.attente.pas || 1) === 0) { const a = this.attente, p = this.pos; this.attente = null; this.pos = bar * 16; this.poser(a); this.pos = p; } }
    const seize = Math.floor(avant) !== Math.floor(this.pos) ? Math.floor(this.pos) : -1; this.pistes.forEach((p) => {
      if (p.kit) { const auto = p.relance && bar % p.relance === p.relance - 1 && this.pos % 16 >= 8; p.enFill = auto; if (seize >= 0 && (this.fill || auto) && p.clip >= 0 && p.entend) { const j = seize % 16, f = [1, 1, 5, 1, 1, 5, 5, 1, 1, 1, 5, 5, 1, 1, 1, 1][j]; p.frapper(f, 0.4 + 0.5 * ((j % 8) / 8), this); if (j % 4 === 2) p.frapper(2, 0.5, this); } }
      const C = p.clip >= 0 ? p.clips[p.clip] : null; if (C) { const a = ((avant % C.c) + C.c) % C.c, b = a + d; for (const e of C.ev) { const q = e.p < a ? e.p + C.c : e.p; if (q >= a && q < b) p.tomber(e, avant + q - a, this); } }
      if (p.suites.length) p.suites = p.suites.filter((q) => { if (q.p >= this.pos) return true; p.coup(q.e, q.p, this); return false; });
      if (p.tenues.length) p.tenues = p.tenues.filter((t) => { if (this.pos < t.fin) return true; if (!p.tenues.some((u) => u !== t && u.n === t.n && u.fin > t.fin)) p.lacher(t.n); return false; });
    });
    if (this.roule && Math.floor(avant / this.roule) !== Math.floor(this.pos / this.roule)) this.pistes.find((p) => p.kit && p.entend)?.frapper(1, 0.72, this);
  }
  bloc(G, D) {
    if (this.joue) this.sequencer(); this.libre += (BLOC / FREQ) * (this.e.tempo / 15); const { A, B, Y, Z, eg, ed, rg, rd, retours: T } = this; for (const x of [A, B, Y, Z, eg, ed, rg, rd]) x.fill(0); this.tour++; for (const p of this.pistes) p.bloc(this); for (let f = 0; f < 8; f++) this.ages[f] += BLOC;
    for (const p of this.pistes) { const [l, r] = p.vise ? [A, B] : [Y, Z]; for (let k = 0; k < BLOC; k++) { l[k] += p.g[k]; r[k] += p.d[k]; } }
    let he = 0, hr = 0; for (let k = 0; k < BLOC; k++) { this.te += (T.echo[0] - this.te) * 0.0006; this.pe += 0.55 / FREQ; const n = ((this.te * FREQ) / 1000) * (1 + 0.012 * (T.echo[2] / 100) * Math.sin(this.pe * DEUX_PI)), a = this.LE.lire(0, n), b = this.LE.lire(1, n), r = (T.echo[1] / 100) * 0.93; this.LE.ecrire((eg[k] + ed[k]) * 0.5 + b * r, a * r); const x = a * T.ve, y = b * T.ve; Y[k] += x; Z[k] += y; he = Math.max(he, Math.abs(x)); this.RE.passer(rg[k] * 0.4, rd[k] * 0.4); const u = this.RE.g * 1.5 * T.vr, v = this.RE.d * 1.5 * T.vr; Y[k] += u; Z[k] += v; hr = Math.max(hr, Math.abs(u)); }
    for (const [nom, I] of this.tenus) if (!I.tout && !I.bloc(A, B, this)) this.tenus.delete(nom); for (let k = 0; k < BLOC; k++) { Y[k] += A[k]; Z[k] += B[k]; } for (const [nom, I] of this.tenus) if (I.tout && !I.bloc(Y, Z, this)) this.tenus.delete(nom);
    const q = this.maitre; for (let k = 0; k < BLOC; k++) { Y[k] *= 0.72; Z[k] *= 0.72; } if (q.eq.some((x) => x)) this.EQ.bloc(Y, Z, this); if (q.colle) this.CO.bloc(Y, Z, this); if (q.large !== 100) this.LA.bloc(Y, Z, this); this.LI.bloc(Y, Z, this); let h = 0;
    for (let k = 0; k < BLOC; k++) { const g = borne(Y[k] * q.vol, -1, 1), d = borne(Z[k] * q.vol, -1, 1); G[k] = g; D[k] = d; this.ring[0][this.w] = g; this.ring[1][this.w] = d; this.w = (this.w + 1) % this.N; h = Math.max(h, Math.abs(g), Math.abs(d)); } this.forces.bloc(G, D);
    const N = this.niv; N.echo = Math.max(he, N.echo * 0.992); N.reverbe = Math.max(hr, N.reverbe * 0.992); N.tout = Math.max(h, N.tout * 0.992);
  }
}
if (typeof AudioWorkletProcessor !== 'undefined') registerProcessor('tako', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { octets } }) { super(); this.m = new Moteur(new WebAssembly.Module(octets)); this.G = new Float32Array(BLOC); this.D = new Float32Array(BLOC); this.i = BLOC; this.pas = FREQ / sampleRate; this.r = 1; this.h = new Float32Array(4); this.tour = 0; this.port.onmessage = ({ data }) => { for (const q of data) this.m.faire(q); }; }
  suivante() { if (this.i === BLOC) { this.m.bloc(this.G, this.D); this.i = 0; } const h = this.h; h[0] = h[1]; h[2] = h[3]; h[1] = this.G[this.i]; h[3] = this.D[this.i++]; }
  process(_, [[g, d], oreille]) {
    const h = this.h, m = this.m; for (let k = 0; k < g.length; k++) { while (this.r >= 1) { this.r -= 1; this.suivante(); } g[k] = h[0] + (h[1] - h[0]) * this.r; if (d) d[k] = h[2] + (h[3] - h[2]) * this.r; if (oreille) { const j = Math.min(BLOC - 1, this.i), tout = !m.ecoute; oreille[0][k] = tout ? this.G[j] : m.oreille[0][j]; oreille[1][k] = tout ? 0 : m.oreille[1][j]; } this.r += this.pas; }
    if (++this.tour % 4 === 0 || m.nouvelles.length) { this.port.postMessage({ pos: m.pos, libre: m.libre, mesure0: m.mesure0, joue: m.joue, t: currentTime + g.length / sampleRate, niveaux: m.pistes.map((p) => p.niveau), niv: m.niv, lufs: m.forces.lufs, retenu: m.LI.o.g ?? 1, colle: m.maitre.colle ? 10 ** ((m.CO.o.g ?? 0) / 20) : 1, nouvelles: m.nouvelles }); m.nouvelles = []; } return true;
  }
});
