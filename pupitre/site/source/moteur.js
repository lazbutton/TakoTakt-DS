// Ce qu'on entend sur le site : le synthé de la DS (synthe.wasm, son code tel quel), un exemplaire par piste, le séquenceur du
// morceau de démonstration, et les effets du Live. Sans rien du navigateur : la page le fait tourner dans son fil du son, et
// node peut l'essayer. Tout est à 32768 Hz, par blocs de 32 trames, comme sur la DS.
const FREQ = 32768, BLOC = 32, DEUX_PI = 2 * Math.PI, mel = (a, b, k) => a + (b - a) * k, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), gain = (db) => (db <= -59.5 ? 0 : 10 ** (db / 20));

/** Un synthé de DS. */
function synthe(module) {
  const env = { pow: Math.pow, exp2: (x) => 2 ** x, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, tanh: Math.tanh }, { exports: X } = new WebAssembly.Instance(module, { env });
  X.demarrer(); const p = X.sortie(); return { X, bloc() { X.bloc(); return new Int16Array(X.memory.buffer, p, BLOC * 2); } };
}
/** Les fûts : l'exemplaire, sa voix, son modèle, accord, déclin, timbre, volume. Les réglages des kicks et charleys Tek sont ceux de ses morceaux mesurés. */
const FUTS = [[0, 0, 4, 66, 81, 66, 104], [0, 1, 4, 64, 34, 46, 92], [0, 2, 4, 84, 52, 34, 66], [1, 2, 0, 74, 88, 62, 62], [1, 1, 1, 70, 44, 26, 84], [1, 0, 0, 92, 58, 50, 84], [2, 1, 2, 72, 40, 60, 60], [2, 2, 3, 66, 84, 44, 40]];
const KITS = [[4, 4, 4, 0, 1, 0, 2, 3], [1, 0, 0, 0, 1, 1, 2, 3], [0, 0, 0, 0, 1, 0, 2, 3], [3, 3, 1, 1, 1, 3, 2, 3], [4, 3, 4, 1, 1, 4, 2, 3], [5, 4, 1, 1, 1, 5, 2, 3], [2, 2, 2, 2, 1, 2, 2, 2], [5, 2, 3, 3, 2, 5, 2, 3]];

