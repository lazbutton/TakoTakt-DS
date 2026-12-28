
// ===== TakoTakt sur iPhone : huit bras ==================================================================================
// Un bras est un synthé, un kit ou une boucle, au choix, en marche. Il a quatre variations (A à D) ; une scène dit laquelle chacun
// joue. Un pas peut tenir ses propres réglages (« verrous ») : on les pose à sa note, on les rend à la suivante.

const COURT = 0.004 * FREQ;
class Bras {
  constructor(module) { this.module = module; this.type = null; this.s = []; this.g = new Float64Array(BLOC); this.d = new Float64Array(BLOC); this.gain = 0; this.volume = 1; this.pan = 0; this.niveau = 0; this.clips = [null, null, null, null]; this.clip = -1; this.tenues = []; this.suites = []; this.effets = [null, null]; this.sortants = []; this.patch = []; this.verrous = new Set(); this.vise = false; this.entend = 1; }
  regler(e, m) {
    if (e.type !== undefined && e.type !== this.type) {
      this.taire(); const kit = e.type === 'DRUMS', avant = this.type; this.type = e.type; this.kit = kit; this.suites = []; this.voix = [];
      if (e.type === null || e.type === 'LOOP') this.s = []; else if (kit) { this.s = Array.from({ length: 3 }, () => synthe(this.module)); this.numero = 0; PLACES.forEach(([q, f, mo, a, d, t, v]) => this.s[q].X.fut(f, mo, a, d, t, v)); } else if (!this.s.length || avant === 'DRUMS') { this.s = [synthe(this.module)]; this.patch = []; }
    }
    if (e.volume !== undefined) this.volume = e.volume; if (e.entend !== undefined) this.entend = e.entend; if (e.pan !== undefined) this.pan = e.pan; if (e.vise !== undefined) this.vise = e.vise; if (e.clips) this.clips = e.clips;
    if (e.clip !== undefined) { if (this.clip !== e.clip) this.taire(); this.clip = e.clip; }
    if (this.kit && e.numero !== undefined && e.numero !== this.numero) { this.numero = e.numero; PLACES.forEach(([q, f, mo, a, d, t, v], i) => this.s[q].X.fut(f, e.numero ? KITS[e.numero][i] : mo, a, d, t, v)); }
    if (e.patch && this.s.length && !this.kit) e.patch.forEach((x, id) => { if (this.patch[id] !== x) { this.patch[id] = x; this.s[0].X.regler(0, id, x); } });
    e.effets?.forEach((q, i) => { const la = this.effets[i]; if (la && q && la.nom === q.nom) la.regler(q.v); else { if (la) { la.part = true; this.sortants.push(la); } this.effets[i] = null; if (q) { const n = new Insert(q.nom); n.regler(q.v); this.effets[i] = n; } } });
  }
  jouer(n, f) { if (this.s.length && !this.kit) this.s[0].X.jouer(0, n, Math.round(borne(f) * 118)); }
  lacher(n) { if (this.s.length && !this.kit) this.s[0].X.lacher(0, n); }
  taire() { for (const q of this.tenues) this.lacher(q.n); this.tenues = []; this.suites = []; for (const v of this.voix ?? []) v.fin = Math.min(v.fin, v.i + COURT); }
  frapper(f, force, m) { if (!this.kit) return; const [q, v] = PLACES[f]; this.s[q].X.frapper(v, Math.round(borne(force) * 127), 0); m.ages[f] = 0; }
  /** Une tranche de la boucle : la boucle en a seize ; `s`, laquelle ; `l`, en pas ; `ton`, en demi-tons ; `sens`, à l'envers. */
  tranche(e, m) { const B = this.boucle; if (!B) return; for (const v of this.voix) v.fin = Math.min(v.fin, v.i + COURT); const pas = B.n / B.pas, v = (B.tempo ? m.e.tempo / B.tempo : 1) * 2 ** ((e.ton ?? 0) / 12), long = ((e.l * 15) / m.e.tempo) * FREQ; this.voix.push({ de: e.s * (B.pas / 16) * pas, i: 0, fin: long, v, f: e.f, sens: e.sens }); }
  verrouiller(v) {
    if (!this.s.length || this.kit) return; const X = this.s[0].X; for (const id of this.verrous) if (!v || !(id in v)) { X.regler(0, id, this.patch[id] ?? 0); this.verrous.delete(id); }
    if (v) for (const [id, x] of Object.entries(v)) { X.regler(0, +id, x); this.verrous.add(id); }
  }
  /** Une note du motif tombe. `p` : la place exacte, en pas depuis le départ. */
  tomber(e, p, m) {
    if (e.c < 100 && m.hasard() * 100 >= e.c) return; this.coup(e, p, m); const r = e.r ?? 1; for (let k = 1; k < r; k++) this.suites.push({ p: p + (k * (e.w ?? 1)) / r, e: { ...e, f: e.f * (1 - 0.14 * k) } });
  }
  coup(e, p, m) {
    if (this.kit) { if (!(m.casse && e.fut === 0)) this.frapper(e.fut, e.f, m); return; } if (this.type === 'LOOP') { this.tranche(e, m); return; } if (m.casse && this.type === 'BASS') return;
    this.verrouiller(e.v); for (const n of e.n) { this.jouer(n, e.f); this.tenues.push({ n, fin: p + e.l }); }
  }
  bloc(m) {
    const { g, d } = this; g.fill(0); d.fill(0); const but = this.volume * this.entend, a = this.gain; this.gain += (but - a) * 0.12; const da = (this.gain - a) / BLOC; let haut = 0;
    for (const s of this.s) { const x = s.bloc(); for (let k = 0; k < BLOC; k++) { const v = (a + da * k) / 32768, y = x[k * 2] * v; g[k] += y; d[k] += x[k * 2 + 1] * v; const h = Math.abs(y); if (h > haut) haut = h; } }
    if (this.type === 'LOOP' && this.boucle) {
      const B = this.boucle; for (const v of this.voix) for (let k = 0; k < BLOC && v.i < v.fin; k++, v.i++) { const q = v.sens ? v.de + (v.fin - v.i) * v.v : v.de + v.i * v.v, i = Math.floor(q), r = q - i, A = ((i % B.n) + B.n) % B.n, Z = (A + 1) % B.n, o = v.f * Math.min(1, v.i / COURT, (v.fin - v.i) / COURT) * (a + da * k), x = (B.g[A] + (B.g[Z] - B.g[A]) * r) * o; g[k] += x; d[k] += (B.d[A] + (B.d[Z] - B.d[A]) * r) * o; const h = Math.abs(x); if (h > haut) haut = h; }
      this.voix = this.voix.filter((v) => v.i < v.fin);
    }
    this.niveau = Math.max(haut, this.niveau * 0.985); for (const e of this.effets) e?.bloc(g, d, m); if (this.sortants.length) this.sortants = this.sortants.filter((e) => e.bloc(g, d, m));
    if (this.pan) { const G = Math.min(1, 1 - this.pan), D = Math.min(1, 1 + this.pan); for (let k = 0; k < BLOC; k++) { g[k] *= G; d[k] *= D; } }
  }
}
/** Les effets qu'on tient en LIVE, posés sur ce qui est visé : ce qu'en font les deux axes du doigt (de 0 à 1). */
const GESTES = {
  FILTER: ['cafe', (x, y) => (x < 0.5 ? [0, 120 * 110 ** (x * 2), 12 + 70 * y, 12] : [1, 30 * 160 ** (x * 2 - 1), 12 + 70 * y, 8])], ECHO: ['ricochets', (x, y, t) => [(15000 / t) * [1, 2, 3, 4, 6, 8][Math.min(5, Math.floor(x * 6))], 30 + 66 * y, 0, 85]],
  CRUSH: ['colline', (x, y) => [Math.round(12 - 9 * y), 30000 * 0.045 ** x, 0, 100]], SPACE: ['cathedrale', (x, y) => [4, 100, 1 + 14 * x, 25 + 75 * y]],
};
export class Moteur {
  constructor(module) {
    this.pistes = Array.from({ length: 8 }, () => new Bras(module)); this.e = { tempo: 124 }; this.joue = false; this.pos = 0; this.mesure0 = 0; this.attente = null; this.ages = new Float64Array(8).fill(1e9); this.graine = 7; this.nouvelles = []; this.tenus = new Map(); this.casse = false; this.roule = 0;
    this.N = Math.ceil(16 * FREQ); this.ring = [new Float32Array(this.N), new Float32Array(this.N)]; this.w = 0; this.barres = [];
  }
  hasard() { this.graine = (this.graine * 1103515245 + 12345) & 0x7fffffff; return this.graine / 0x7fffffff; }
  /** Une demande de la page. */
  faire(q) {
    if (q.tempo && q.tempo !== this.e.tempo) { this.e.tempo = q.tempo; this.barres = []; }
    if (q.piste !== undefined) this.pistes[q.piste].regler(q, this);
    if (q.aller) { if (this.joue) this.attente = { ...this.attente, ...q.aller, clips: { ...this.attente?.clips, ...q.aller.clips } }; else this.poser(q.aller); }
    if (q.oublier) this.attente = null;
    if (q.joue !== undefined && q.joue !== this.joue) { this.joue = q.joue; this.attente = null; this.barres = []; if (q.joue) { this.pos = 0; this.mesure0 = 0; this.barres.push(this.w); } else for (const p of this.pistes) { p.taire(); p.verrouiller(null); } }
    if (q.note) { const p = this.pistes[q.note.i]; if (q.note.v !== undefined) p.verrouiller(null); p.jouer(q.note.n, q.note.f); } if (q.lacher) this.pistes[q.lacher.i].lacher(q.lacher.n); if (q.frappe) this.pistes[q.frappe.i].frapper(q.frappe.f, q.frappe.force, this); if (q.tranche) { const p = this.pistes[q.tranche.i]; if (p.voix) p.tranche(q.tranche, this); }
    if (q.copier) this.pistes[q.copier[1]].boucle = this.pistes[q.copier[0]].boucle;
    if (q.casse !== undefined) this.casse = q.casse; if (q.roule !== undefined) this.roule = q.roule;
    if (q.geste) { const [nom, x, y] = q.geste, [effet, f] = GESTES[nom] ?? [nom, () => x]; let I = this.tenus.get(nom); if (!I || I.part) { I = new Insert(effet); I.tout = !!q.tout; this.tenus.set(nom, I); } I.regler(f(x, y, this.e.tempo)); }
    if (q.lache) { const I = this.tenus.get(q.lache); if (I) I.part = true; }
    if (q.capturer !== undefined) this.capturer(q.capturer, q.mesures ?? 2);
  }
  /** Les deux dernières mesures entendues deviennent la boucle de ce bras. */
  capturer(i, mesures) {
    const n = this.barres.length; if (n <= mesures) { this.attend = { i, mesures }; return false; } const fin = this.barres[n - 1], long = Math.round((mesures * 16 * 15 * FREQ) / this.e.tempo); if (long > this.N * 0.9) return false;
    const de = (((fin - long) % this.N) + this.N) % this.N, B = { n: long, pas: mesures * 16, tempo: this.e.tempo, g: new Float32Array(long), d: new Float32Array(long) }; let haut = 0; for (let k = 0; k < long; k++) { const j = (de + k) % this.N; B.g[k] = this.ring[0][j]; B.d[k] = this.ring[1][j]; const h = Math.abs(B.g[k]); if (h > haut) haut = h; }
    const crete = Array.from({ length: 64 }, (_, k) => { let h = 0; for (let j = Math.floor((k * long) / 64); j < ((k + 1) * long) / 64; j += 3) h = Math.max(h, Math.abs(B.g[j])); return haut ? h / haut : 0; }); this.pistes[i].boucle = B; this.attend = null; this.nouvelles.push({ capture: i, forme: crete }); return true;
  }
  poser(a) { for (const [i, k] of Object.entries(a.clips ?? {})) { const p = this.pistes[i]; if (p.clip !== k) { p.taire(); p.clip = k; } } if (a.scene !== undefined) this.mesure0 = Math.round(this.pos / 16) * 16; this.nouvelles.push({ pose: a }); }
  sequencer() {
    const avant = this.pos, d = (BLOC / FREQ) * (this.e.tempo / 15); this.pos += d; if (Math.floor(avant / 16) !== Math.floor(this.pos / 16)) { this.barres.push(this.w); if (this.barres.length > 12) this.barres.shift(); if (this.attend) this.capturer(this.attend.i, this.attend.mesures); if (this.attente) { const a = this.attente, p = this.pos; this.attente = null; this.pos = Math.floor(p / 16) * 16; this.poser(a); this.pos = p; } }
    this.pistes.forEach((p) => {
      const C = p.clip >= 0 ? p.clips[p.clip] : null; if (C) { const a = ((avant % C.c) + C.c) % C.c, b = a + d; for (const e of C.ev) { const q = e.p < a ? e.p + C.c : e.p; if (q >= a && q < b) p.tomber(e, avant + q - a, this); } }
      if (p.suites.length) p.suites = p.suites.filter((q) => { if (q.p >= this.pos) return true; p.coup(q.e, q.p, this); return false; });
      if (p.tenues.length) p.tenues = p.tenues.filter((t) => { if (this.pos < t.fin) return true; if (!p.tenues.some((u) => u !== t && u.n === t.n && u.fin > t.fin)) p.lacher(t.n); return false; });
    });
    if (this.roule && Math.floor(avant / this.roule) !== Math.floor(this.pos / this.roule)) this.pistes.find((p) => p.kit && p.entend)?.frapper(1, 0.72, this);
  }
  bloc(G, D) {
    if (this.joue) this.sequencer(); for (const p of this.pistes) p.bloc(this); for (let f = 0; f < 8; f++) this.ages[f] += BLOC;
    const A = this.A ??= new Float64Array(BLOC), B = this.B ??= new Float64Array(BLOC), Y = this.Y ??= new Float64Array(BLOC), Z = this.Z ??= new Float64Array(BLOC); A.fill(0); B.fill(0); Y.fill(0); Z.fill(0);
    for (const p of this.pistes) { const [l, r] = p.vise ? [A, B] : [Y, Z]; for (let k = 0; k < BLOC; k++) { l[k] += p.g[k]; r[k] += p.d[k]; } }
    for (const [nom, I] of this.tenus) if (!I.tout && !I.bloc(A, B, this)) this.tenus.delete(nom); for (let k = 0; k < BLOC; k++) { Y[k] += A[k]; Z[k] += B[k]; } for (const [nom, I] of this.tenus) if (I.tout && !I.bloc(Y, Z, this)) this.tenus.delete(nom);
    for (let k = 0; k < BLOC; k++) { const g = Math.tanh(Y[k] * 0.8), d = Math.tanh(Z[k] * 0.8); G[k] = g; D[k] = d; this.ring[0][this.w] = g; this.ring[1][this.w] = d; this.w = (this.w + 1) % this.N; }
  }
}
/** Le fil du son : il fait tourner le moteur à sa fréquence, et dit à la page où l'on en est, soixante fois par seconde. */
if (typeof AudioWorkletProcessor !== 'undefined') registerProcessor('tako', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { octets } }) { super(); this.m = new Moteur(new WebAssembly.Module(octets)); this.G = new Float32Array(BLOC); this.D = new Float32Array(BLOC); this.i = BLOC; this.pas = FREQ / sampleRate; this.r = 1; this.h = new Float32Array(4); this.tour = 0; this.port.onmessage = ({ data }) => { for (const q of data) this.m.faire(q); }; }
  suivante() { if (this.i === BLOC) { this.m.bloc(this.G, this.D); this.i = 0; } const h = this.h; h[0] = h[1]; h[2] = h[3]; h[1] = this.G[this.i]; h[3] = this.D[this.i++]; }
  process(_, [[g, d]]) {
    const h = this.h, m = this.m; for (let k = 0; k < g.length; k++) { while (this.r >= 1) { this.r -= 1; this.suivante(); } g[k] = h[0] + (h[1] - h[0]) * this.r; if (d) d[k] = h[2] + (h[3] - h[2]) * this.r; this.r += this.pas; }
    if (++this.tour % 6 === 0 || m.nouvelles.length) { this.port.postMessage({ pos: m.pos, mesure0: m.mesure0, joue: m.joue, t: currentTime + g.length / sampleRate, niveaux: m.pistes.map((p) => p.niveau), nouvelles: m.nouvelles }); m.nouvelles = []; } return true;
  }
});
