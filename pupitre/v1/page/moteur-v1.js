// Ce que la V1 ajoute au moteur du site : des réglages qui glissent au lieu de sauter (une molette, un mouvement, un mélange
// de quatre sons), et une vraie chaîne d'effets par piste. Le reste est celui du site, tel quel.
const FRANCS = new Set([0, 1, 2, 7, 8, 24, 32, 36]); // des choix, des demi-tons, des voix : ils ne glissent pas
class MoteurV1 extends Moteur {
  constructor(module, morceau) { super(module, morceau); this.buts = []; this.la = []; this.dits = []; this.chaines = [[], [], [], [], []]; this.U = new Float64Array(BLOC); this.W = new Float64Array(BLOC); }
  regler({ patches, chaines, ...reste }) {
    super.regler(reste);
    patches?.forEach((p, i) => { if (!p) return; const neuf = !this.buts[i]; this.buts[i] = p; if (neuf) { this.la[i] = [...p]; this.dits[i] = p.map(() => -1); } });
    chaines?.forEach((l, i) => {
      const C = this.chaines[i];
      for (const q of l) { const la = C.find((c) => c.place === q.place && c.nom === q.nom && !c.part); if (la) la.regler(q.v); else { const n = new Insert(q.nom); n.place = q.place; n.regler(q.v); C.push(n); } }
      for (const c of C) if (!l.some((q) => q.place === c.place && q.nom === c.nom)) c.part = true;
      C.sort((a, b) => a.place - b.place);
    });
  }
  /** Chaque réglage va vers sa valeur en une douzaine de millisecondes. */
  glisser() {
    for (let i = 0; i < this.buts.length; i++) { const but = this.buts[i], la = this.la[i], dit = this.dits[i]; if (!but) continue;
      for (let id = 0; id < but.length; id++) { const d = but[id] - la[id]; if (d) la[id] = FRANCS.has(id) || Math.abs(d) < 0.3 ? but[id] : la[id] + d * 0.08; const x = Math.round(la[id]); if (x !== dit[id]) { dit[id] = x; this.pistes[i].X.regler(i, id, x); } } }
  }
  bloc(G, D, de = 0) {
    const e = this.e; if (e.joue) this.sequencer(); this.glisser();
    const g = (this.G ??= new Float64Array(BLOC)), r = (this.R ??= new Float64Array(BLOC)), { U, W } = this; g.fill(0); r.fill(0);
    for (let i = 0; i < 5; i++) {
      const but = e.pistes[i] ? gain(e.volumes[i]) * [0.85, 0.78, 1.9, 0.95, 1][i] : 0, p = (e.panos[i] ?? 0) / 100, a = this.gains[i]; this.gains[i] += (but - a) * 0.12; const da = (this.gains[i] - a) / BLOC, pg = Math.min(1, 1 - p), pd = Math.min(1, 1 + p); let haut = 0;
      U.fill(0); W.fill(0); for (const s of i < 4 ? [this.pistes[i]] : this.futs) { const x = s.bloc(); for (let k = 0; k < BLOC; k++) { U[k] += x[k * 2] / 32768; W[k] += x[k * 2 + 1] / 32768; } }
      const C = this.chaines[i]; for (let c = 0; c < C.length; c++) if (!C[c].bloc(U, W, this)) C.splice(c--, 1);
      for (let k = 0; k < BLOC; k++) { const v = a + da * k, y = U[k] * v, z = W[k] * v; g[k] += y * pg; r[k] += z * pd; const h = Math.abs(y); if (h > haut) haut = h; }
      this.niveaux[i] = Math.max(haut, this.niveaux[i] * 0.985);
    }
    this.live(g, r); for (let f = 0; f < 8; f++) this.ages[f] += BLOC;
    for (let k = 0; k < BLOC; k++) { const v = e.general * 0.92; G[de + k] = Math.tanh(g[k] * v); D[de + k] = Math.tanh(r[k] * v); }
    this.n += BLOC;
  }
}
