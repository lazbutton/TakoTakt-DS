// Ce que la V1 ajoute au moteur du site : des réglages qui glissent au lieu de sauter, une vraie chaîne d'effets par piste, un
// séquenceur qui joue les motifs de la page (chance, répétitions, décalage, conditions, relances), deux retours et un plafond.
const FRANCS = new Set([0, 1, 2, 7, 8, 24, 32, 36]); // des choix, des demi-tons, des voix : ils ne glissent pas
const DUREES = [4, 2, 4 / 3, 1, 0.5], CAS = [null, 'premier', 'pas premier', 'dernier', 'relance', 'sans relance', [1, 2], [2, 2], [1, 3], [2, 3], [3, 3], [1, 4], [2, 4], [3, 4], [4, 4]], reste = (a, b) => ((a % b) + b) % b;
/** Un hasard qui redit la même chose au même endroit du morceau. */
const tirage = (a, b, c) => { const q = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return q - Math.floor(q); };
/** MULTI : trois bandes, chacune baissée au-dessus d'un seuil et remontée au-dessous ; le vingt-sixième effet que l'app est en train d'écrire. */
EFFETS_SON.multi = { passer(x, [bas, milieu, haut, dose]) {
  const F = (this.F ??= [120, 2500].map((f) => { const q = new Filtre(); q.regler(f, 0.6); return q; })), N = (this.N ??= [-60, -60, -60]), g = [bas, milieu, haut], b = [F[0].passer(x[0], 0), F[0].passer(x[1], 1)], h = [x[0] - F[1].passer(x[0], 0), x[1] - F[1].passer(x[1], 1)], B = [b, [x[0] - b[0] - h[0], x[1] - b[1] - h[1]], h]; let u = 0, w = 0;
  for (let i = 0; i < 3; i++) { const e = 20 * Math.log10(Math.max(Math.abs(B[i][0]), Math.abs(B[i][1])) + 1e-6); N[i] += (e - N[i]) * (e > N[i] ? 0.003 : 0.0003); const r = N[i] > -24 ? (-24 - N[i]) * 0.83 : N[i] < -29 && N[i] > -60 ? Math.min(24, (-29 - N[i]) * 0.5) : 0, v = 10 ** ((r * (dose / 100) + g[i]) / 20); u += B[i][0] * v; w += B[i][1] * v; }
  x[0] = u; x[1] = w;
} };
class MoteurV1 extends Moteur {
  constructor(module, morceau) {
    super(module, morceau); this.buts = []; this.la = []; this.dits = []; this.chaines = [[], [], [], [], []]; for (const k of 'UWABPQ') this[k] = new Float64Array(BLOC); this.essais = []; this.doux = { larges: [1, 1, 1, 1, 1], e: [0, 0, 0, 0, 0], r: [0, 0, 0, 0, 0], bus: [0, 0] };
    this.file = []; this.jusqua = this.vu = -1; this.revoir = true; this.eveil = 0; this.ligneR = new Ligne(4.3); this.salleR = new Reverbe(); this.salleDite = ''; this.glue = new Insert('diable'); this.glue.regler([0, 1, 10, 0]);
  }
  regler({ patches, chaines, futs, retours, ...autres }) {
    const avant = this.dit; super.regler(autres); if (autres.motifs) { this.dit = JSON.stringify([autres.motifs, autres.accords, autres.swing, autres.relance, autres.tempo]); if (this.dit !== avant) this.revoir = true; } if (futs && JSON.stringify(futs) !== this.futsDits) { this.futsDits = JSON.stringify(futs); this.e.futs = futs; this.batterie(); }
    if (retours) { this.e.retours = retours; const q = JSON.stringify(retours[1]); if (q !== this.salleDite) { this.salleDite = q; const [type, taille, duree] = retours[1]; this.salleR.regler([0.35, 0.5, 0.8, 0.55, 1, 0.24][type] * mel(0.5, 1, taille / 100), duree, [0.5, 0.42, 0.38, 0.12, 0.45, 0.2][type]); } this.glue.regler(retours[2]); }
    patches?.forEach((p, i) => { if (!p) return; const neuf = !this.buts[i]; this.buts[i] = p; if (neuf) { this.la[i] = [...p]; this.dits[i] = p.map(() => -1); } });
    chaines?.forEach((l, i) => {
      const C = this.chaines[i]; for (const q of l) { if (!EFFETS_SON[q.nom]) continue; const la = C.find((c) => c.place === q.place && c.nom === q.nom && !c.part); if (la) la.regler(q.v); else { const n = new Insert(q.nom); n.place = q.place; n.regler(q.v); C.push(n); } }
      for (const c of C) if (!l.some((q) => q.place === c.place && q.nom === c.nom)) c.part = true; C.sort((a, b) => a.place - b.place);
    });
  }
  /** Les fûts : le modèle de leur kit, leur accord, leur déclin, leur timbre, leur niveau. */
  batterie() { const F = this.e.futs; if (!F) { super.batterie(); return; } FUTS.forEach(([q, f, m, a, d, t, v], i) => { const [kit, accord, declin, timbre, db] = F[i]; this.futs[q].X.fut(f, kit ? KITS[kit][i] : m, borne(a + accord * 1.6, 0, 127), borne(d + declin * 0.7, 0, 127), borne(t + timbre * 0.6, 0, 127), borne(v * gain(db), 0, 127)); }); }
  /** Chaque réglage va vers sa valeur en une douzaine de millisecondes. */
  glisser() {
    for (let i = 0; i < this.buts.length; i++) { const but = this.buts[i], la = this.la[i], dit = this.dits[i]; if (!but) continue;
      for (let id = 0; id < but.length; id++) { const d = but[id] - la[id]; if (d) la[id] = FRANCS.has(id) || Math.abs(d) < 0.3 ? but[id] : la[id] + d * 0.08; const x = Math.round(la[id]); if (x !== dit[id]) { dit[id] = x; this.pistes[i].X.regler(i, id, x); } } }
  }
  /** Une note qu'on veut juste entendre, même à l'arrêt. */
  entendre([i, L]) { for (const n of L) { this.pistes[i].X.jouer(i, n + (this.e.tons?.[i] ?? 0), 100); this.essais.push({ i, n: n + (this.e.tons?.[i] ?? 0), fin: this.n + FREQ * 0.45 }); } }
  accordA(p) { const A = this.e.accords, tout = A.reduce((s, a) => s + a.pas, 0); let q = reste(p, tout); for (const a of A) { if (q < a.pas) return a.notes; q -= a.pas; } return A[0].notes; }
  /** Ce coup-ci joue-t-il : sa chance, et sa condition au tour où l'on est ; `r` : une relance joue. */
  joueCeTour(c, cas, tour, s, i, r) { const C = CAS[cas ?? 0]; if (C === 'premier' ? reste(tour, 4) : C === 'pas premier' ? !reste(tour, 4) : C === 'dernier' ? reste(tour, 4) !== 3 : C === 'relance' ? !r : C === 'sans relance' ? r : C && reste(tour, C[1]) !== C[0] - 1) return false; return c >= 100 || tirage(s, i, 1) * 100 < c; }
  /** Tout ce qui sonne entre deux instants du morceau, en doubles croches : on ne cherche qu'une fois par pas, ou quand un motif change. */
  prevoir(debut, bout) {
    const e = this.e, F = (this.file = []), N = [0, 4, 8, 16][e.motifs[4].relance ?? 0], relance = (p) => e.relance > 0 || (N > 0 && reste(Math.floor(p / 16), N) === N - 1 && reste(p, 16) >= 8);
    for (let i = 0; i < 5; i++) {
      const m = e.motifs[i], f = DUREES[m.vite], a = debut / f, b = bout / f, sw = Math.min(50, m.swing - 50 + e.swing - 50) / 50, k1 = Math.floor(b) + 2, parMs = (e.tempo / 15000) / f;
      for (let s = Math.floor(a) - (m.strum ? 9 : 3); s <= k1; s++) {
        const q = reste(s, m.long), tour = Math.floor(s / m.long), balance = s % 2 ? sw : 0, tremble = (m.humain / 100) * (tirage(s, i, 3) - 0.5) * 0.35, R = relance(s * f);
        if (m.n) { for (let j = 0; j < m.n.length; j++) {
          const [p, n, l, force, c, r, dec, glisse, cas, elan, part] = m.n[j]; if (Math.floor(p) !== q || !this.joueCeTour(c, cas, tour, s * 7 + j, i, R)) continue; const la = s + (p - q) + (p === q ? balance : 0) + dec / 100 + tremble;
          for (let k = 0; k < r; k++) { const t = la + k / r, v = borne(force * (r > 1 ? 1 + (elan / 100) * (k / (r - 1) - 0.5) : 1)), L = i === 0 ? this.accordA(s * f) : [n]; L.forEach((h, z) => { const o = t + z * m.strum * parMs; if (o > a && o <= b) F.push({ p: o * f, i, n: h + m.tr, v: Math.round(v * 118), fin: (o + (k < r - 1 ? 0.8 / r : Math.max(0.1, l - k / r) * 0.94 * (part / 100)) + (glisse ? 0.4 : 0)) * f }); }); }
        } continue; }
        // la batterie : son énergie, ses relances
        const E = m.energie, sorte = e.relance || 1;
        for (let g = 0; g < 8; g++) {
          const h = m.rythme[g][q % 16], x = m.cases[`${g}-${q % 16}`] ?? {}; let force = h === '.' ? 0 : x.v ? x.v / 127 : +h / 9, r = x.r ?? 1;
          if (force && E < 0 && force < 0.75 && tirage(s, g, 5) < -E / 55) continue; if (!force && E > 8 && (g === 2 || g === 7) && tirage(s, g, 6) < (E - 8) / 70) force = 0.3; if (R) { if (sorte === 1 && g === 1) { force = 0.35 + 0.6 * ((q % 8) / 7); r = q % 8 > 5 ? 2 : 1; } else if (sorte === 2 && g === 5) { force = q % 3 ? 0.45 : 0.9; } else if (sorte === 3 && g === 0) { force = 0.9; r = q % 4 === 3 ? 3 : 1; } else if (sorte === 4 && g === 2) { force = 0.6; r = 3; } else if (g === 0 && sorte !== 3 && q % 16 >= 12) continue; }
          if (!force || !this.joueCeTour(x.c ?? 100, x.q, tour, s * 7 + g, 4, R)) continue; const la = s + balance + (x.d ?? 0) / 100 + tremble;
          for (let k = 0; k < r; k++) { const t = la + k / r; if (t > a && t <= b) F.push({ p: t * f, i, g, v: force * (1 + E / 130) * (r > 1 ? 1 + ((x.e ?? 0) / 100) * (k / (r - 1) - 0.5) : 1) }); }
        }
      }
    }
    F.sort((x, y) => x.p - y.p); this.jusqua = bout;
  }
  sequencer() {
    const e = this.e, avant = this.pos; this.pos += (BLOC / FREQ) * (e.tempo / 15); if (!e.motifs) return; if (this.revoir || this.pos > this.jusqua || avant < this.vu) { this.prevoir(avant, Math.floor(this.pos) + 1); this.revoir = false; } this.vu = avant; const sourd = e.tenir[4] > 0.02, F = this.file;
    while (F.length && F[0].p <= this.pos) { const q = F.shift(); if (!e.pistes[q.i] || (sourd && (q.i === 1 || q.g === 0))) continue; if (q.g !== undefined) { this.frapper(q.g, q.v); continue; } const n = q.n + (e.tons?.[q.i] ?? 0); this.pistes[q.i].X.jouer(q.i, n, q.v); this.tenues.push({ i: q.i, n, fin: q.fin }); }
    if (e.tenir[0] > 0.02 && e.pistes[4]) { const k = e.tenir[0] > 0.8 ? 2 : 1; if (Math.floor(this.pos * k) !== Math.floor(avant * k)) this.frapper(1, 0.35 + 0.6 * e.tenir[0]); }
  }
  finir() {
    if (this.tenues.length) this.tenues = this.tenues.filter((q) => { if (this.pos < q.fin && this.e.pistes[q.i] !== 0) return true; if (!this.tenues.some((o) => o !== q && o.i === q.i && o.n === q.n && o.fin > q.fin && this.pos < o.fin)) this.pistes[q.i].X.lacher(q.i, q.n); return false; });
    if (this.essais.length) this.essais = this.essais.filter((q) => { if (this.n < q.fin) return true; this.pistes[q.i].X.lacher(q.i, q.n); return false; });
  }
  bloc(G, D, de = 0) {
    const e = this.e, x = this.doux; if (e.joue) this.sequencer(); this.finir(); this.glisser();
    const g = (this.G ??= new Float64Array(BLOC)), r = (this.R ??= new Float64Array(BLOC)), { U, W, A, B, P, Q } = this; for (const t of [g, r, A, B, P, Q]) t.fill(0); const bus = e.bus ?? [0, 0]; for (let k = 0; k < 2; k++) x.bus[k] += (bus[k] - x.bus[k]) * 0.1;
    for (let i = 0; i < 5; i++) {
      const but = e.pistes[i] ? gain(e.volumes[i]) * [0.85, 0.78, 1.9, 0.95, 1][i] : 0, p = (e.panos[i] ?? 0) / 100, a = this.gains[i]; this.gains[i] += (but - a) * 0.12; const da = (this.gains[i] - a) / BLOC, pg = Math.min(1, 1 - p), pd = Math.min(1, 1 + p); let haut = 0;
      x.larges[i] += ((e.larges?.[i] ?? 100) / 100 - x.larges[i]) * 0.1; x.e[i] += ((e.envois?.[i]?.[0] ?? 0) / 100 - x.e[i]) * 0.1; x.r[i] += ((e.envois?.[i]?.[1] ?? 0) / 100 - x.r[i]) * 0.1; const L = x.larges[i], eo = x.e[i], re = x.r[i] + (i === 4 ? x.bus[1] * 0.7 : 0), dur = i === 4 ? 1 + 9 * x.bus[0] : 1;
      U.fill(0); W.fill(0); for (const s of i < 4 ? [this.pistes[i]] : this.futs) { const z = s.bloc(); for (let k = 0; k < BLOC; k++) { U[k] += z[k * 2] / 32768; W[k] += z[k * 2 + 1] / 32768; } }
      if (dur > 1.02) for (let k = 0; k < BLOC; k++) { U[k] = Math.tanh(U[k] * dur) / dur ** 0.55; W[k] = Math.tanh(W[k] * dur) / dur ** 0.55; }
      const C = this.chaines[i]; for (let c = 0; c < C.length; c++) if (!C[c].bloc(U, W, this)) C.splice(c--, 1);
      for (let k = 0; k < BLOC; k++) { const v = a + da * k, m = (U[k] + W[k]) * 0.5, s = (U[k] - W[k]) * 0.5 * L, y = (m + s) * v * pg, z = (m - s) * v * pd; g[k] += y; r[k] += z; if (eo + re > 1e-4) { A[k] += y * eo; B[k] += z * eo; P[k] += y * re; Q[k] += z * re; } const h = Math.abs(y); if (h > haut) haut = h; }
      this.niveaux[i] = Math.max(haut, this.niveaux[i] * 0.985);
    }
    // les retours dorment quand plus rien ne leur arrive, leur dernière queue passée
    for (let i = 0; i < 5; i++) if (x.e[i] + x.r[i] + x.bus[1] > 1e-4) this.eveil = this.n + 30 * FREQ; if (this.n < this.eveil) this.revenir(g, r); if (e.retours && e.retours[2][1] > 1) this.glue.bloc(g, r, this);
    this.live(g, r); for (let f = 0; f < 8; f++) this.ages[f] += BLOC; const [db, haut] = e.sortie ?? [0, 0], l = 10 ** (haut / 20), v = (e.general * 0.92 * gain(db)) / l;
    for (let k = 0; k < BLOC; k++) { G[de + k] = Math.tanh(g[k] * v) * l; D[de + k] = Math.tanh(r[k] * v) * l; } this.n += BLOC;
  }
  /** Les deux retours : l'écho, qui croise les côtés, et la salle ; chacun à son volume. */
  revenir(g, r) {
    const { A, B, P, Q } = this, R = this.e.retours; if (!R) return; const [ms, retour, derive] = R[0], [, , ve, vr] = this.e.sortie ?? [0, 0, 0, 0], ge = gain(ve) * 1.1, gr = gain(vr) * 1.3; this.msR = (this.msR ?? ms) + (ms - (this.msR ?? ms)) * 0.02;
    for (let k = 0; k < BLOC; k++) { this.pr = (this.pr ?? 0) + 0.55 / FREQ; const n = ((this.msR * FREQ) / 1000) * (1 + 0.012 * (derive / 100) * Math.sin(this.pr * DEUX_PI)), a = this.ligneR.lire(0, n), b = this.ligneR.lire(1, n), q = (retour / 100) * 0.93; this.ligneR.ecrire((A[k] + B[k]) * 0.5 + b * q, a * q); this.salleR.passer(P[k] * 0.45, Q[k] * 0.45); g[k] += a * ge + this.salleR.g * gr; r[k] += b * ge + this.salleR.d * gr; }
  }
}