/** Un filtre d'état (Simper), stéréo. */
class Filtre {
  constructor() { this.z = new Float64Array(4); this.regler(1000, 0.7); }
  regler(f, q) { const g = Math.tan((Math.PI * Math.min(f, FREQ * 0.47)) / FREQ), k = 1 / q; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  /** Rend [bas, bande, haut] du canal c. */
  passer(x, c) { const z = this.z, i = c * 2, v3 = x - z[i + 1], v1 = this.a1 * z[i] + this.a2 * v3, v2 = z[i + 1] + this.a2 * z[i] + this.a3 * v3; z[i] = 2 * v1 - z[i]; z[i + 1] = 2 * v2 - z[i + 1]; this.b = v2; this.m = v1; this.h = x - this.k * v1 - v2; return v2; }
}
/** Une ligne à retard stéréo, lue entre deux trames. */
class Ligne {
  constructor(s) { this.n = Math.ceil(s * FREQ) + 4; this.t = [new Float32Array(this.n), new Float32Array(this.n)]; this.i = 0; }
  ecrire(g, d) { this.i = (this.i + 1) % this.n; this.t[0][this.i] = g; this.t[1][this.i] = d; }
  lire(c, trames) { const r = Math.min(this.n - 3, Math.max(0, trames)), a = Math.floor(r), k = r - a, t = this.t[c], i = (this.i - a + this.n) % this.n; return t[i] * (1 - k) + t[(i - 1 + this.n) % this.n] * k; }
}
/** Une réverbe : huit lignes qui se renvoient le son. */
class Reverbe {
  constructor() { this.l = [1031, 1327, 1523, 1871, 2053, 2311, 2579, 2903].map((n) => new Float32Array(n)); this.i = new Int32Array(8); this.z = new Float64Array(8); this.regler(1, 2.2, 0.35); this.g = this.d = 0; }
  regler(taille, duree, sourd) { this.t = borne(taille, 0.15, 1); this.r = this.l.map((x) => 10 ** ((-3 * x.length * this.t) / FREQ / Math.max(0.05, duree))); this.s = sourd; }
  passer(g, d) {
    const o = this.o ??= new Float64Array(8); let s = 0; for (let k = 0; k < 8; k++) { const l = this.l[k], n = Math.max(8, Math.floor(l.length * this.t)); this.i[k] %= n; const x = l[this.i[k]]; this.z[k] = mel(x, this.z[k], this.s); o[k] = this.z[k] * this.r[k]; s += o[k]; }
    s *= 0.25; for (let k = 0; k < 8; k++) { const l = this.l[k], n = Math.max(8, Math.floor(l.length * this.t)); l[this.i[k]] = (k % 2 ? d : g) + o[k] - s; this.i[k] = (this.i[k] + 1) % n; }
    this.g = (o[0] + o[2] - o[4] + o[6]) * 0.6; this.d = (o[1] - o[3] + o[5] + o[7]) * 0.6;
  }
}

//EFFETS
export class Moteur {
  constructor(module, morceau) {
    this.pistes = [0, 1, 2, 3].map(() => synthe(module)); this.futs = [0, 1, 2].map(() => synthe(module)); this.morceau = morceau; this.pos = 0; this.joue = false; this.tenues = []; this.gains = new Float64Array(5); this.pan = new Float64Array(5); this.graine = 7;
    this.filtre = new Filtre(); this.echo = new Ligne(2.2); this.salle = new Reverbe(); this.memoire = new Ligne(2); this.peigne = new Ligne(0.05); this.basEcho = new Float64Array(2); this.doses = {}; this.tenir = {}; this.crete = 0; this.coupe = 1; this.gel = null; this.grains = []; this.tenu = [0, 0]; this.n = 0; this.niveaux = new Float32Array(5); this.ages = new Float64Array(8).fill(1e9); this.effet = this.apres = null;
    this.e = { joue: false, tempo: 140, swing: 50, ton: 0, pistes: [1, 1, 1, 1, 1], volumes: [0, 0, 0, 0, 0], panos: [0, 0, 0, 0, 0], patches: [], live: [0, 0, 0, 0], tenir: [0, 0, 0, 0, 0, 0, 0, 0], kit: 0, fut: [0, 0], general: 1 }; this.batterie();
  }
  batterie() { const { kit = 0, fut = [0, 0, 0, 0] } = this.e; FUTS.forEach(([q, f, m, a, d, t, v], i) => this.futs[q].X.fut(f, kit ? KITS[kit][i] : m, borne(a + fut[0] * 1.6, 0, 127), borne(d + (fut[1] ?? 0) * 0.7, 0, 127), borne(t + (fut[2] ?? 0) * 0.6, 0, 127), v)); }
  /** L'état venu de la page : on ne retouche que ce qui a changé. */
  regler(e) {
    const a = this.e; this.e = { ...a, ...e };
    (e.patches ?? []).forEach((p, i) => { if (!p) return; const b = this.patches?.[i]; if (!b) this.patches = [...(this.patches ?? [])]; p.forEach((x, id) => { if (!b || b[id] !== x) this.pistes[i].X.regler(i, id, x); }); this.patches[i] = p; });
    if (JSON.stringify([a.kit, a.fut]) !== JSON.stringify([this.e.kit, this.e.fut])) this.batterie();
    if (a.tempo !== this.e.tempo || !this.regle) { this.regle = true; const n = Math.round((3 * 15 * FREQ) / this.e.tempo); for (const p of this.pistes) p.X.echo(Math.min(n, 30000), 58, 60); }
    // l'écran d'un effet est montré : son effet se pose ; il s'en va avec lui
    if ('insert' in e) { const q = e.insert, la = this.effet && !this.effet.part ? this.effet : this.apres; if (q && la?.nom === q.nom) la.regler(q.v); else { if (this.effet) this.effet.part = true; this.apres = null; if (q && EFFETS_SON[q.nom]) { const n = new Insert(q.nom); n.regler(q.v); if (this.effet) this.apres = n; else this.effet = n; } } }
    if (a.joue && !this.e.joue) { for (const q of this.tenues) this.pistes[q.i].X.lacher(q.i, q.n); this.tenues = []; }
  }
  hasard() { this.graine = (this.graine * 1103515245 + 12345) & 0x7fffffff; return this.graine / 0x7fffffff; }
  /** Un pas commence : ses notes et ses coups. */
  pas(s) {
    const { NOTES, ACCORDS, RYTHME, NOMS } = this.morceau, { pistes, ton, tenir } = this.e, q = ((s % 16) + 16) % 16, mesure = Math.floor(s / 16) % 4, sourd = tenir[4] > 0.02;
    for (let i = 0; i < 4; i++) { if (!pistes[i] || (i === 1 && sourd)) continue; for (const x of NOTES[NOMS[i]]) if (x.p === q) for (const n of i === 0 ? ACCORDS[(mesure + 4) % 4].notes : [x.n]) { this.pistes[i].X.jouer(i, n + ton, Math.round(x.f * 118)); this.tenues.push({ i, n: n + ton, fin: s + x.l * 0.94 }); } }
    if (pistes[4]) RYTHME.forEach((r, f) => { if (r[q] !== '.' && !(f === 0 && sourd)) this.frapper(f, +r[q] / 9); });
  }
  frapper(f, force) { const [q, v] = FUTS[f]; this.futs[q].X.frapper(v, Math.round(borne(force) * 127), 0); this.ages[f] = 0; }
  sequencer() {
    const e = this.e, avant = this.pos, d = (BLOC / FREQ) * (e.tempo / 15), retard = (s) => (s % 2 ? (e.swing - 50) / 50 : 0); this.pos += d;
    for (let s = Math.floor(avant) - 1; s <= Math.floor(this.pos) + 1; s++) { const p = s + retard(((s % 2) + 2) % 2); if (p > avant && p <= this.pos) this.pas(s); }
    if (e.tenir[0] > 0.02 && e.pistes[4]) { const k = e.tenir[0] > 0.8 ? 2 : 1; if (Math.floor(this.pos * k) !== Math.floor(avant * k)) this.frapper(1, 0.35 + 0.6 * e.tenir[0]); }
    this.tenues = this.tenues.filter((q) => { if (this.pos < q.fin) return true; this.pistes[q.i].X.lacher(q.i, q.n); return false; });
  }
  /** Un bloc : `G` et `D`, trente-deux trames chacun, à partir de `de`. */
  bloc(G, D, de = 0) {
    const e = this.e; if (e.joue) this.sequencer();
    const g = this.G ??= new Float64Array(BLOC), r = this.R ??= new Float64Array(BLOC); g.fill(0); r.fill(0);
    for (let i = 0; i < 5; i++) {
      const but = e.pistes[i] ? gain(e.volumes[i]) * [0.85, 0.78, 1.9, 0.95, 1][i] : 0, p = (e.panos[i] ?? 0) / 100, a = this.gains[i]; this.gains[i] += (but - a) * 0.12; const da = (this.gains[i] - a) / BLOC, pg = Math.min(1, 1 - p), pd = Math.min(1, 1 + p); let haut = 0;
      for (const s of i < 4 ? [this.pistes[i]] : this.futs) { const x = s.bloc(); for (let k = 0; k < BLOC; k++) { const v = (a + da * k) / 32768, y = x[k * 2] * v, z = x[k * 2 + 1] * v; g[k] += y * pg; r[k] += z * pd; const h = Math.abs(y); if (h > haut) haut = h; } }
      this.niveaux[i] = Math.max(haut, this.niveaux[i] * 0.985);
    }
    if (this.effet && !this.effet.bloc(g, r, this)) { this.effet = this.apres ?? null; this.apres = null; }
    this.live(g, r); for (let f = 0; f < 8; f++) this.ages[f] += BLOC;
    for (let k = 0; k < BLOC; k++) { const v = e.general * 0.92; G[de + k] = Math.tanh(g[k] * v); D[de + k] = Math.tanh(r[k] * v); }
    this.n += BLOC;
  }
  /** Les quatre doses du Live, et les huit effets tenus. */
  live(g, r) {
    const e = this.e, x = this.x ??= new Float64Array(12), but = [...e.live, ...e.tenir]; for (let i = 0; i < 12; i++) x[i] += (but[i] - x[i]) * (i < 4 ? 0.06 : 0.25);
    const [fil, ech, rev, dis] = x, gel = x[5], hache = x[6], bits = x[8 + 1], fla = x[8 + 2], gra = x[8 + 3], infini = x[7], pousse = 1 + 26 * dis * dis, juste = (1 / Math.tanh(0.5 * pousse)) * mel(0.5, 0.3, dis), croche = (FREQ * 15) / e.tempo, retard = Math.min(croche * 3, 2.1 * FREQ);
    if (fil > 0.004) this.filtre.regler(17000 * (110 / 17000) ** fil, 0.75 + 1.1 * fil); if (gel < 0.02) this.gel = null; else this.gel ??= { n: Math.round(croche * 2), i: 0 };
    for (let k = 0; k < BLOC; k++) {
      let a = g[k], b = r[k];
      if (dis > 0.004) { a = mel(a, Math.tanh(a * pousse) * juste, Math.min(1, dis * 4)); b = mel(b, Math.tanh(b * pousse) * juste, Math.min(1, dis * 4)); }
      if (bits > 0.01) { if (this.n + k >= (this.suite ?? 0)) { const q = 2 ** mel(9, 2.6, bits); this.tenu = [Math.round(a * q) / q, Math.round(b * q) / q]; this.suite = this.n + k + 1 + bits * 9; } a = mel(a, this.tenu[0], Math.min(1, bits * 5)); b = mel(b, this.tenu[1], Math.min(1, bits * 5)); }
      // la mémoire : ce que le gel fait durer, ce que les grains reprennent
      if (!this.gel) this.memoire.ecrire(a, b);
      if (this.gel) { const q = this.gel, n = q.n, i = q.i % n, f = Math.min(1, i / 200, (n - i) / 200); q.i++; const u = this.memoire.lire(0, n - i), w = this.memoire.lire(1, n - i); a = mel(a, u * f, Math.min(1, gel * 6)); b = mel(b, w * f, Math.min(1, gel * 6)); }
      if (gra > 0.01) { if (this.grains.length < 14 && this.hasard() < 0.0012) this.grains.push({ d: 1500 + this.hasard() * FREQ, s: this.hasard() < 0.4 ? 2 : 0, i: 0, n: 1600 + this.hasard() * 5200, p: this.hasard() }); let u = 0, w = 0; this.grains = this.grains.filter((q) => { const v = Math.sin((Math.PI * q.i) / q.n) ** 2, l = q.d + (q.s ? q.i * 2 : 0); u += this.memoire.lire(0, l) * v * (1.3 - q.p * 0.7); w += this.memoire.lire(1, l) * v * (0.6 + q.p * 0.7); return ++q.i < q.n; }); a = mel(a, u, gra * 0.9); b = mel(b, w, gra * 0.9); }
      if (fla > 0.01) { const l = 14 + 170 * (0.5 - 0.5 * Math.cos(((this.pos + (k / FREQ) * (e.tempo / 15)) / 16) * DEUX_PI)), u = this.peigne.lire(0, l), w = this.peigne.lire(1, l); this.peigne.ecrire(a + u * 0.72 * fla, b + w * 0.72 * fla); a = mel(a, (a + u) * 0.72, fla); b = mel(b, (b + w) * 0.72, fla); }
      if (hache > 0.01) { const q = hache > 0.8 ? 2 : 1, u = ((this.pos - ((BLOC - k) / FREQ) * (e.tempo / 15)) * q) % 1; this.coupe += ((u < 0.5 ? 1 : 1 - Math.min(1, hache * 1.3)) - this.coupe) * 0.02; a *= this.coupe; b *= this.coupe; }
      if (fil > 0.004) { this.filtre.passer(a, 0); a = this.filtre.b; this.filtre.passer(b, 1); b = this.filtre.b; }
      // l'écho croise les côtés ; tenu à l'infini, il ne s'éteint plus et prend la place du son
      const eg = this.echo.lire(0, retard), ed = this.echo.lire(1, retard), envoi = Math.max(ech * 0.75, Math.min(1, infini * 3)), retour = infini > 0.02 ? 0.985 : 0.5; this.basEcho[0] += (eg - this.basEcho[0]) * 0.45; this.basEcho[1] += (ed - this.basEcho[1]) * 0.45;
      this.echo.ecrire(a * envoi + Math.tanh(this.basEcho[1] * retour), b * envoi * 0.4 + Math.tanh(this.basEcho[0] * retour)); const direct = 1 - borne((infini - 0.6) / 0.4);
      this.salle.passer(a * rev * 0.55, b * rev * 0.55); g[k] = a * direct + eg * 0.85 + this.salle.g; r[k] = b * direct + ed * 0.85 + this.salle.d;
    }
  }
}
