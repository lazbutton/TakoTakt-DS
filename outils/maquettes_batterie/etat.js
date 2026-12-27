// TakoTakt Atelier, la batterie repensée : l'état de la maquette, et ce que les écrans en lisent.

const E = {
  doc: morceau(),
  vue: {
    mode: 'compo', // compo, live
    ecran: 'lignes', // lignes, kits, forme
    fut: 0, // le fût touché en dernier : la loupe et le son le montrent
    voie: 'vel', // ce qu'on dessine dans la loupe
    mesure: 0,
    voir: null,
    panneau: 'fut', // fut, kit
    pas_tenu: null, // la frappe choisie, par son pas
    joue: false,
    pas: 0, // la lecture, pour les planches ; la maquette jouable la montre à part
    montre_pas: false,
    relance: false, // « Fill » tenu
    scene: 2,
    aide: '',
    duo: false,
    depose: null,
  },
  passe: 0,
  futur: 0,
  jeu: null,
  idees: [0, 0, 0, 0, 0, 0, 0, 0],

  get msParPas() {
    return 15000 / this.doc.tempo;
  },
  /** Le son du fût f, molettes du kit comprises ; h : une frappe, avec sa hauteur et ses verrous. */
  son(f, h = null) {
    const d = this.doc.futs[f];
    const m = this.doc.macros;
    const o = {};
    for (const id of HUIT) o[id] = Math.round((d.off[id] + m[id] + (h?.k?.[id] ?? 0) + (id === 'tune' ? (h?.n ?? 0) : 0)) * 1000) / 1000;
    return { p: d.parts, o, r: d.r };
  },
  /** Le même sans les molettes du kit : les petites formes ne se recalculent pas toutes quand on les tourne. */
  sonNu(f) {
    const d = this.doc.futs[f];
    return { p: d.parts, o: d.off, r: d.r };
  },
  reglages(f) {
    return reglagesDe(this.son(f));
  },
  estUnFichier(f) {
    return typeof this.doc.futs[f].parts[0][0] === 'string';
  },
  nomDe(f) {
    return nomDuSon(this.doc.futs[f].parts);
  },
  /** Le kit d'où vient ce fût, s'il en vient tel quel. */
  kitDe(f) {
    const { parts } = this.doc.futs[f];
    if (parts.length !== 1 || typeof parts[0][0] === 'string') return null;
    return SONS.sons[parts[0][0]].k;
  },
  /** Béton ; ou « Béton + 2 » quand deux fûts viennent d'ailleurs. */
  get nomDuKit() {
    const k = SONS.kits[this.doc.kit];
    const autres = this.doc.futs.filter((d, f) => !(d.parts.length === 1 && d.parts[0][0] === k.futs[f])).length;
    return autres === 0 ? k.nom : autres <= 3 ? `${k.nom} + ${autres}` : 'My mix';
  },
  /** Ce fût se tait-il : coupé, ou un autre écouté seul ? */
  tait(f) {
    const l = this.doc.futs;
    return l.some((d) => d.seul) ? !l[f].seul : l[f].muet;
  },
  relanceMontree(p) {
    return this.vue.relance || (this.vue.relance_vue !== undefined && Math.floor(p / 16) === this.vue.relance_vue);
  },
  /** Chaque couche du fût, seule, pour le grand dessin. */
  couches(f) {
    return couchesDe(this.son(f));
  },
  /** Où sont les poignées de la forme, et ce qu'elles disent. */
  poignees(G, v) {
    G.yNote = (dt) => G.h * 0.77 - (dt / DEMI_TONS_MAX) * (G.h * 0.77 - 18);
    const l = [];
    const c = TEINTES[G.f];
    const k = 1 / Math.max(this.couches(G.f).crete, 1e-6);
    const y0 = G.h / 2;
    if (v['corps.actif'] >= 0.5 && v['corps.niveau'] > 0) {
      const p = Math.pow(2, 0.015 * v['corps.courbe']);
      const e = Math.pow(10, -3 * Math.pow(0.18, p));
      l.push({ id: 'corps', nom: 'Length', dit: `${Math.round(v['corps.declin'])} ms`, x: G.x(0.18 * v['corps.declin']), y: y0 - e * Math.min(1, gainDe(v['corps.niveau']) * k) * G.demi, c: mel(c, K.blanc, 0.25), dy: -14 });
      l.push({ id: 'chute', nom: 'Drop', dit: `+${Math.round(v['corps.chute'])} st`, x: 15, y: G.yNote(v['corps.chute']), c: K.citron, curseur: 'ns-resize' });
      const chute = Math.pow(2, v['corps.chute'] / 12) - 1;
      const xv = G.x(1.6 * v['corps.vitesse']);
      l.push({ id: 'vitesse', nom: 'Fall', dit: `${Math.round(v['corps.vitesse'])} ms`, x: Math.max(xv, 34), y: G.yNote(12 * Math.log2(1 + chute * Math.exp(-1.6))), c: K.citron, curseur: 'ew-resize', dy: 9 });
      l.push({ id: 'note', nom: 'Note', dit: `${noteDe(v['corps.accord'])}  ${Math.round(v['corps.accord'])} Hz`, x: G.w - 16, y: G.yNote(0), c: K.citron, curseur: 'ns-resize', dy: -16 });
    }
    if (this.estUnFichier(G.f)) return l;
    // Sous l'axe, ce qui s'ajoute au son : plus bas, plus fort.
    const bas = (n) => y0 + 16 + (n / 100) * (G.h / 2 - 46);
    const claque = { id: 'claque', nom: 'Snap', dit: v['claque.niveau'] > 0 ? `${Math.round(v['claque.duree'])} ms` : 'off', x: Math.max(17, G.x(v['claque.duree'] + v['claque.retard'])), y: bas(v['claque.niveau']), c: K.blanc };
    if (l.length > 0) {
      const bruit = { id: 'bruit', nom: 'Noise', dit: v['bruit.niveau'] > 0 ? `${Math.round(v['bruit.declin'])} ms` : 'off', x: Math.max(17, G.x(0.5 * v['bruit.declin'])), y: bas(v['bruit.niveau']), c: K.discret };
      if (Math.abs(claque.x - bruit.x) < 92 && Math.abs(claque.y - bruit.y) < 22) bruit.x = Math.max(bruit.x, claque.x + 96);
      l.push(bruit);
    } else l.push({ id: 'souffle', nom: 'Length', dit: `${Math.round(v['bruit.declin'])} ms`, x: G.x(0.3 * v['bruit.declin']), y: y0 - G.demi * (0.12 + (0.8 * v['bruit.niveau']) / 100), c: mel(c, K.blanc, 0.25), dy: -14 });
    l.push(claque);
    return l;
  },
  /** À appeler quand le document a changé : ce que jouent les huit fûts. */
  accorder() {
    this.jeu = jouer(cleDuJeu(this.doc));
  },
};

const couchesDe = memo((son) => {
  const v = reglagesDe(son);
  const r = {};
  let crete = 0;
  for (const c of ['corps', 'claque', 'bruit']) {
    const la = v[`${c}.actif`] >= 0.5 && v[`${c}.niveau`] > 0 && typeof son.p[0][0] !== 'string';
    r[c] = la ? rendreCoup(v, FE, { seule: c }).g : null;
    if (r[c]) for (let i = 0; i < r[c].length; i++) crete = Math.max(crete, Math.abs(r[c][i]));
  }
  if (typeof son.p[0][0] === 'string') {
    r.corps = rendre(son, FE).g;
    crete = rendre(son, FE).crete;
  }
  return { ...r, crete };
}, 24);

E.accorder();
