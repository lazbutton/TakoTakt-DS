// TakoTakt Atelier, la batterie repensée : le son de la maquette jouable. Chaque frappe est rendue d'avance (synthe.js),
// puis posée à son heure sur l'horloge de la carte : ce qui est à l'écran suit ce qu'on entend, jamais l'inverse.

const Son = {
  ctx: null,
  muet: false,
  sonde: null,
  sorties: [],
  tampons: new Map(),
  voix: Array.from({ length: 8 }, () => []),
  file: [], // ce que l'écran montrera à son heure : { t, f, v, pas }
  pas: 0, // le prochain pas à poser, compté depuis le départ
  heure: 0,
  minuterie: null,
  roulis: new Map(), // les pads tenus

  ouvrir() {
    if (this.ctx) return this.ctx.resume();
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx = ctx;
    const gain = (v, vers) => {
      const g = ctx.createGain();
      g.gain.value = v;
      if (vers) g.connect(vers);
      return g;
    };
    const mur = ctx.createDynamicsCompressor();
    Object.assign(mur.threshold, { value: -5 });
    mur.knee.value = 4;
    mur.ratio.value = 18;
    mur.attack.value = 0.002;
    mur.release.value = 0.09;
    // La sonde lit ce qui sort ; « muet » coupe la sortie sans rien changer d'autre (les essais, la nuit).
    this.sonde = ctx.createAnalyser();
    this.sonde.fftSize = 2048;
    mur.connect(this.sonde);
    mur.connect(gain(this.muet ? 0 : 1, ctx.destination));
    this.maitre = gain(1.25, mur);
    // Le kit : la colle, puis le général.
    this.colle = ctx.createDynamicsCompressor();
    this.colle.knee.value = 8;
    this.colle.attack.value = 0.012;
    this.colle.release.value = 0.14;
    this.apresColle = gain(1, this.maitre);
    this.colle.connect(this.apresColle);
    this.kit = gain(1, this.colle);
    // La pièce : une réverbe courte, faite de bruit qui s'éteint.
    const piece = ctx.createConvolver();
    piece.buffer = this.traine(1.15, 3.2, 260, 7200);
    piece.connect(gain(0.55, this.kit));
    this.piece = piece;
    // Le grondement : la queue du kick dans une grande salle, gardée sous 95 Hz, salie, et qui s'efface sous chaque kick.
    this.grondement = gain(0, null);
    const salle = ctx.createConvolver();
    salle.buffer = this.traine(1.6, 2.2, 30, 900);
    const bas1 = ctx.createBiquadFilter();
    bas1.type = 'lowpass';
    bas1.frequency.value = 105;
    const bas2 = ctx.createBiquadFilter();
    bas2.type = 'lowpass';
    bas2.frequency.value = 120;
    const sale = ctx.createWaveShaper();
    sale.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * 3.2) / Math.tanh(3.2));
    this.effaceGrondement = gain(1, this.kit);
    this.grondement.connect(salle).connect(bas1).connect(bas2).connect(sale).connect(this.effaceGrondement);
    // La basse, que le kick pousse.
    this.basse = gain(0, this.maitre);
    this.pousse = gain(1, this.basse);
    this.sorties = FUTS.map((_, f) => {
      const niveau = gain(1, this.kit);
      const pano = ctx.createStereoPanner();
      pano.connect(niveau);
      const envoi = gain(0, piece);
      niveau.connect(envoi);
      if (f === 0) niveau.connect(this.grondement);
      return { niveau, pano, envoi };
    });
    this.accorder(true);
    return ctx.resume();
  },
  traine(duree, pente, bas, haut) {
    const { ctx } = this;
    const n = Math.floor(duree * ctx.sampleRate);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    const [kh, kb] = [1 - Math.exp((-2 * Math.PI * haut) / ctx.sampleRate), 1 - Math.exp((-2 * Math.PI * bas) / ctx.sampleRate)];
    for (let c = 0; c < 2; c++) {
      const x = b.getChannelData(c);
      const des = hasard(900 + c);
      let [h, l] = [0, 0];
      let e = 0;
      for (let i = 0; i < n; i++) {
        h += kh * (des() - h);
        l += kb * (h - l);
        x[i] = (h - l) * Math.pow(1 - i / n, pente) * Math.min(1, i / 200);
        e += x[i] * x[i];
      }
      const k = 1 / Math.sqrt(e);
      for (let i = 0; i < n; i++) x[i] *= k;
    }
    return b;
  },

  /** Donne à la carte ce que dit le document : niveaux, panos, envois, la colle, la basse. */
  accorder(net = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const aller = (p, v) => (net ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.012));
    E.doc.futs.forEach((d, f) => {
      const s = this.sorties[f];
      aller(s.niveau.gain, E.tait(f) ? 0 : Math.pow(10, d.niveau / 20));
      aller(s.pano.pan, borne(d.pano / 100, -1, 1));
      aller(s.envoi.gain, Math.pow(borne((d.off.space + E.doc.macros.space) / 100), 1.6) * 1.6);
    });
    aller(this.grondement.gain, Math.pow(E.doc.grondement / 100, 1.5) * 3.4);
    aller(this.basse.gain, E.doc.basse.muet ? 0 : 0.2);
    const colle = E.doc.colle ?? 20;
    aller(this.colle.threshold, -colle * 0.3);
    aller(this.colle.ratio, 1 + colle * 0.05);
    aller(this.apresColle.gain, Math.pow(10, (colle * 0.055) / 20));
  },
  /** Le son d'une frappe, à la fréquence de la carte. En lecture, un son qui vient de changer se calcule à part : la
   * frappe d'avant joue en attendant, et le rythme n'attend jamais un calcul. */
  tampon(f, h) {
    const son = E.son(f, h);
    const cle = JSON.stringify(son);
    const place = `${f} ${JSON.stringify([h?.k ?? null, h?.n ?? 0])}`;
    const b = this.tampons.get(cle);
    if (b) {
      this.derniers.set(place, b);
      return b;
    }
    if (this.minuterie !== null && this.derniers.has(place)) {
      this.aCalculer.set(place, { son, cle });
      this.calculer();
      return this.derniers.get(place);
    }
    const n = this.poserLeTampon(son, cle);
    this.derniers.set(place, n);
    return n;
  },
  derniers: new Map(),
  aCalculer: new Map(),
  calculer() {
    if (this.calcule || this.aCalculer.size === 0) return;
    this.calcule = setTimeout(() => {
      this.calcule = null;
      const [place, { son, cle }] = this.aCalculer.entries().next().value;
      this.aCalculer.delete(place);
      this.derniers.set(place, this.tampons.get(cle) ?? this.poserLeTampon(son, cle));
      this.calculer();
    }, 6);
  },
  poserLeTampon(son, cle) {
    const r = rendre(son, this.ctx.sampleRate);
    const b = this.ctx.createBuffer(r.d ? 2 : 1, r.g.length, this.ctx.sampleRate);
    b.copyToChannel(r.g, 0);
    if (r.d) b.copyToChannel(r.d, 1);
    if (this.tampons.size > 220) this.tampons.delete(this.tampons.keys().next().value);
    this.tampons.set(cle, b);
    return b;
  },
  /** Une frappe à l'heure t : elle éteint celle d'avant, et ce qu'elle étouffe. */
  frapper(f, v, t, h = null) {
    const { ctx } = this;
    if (E.tait(f)) return;
    for (const s of E.doc.futs.flatMap((d, g) => (g === f || (d.etouffe === f && !E.tait(f)) ? this.voix[g] : [])))
      if (s.t < t + 1e-4 && s.fin > t) {
        s.g.gain.setTargetAtTime(0, t, 0.0035);
        s.fin = t;
      }
    const b = this.tampon(f, h);
    const source = ctx.createBufferSource();
    source.buffer = b;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    source.connect(g).connect(this.sorties[f].pano);
    source.start(t);
    const s = { g, t, fin: t + b.duration };
    this.voix[f] = this.voix[f].filter((x) => x.fin > ctx.currentTime).concat(s);
    source.onended = () => g.disconnect();
    if (f === 0) {
      // Le kick pousse la basse et le grondement : ils plongent, puis reviennent en trois pas.
      const pas = E.msParPas / 1000;
      for (const [p, creux] of [[this.pousse.gain, 1 - E.doc.pousse / 100], [this.effaceGrondement.gain, 0.02]]) {
        p.cancelScheduledValues(t);
        p.setTargetAtTime(creux, t, 0.004);
        p.setTargetAtTime(1, t + pas * 1.1, pas * 0.75);
      }
    }
  },
  /** La basse : une note en contretemps, la fondamentale du morceau. */
  bassSe(p, t) {
    const q = p % 16;
    if (E.doc.basse.muet || q % 4 === 0) return;
    const { ctx } = this;
    const pas = E.msParPas / 1000;
    const hz = 43.654 * (q === 14 ? 1.189 : 1);
    const filtre = ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.Q.value = 9;
    filtre.frequency.setValueAtTime(q % 2 ? 420 : 900, t);
    filtre.frequency.exponentialRampToValueAtTime(130, t + pas * 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(q % 2 ? 0.6 : 0.95, t + 0.004);
    g.gain.setTargetAtTime(0, t + pas * 0.72, 0.012);
    filtre.connect(g).connect(this.pousse);
    for (const [ecart, type] of [[1, 'sawtooth'], [1.006, 'square']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz * ecart;
      o.connect(filtre);
      o.start(t);
      o.stop(t + pas * 1.1);
    }
  },

  async lire() {
    await this.ouvrir();
    this.pas = 0;
    this.heure = this.ctx.currentTime + 0.06;
    E.vue.joue = true;
    this.battre(true);
    this.avancer();
  },
  /** Le battement qui pose les frappes d'avance. Dans un fil à part : une page cachée ne le ralentit pas. */
  battre(oui) {
    if (this.fil === undefined) {
      try {
        this.fil = new Worker(URL.createObjectURL(new Blob(['let m; onmessage = (e) => { clearInterval(m); if (e.data) m = setInterval(() => postMessage(0), 22); }'], { type: 'text/javascript' })));
        this.fil.onmessage = () => this.minuterie !== null && this.avancer();
        this.fil.onerror = () => {
          this.fil = null;
          if (this.minuterie !== null) this.battre(true);
        };
      } catch {
        this.fil = null;
      }
    }
    if (typeof this.minuterie === 'number') clearInterval(this.minuterie);
    if (this.fil) this.fil.postMessage(oui);
    this.minuterie = !oui ? null : this.fil ? 'fil' : setInterval(() => this.avancer(), 22);
  },
  arreter() {
    this.battre(false);
    E.vue.joue = false;
    this.file = [];
    const t = this.ctx?.currentTime ?? 0;
    for (const l of this.voix) for (const s of l) if (s.t > t) s.g.gain.setValueAtTime(0, 0);
  },
  relanceA(p) {
    const m = Math.floor(p / 16);
    const { fill } = E.doc;
    return E.vue.relance || (fill > 0 && (m + 1) % fill === 0);
  },
  /** Pose tout ce qui sonne dans les 120 ms qui viennent. */
  avancer() {
    if (!this.ctx) return;
    const horizon = this.ctx.currentTime + 0.12;
    while (this.minuterie !== null && this.heure < horizon) {
      const pas = E.msParPas / 1000;
      const swing = this.pas % 2 === 1 ? ((2 * E.doc.swing) / 100 - 1) * pas : 0;
      const relance = this.relanceA(this.pas);
      const file = { t: this.heure + swing, pas: this.pas, relance, coups: [] };
      for (let f = 0; f < 8; f++) {
        const h = auPas(E.jeu, E.doc, f, this.pas, relance);
        if (!h || h.genre === 'retrait' || E.tait(f)) continue;
        if (h.c < 1 && Math.random() > h.c) continue;
        for (let k = 0; k < h.r; k++) {
          const t = this.heure + swing + h.t * pas + (k * pas) / h.r;
          const v = h.v * (h.gonfle ? 0.6 + (0.4 * (k + 1)) / h.r : 1);
          this.frapper(f, v, Math.max(t, this.ctx.currentTime), h);
          file.coups.push({ f, v, t });
        }
      }
      this.bassSe(this.pas, this.heure + swing);
      for (const [f, r] of this.roulis) this.rouler(f, r, pas);
      this.file.push(file);
      this.pas++;
      this.heure += pas;
    }
  },
  rouler(f, r, pas) {
    for (let k = 0; k < r.n; k++) {
      const t = this.heure + (k * pas) / r.n;
      if (t < r.depuis) continue;
      this.frapper(f, r.v, t);
      this.file.push({ t, pas: null, coups: [{ f, v: r.v, t }] });
    }
  },
  /** Un pad frappé à la main, tout de suite. */
  async jouer(f, v) {
    await this.ouvrir();
    const t = this.ctx.currentTime + 0.004;
    this.frapper(f, v, t);
    this.file.push({ t, pas: null, coups: [{ f, v, t }] });
  },
};
