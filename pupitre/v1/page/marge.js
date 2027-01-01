'use strict';
// À ENLEVER POUR LA VRAIE VERSION : la fenêtre du prototype en carton mange les bords de l'écran. Cette toile rentre l'image de
// quelques points sur les quatre côtés, du noir autour. Les dessins rapetissent ; les petites lettres gardent leur taille, nettes, et les
// grandes se tassent un peu en hauteur, pour ne pas toucher leur libellé. À zéro, c'est la toile d'origine, au point près. Pour s'en défaire : LISEZMOI.md, « La marge du prototype ».
class ToileRentree extends M.toile.Toile {
  constructor() { super(); this.marge = 0; this.ancre = null; }
  /** Les points, rangés comme sur la dalle : un dessin qui y touche lui-même tombe au bon endroit. */
  get p() { return this.dedans || !this.marge ? this.vrais : this.vus; }
  set p(t) {
    this.vrais = t; const la = (k) => { const i = +k, x = i % L_DALLE, y = Math.floor(i / L_DALLE); return Math.round(this.y(y)) * L_DALLE + Math.round(this.x(x)); };
    this.vus = new Proxy(t, { get: (o, k) => (typeof k === 'string' && /^\d+$/.test(k) ? o[la(k)] : typeof o[k] === 'function' ? o[k].bind(o) : o[k]), set: (o, k, v) => { o[/^\d+$/.test(k) ? la(k) : k] = v; return true; } });
  }
  x(x) { return this.ancre ? x + this.ancre[0] : this.marge + (x * (127 - 2 * this.marge)) / 127; }
  y(y) { return this.ancre && this.ancre[1] !== null ? y + this.ancre[1] : this.marge + (y * (63 - 2 * this.marge)) / 63; }
  /** Un mot s'écrit d'un bloc, autour de son milieu. */
  ancrer(x, y, l, h) { const m = this.marge, X = x + (l - 1) / 2, Y = y + (h - 1) / 2, dx = Math.round(this.x(X) - X), dy = Math.round(this.y(Y) - Y); this.ancre = [Math.max(m - x, Math.min(127 - m - (x + l - 1), dx)), h > 5 ? null : Math.max(m - y, Math.min(63 - m - (y + h - 1), dy))]; }
  /** Un point posé sur la grille y reste : les droites restent nettes. */
  place([x, y]) { const X = this.x(x), Y = this.y(y); return [Number.isInteger(x) ? Math.round(X) : X, Number.isInteger(y) ? Math.round(Y) : Y]; }
  faire(f) { const la = this.dedans; this.dedans = true; try { return f(); } finally { this.dedans = la; } }
  pt(x, y, n, a) { if (!this.marge || this.dedans) return super.pt(x, y, n, a); return this.faire(() => super.pt(Math.round(this.x(Math.round(x))), Math.round(this.y(Math.round(y))), n, a)); }
  trait(P, n = 15, o) { if (!this.marge || this.dedans) return super.trait(P, n, o); const kx = 127 / (127 - 2 * this.marge), ky = 63 / (63 - 2 * this.marge), a = this.ancre, g = typeof n === 'function' ? (u, x, y) => (a ? n(u, x - a[0], a[1] === null ? (y - this.marge) * ky : y - a[1]) : n(u, (x - this.marge) * kx, (y - this.marge) * ky)) : n; return this.faire(() => super.trait(P.map((q) => this.place(q)), g, o)); }
  cacher(P) { if (!this.marge || this.dedans) return super.cacher(P); return this.faire(() => super.cacher(P.map((q) => this.place(q)))); }
  fenetre(x0 = 0, y0 = 0, x1 = 127, y1 = 63) { const m = this.marge; return m && !this.dedans ? super.fenetre(...this.place([x0, y0]).map(Math.round), ...this.place([x1, y1]).map(Math.round)) : super.fenetre(x0, y0, x1, y1); }
  effacer() { this.ancre = null; return this.faire(() => { super.effacer(); const m = this.marge ?? 0; return super.fenetre(m, m, 127 - m, 63 - m); }); }
  voile(k) { return this.faire(() => super.voile(k)); } gris() { return this.faire(() => super.gris()); }
}
const L_DALLE = 128, MARGE_DU_PROTOTYPE = 4;
