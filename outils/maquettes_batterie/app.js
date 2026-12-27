// TakoTakt Atelier, la batterie repensée : la maquette jouable. Elle pose les zones, suit la souris et le clavier, et
// montre ce que la carte son joue. Tout geste sur le morceau s'annule.

const App = { Z: null, W: 1440, H: 900, echelle: 1, cache: {}, sale: true, avant: [], apres: [], geste: null, eclats: new Float32Array(8), niv: new Float32Array(8), pasVu: null, touches: new Map(), rappel: 0 };
const GUIDE_H = 50;
const $ = (id) => document.getElementById(id);

// --- Peindre : une zone n'est récrite que si elle a changé ------------------------------------------------------------

function poser(id, html) {
  if (App.cache[id] === html) return false;
  App.cache[id] = html;
  $(`z-${id}`).innerHTML = html;
  App.vifs = null;
  return true;
}
const LIGNES = ['l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'];
function peindre() {
  App.sale = false;
  const Z = disposer(App.W, App.H, E.vue);
  App.Z = Z;
  E.accorder();
  E.passe = App.avant.length;
  E.futur = App.apres.length;
  poser('barre', barre(E, Z));
  placer('centre', Z.centre);
  placer('son', Z.son, E.vue.mode === 'live');
  placer('pistes', Z.pistes);
  const live = E.vue.mode === 'live';
  $('dedans').style.cssText = abs(Z.px, Z.py, Z.iw, Z.ih);
  const la = live ? new Map([['kits', lesScenes(E, Z)]]) : new Map(zonesDuCentre(E, Z));
  for (const id of ['tete', ...LIGNES, 'num', 'loupe', 'kits', 'pied']) poser(id, la.get(id) ?? '');
  poser('son', live ? panneauDuLive(E, Z) : panneauDuSon(E, Z));
  poser('pistes', Z.tranches ? bandeEnTranches(E, Z) : bandeDesPistes(E, Z));
  poser('tiroir', E.vue.tiroir && !Z.tranches ? `<div style="position: absolute; left: 0; top: 0; width: ${Z.w}px; height: ${Z.h}px">${tiroirDuMixage(E, Z)}</div>` : '');
  const vu = !live && E.vue.ecran !== 'kits';
  $('colonne').style.cssText = `${abs(0, Z.yl - 2, Z.pw + 2, Z.hl + 4)}; border-radius: 8px; background: rgba(252, 252, 255, .07); pointer-events: none; will-change: transform; display: ${vu ? 'block' : 'none'}; visibility: hidden`;
  $('trait').style.cssText = `${abs(0, Z.yo, 2, Z.forme ? geometrieDeForme(E, Z).strip : Z.ho)}; border-radius: 1px; background: ${K.vert}; pointer-events: none; will-change: transform; display: ${vu ? 'block' : 'none'}; visibility: hidden`;
  App.numVu = null;
  Son.accorder();
  Guide.montrer();
}
const placer = (id, p, nue = false) => {
  const s = `${abs(p.x, p.y, p.w, p.h)}; border-radius: 14px; background: ${nue ? 'none' : K.facade}`;
  if ($(id).dataset.s !== s) {
    $(id).dataset.s = s;
    $(id).style.cssText = s;
  }
};
const salir = () => (App.sale = true);

/** Chaque image : ce que la carte joue maintenant. */
function image() {
  if (App.sale) peindre();
  const { Z } = App;
  const t = Son.ctx ? Son.ctx.currentTime - (Son.ctx.outputLatency || 0) : 0;
  let pas = null;
  while (Son.file.length > 0 && Son.file[0].t <= t) {
    const x = Son.file.shift();
    if (x.pas !== null) App.enCours = x;
    for (const c of x.coups) {
      App.eclats[c.f] = Math.max(App.eclats[c.f], 0.12 + 0.4 * c.v);
      App.niv[c.f] = Math.max(App.niv[c.f], c.v * Math.pow(10, Math.min(E.doc.futs[c.f].niveau, 0) / 40));
    }
  }
  if (E.vue.joue && App.enCours) pas = App.enCours.pas;
  if (App.vifs === null || App.vifs === undefined)
    App.vifs = { eclats: [...document.querySelectorAll('[data-eclat]')], niveaux: [...document.querySelectorAll('[data-niveau]')], avances: [...document.querySelectorAll('[data-avance]')], nums: [...document.querySelectorAll('[data-num]')], pads: [...document.querySelectorAll('[data-pad]')] };
  for (const e of App.vifs.eclats) e.style.opacity = App.eclats[+e.dataset.eclat].toFixed(2);
  for (const e of App.vifs.pads) e.style.opacity = App.eclats[+e.dataset.pad].toFixed(2);
  for (const e of App.vifs.niveaux) e.style.transform = `scaleX(${App.niv[+e.dataset.niveau].toFixed(3)})`;
  for (let f = 0; f < 8; f++) {
    App.eclats[f] *= 0.86;
    App.niv[f] *= 0.9;
  }
  const vu = E.vue.mode === 'compo' && E.vue.ecran !== 'kits';
  if (pas === null) {
    $('colonne').style.visibility = $('trait').style.visibility = 'hidden';
    if (App.numVu !== null) App.vifs.nums.forEach((n) => (n.style.color = +n.dataset.num % 4 === 0 ? K.second : K.discret));
    App.numVu = null;
    App.vifs.avances.forEach((a) => (a.style.transform = 'scaleX(0)'));
  } else {
    const dans = pas % NB_PAS;
    const frac = borne((t - App.enCours.t) / (E.msParPas / 1000));
    const position = `${Math.floor(pas / 16) + 1}.${(Math.floor(pas / 4) % 4) + 1}.${(pas % 4) + 1}`;
    if ($('position').textContent !== position) $('position').textContent = position;
    // Une mesure qui passe hors de vue ne fait pas tourner la page : on écrit là où l'on regarde.
    // Elle passe quand même, plus pâle : on sait où en est la mesure.
    const vrai = dans - E.vue.mesure * 16;
    const dedans = vrai >= 0 && vrai < 16 * Z.nm;
    const i = ((vrai % (16 * Z.nm)) + 16 * Z.nm) % (16 * Z.nm);
    $('colonne').style.visibility = $('trait').style.visibility = vu ? 'visible' : 'hidden';
    if (vu) {
      $('colonne').style.opacity = dedans ? 1 : 0.55;
      $('trait').style.opacity = dedans ? 1 : 0.4;
      $('colonne').style.transform = `translateX(${Z.x0 + Z.x(i) - 1}px)`;
      const x = Z.x0 + Z.x(i) + frac * (Z.x(i + 1) - Z.x(i));
      $('trait').style.transform = `translateX(${x.toFixed(1)}px)`;
    }
    if (App.numVu !== i) {
      App.vifs.nums.forEach((n) => (n.style.color = +n.dataset.num === i ? K.vert : +n.dataset.num % 4 === 0 ? K.second : K.discret));
      App.numVu = i;
    }
    const m = Math.floor(dans / 16);
    App.vifs.avances.forEach((a) => (a.style.transform = `scaleX(${+a.dataset.avance === m ? (((dans % 16) + frac) / 16).toFixed(3) : 0})`));
    // Une relance automatique se montre pendant qu'elle joue.
    const relance = App.enCours.relance && !E.vue.relance ? m : undefined;
    if (E.vue.relance_vue !== relance) {
      E.vue.relance_vue = relance;
      salir();
    }
    if (App.enCours.pas !== App.pasLive) {
      App.pasLive = App.enCours.pas;
      if (E.vue.mode === 'live') surLePas(App.enCours.pas);
    }
  }
  requestAnimationFrame(image);
}

// --- Annuler, refaire --------------------------------------------------------------------------------------------------

function retenir() {
  App.avant.push(JSON.stringify(E.doc));
  if (App.avant.length > 120) App.avant.shift();
  App.apres = [];
}
function revenir(de, vers) {
  if (de.length === 0) return;
  vers.push(JSON.stringify(E.doc));
  E.doc = JSON.parse(de.pop());
  E.vue.pas_tenu = null;
  salir();
}

// --- Les gestes ----------------------------------------------------------------------------------------------------------

const fut = () => E.doc.futs[E.vue.fut];
const choisir = (f) => {
  if (E.vue.fut !== f) E.vue.pas_tenu = null;
  E.vue.fut = f;
  E.vue.panneau = 'fut';
};
/** À l'arrêt, un réglage s'entend : une frappe, pas plus de sept par seconde. */
function entendre(f = E.vue.fut, h = null) {
  if (E.vue.joue) return;
  const t = performance.now();
  if (t - App.rappel < 140) return;
  App.rappel = t;
  Son.jouer(f, h?.v ?? 0.95);
}
const poserSon = (f, parts, xy) => Object.assign(E.doc.futs[f], { parts, xy, r: {} });
const prendreDuKit = (f, k) => {
  const s = SONS.kits[k].futs[f];
  poserSon(f, [[s, 1]], SONS.sons[s].xy);
  Object.assign(E.doc.futs[f].off, { ...RIEN, space: E.doc.futs[f].off.space });
};
const prendreLeKit = (k) => {
  E.doc.futs.forEach((d, f) => d.garde || prendreDuKit(f, k));
  E.doc.kit = k;
};
const hasardise = (f, force = 1) => {
  const d = E.doc.futs[f];
  if (typeof d.parts[0][0] !== 'string') {
    const xy = [borne(d.xy[0] + (Math.random() - 0.5) * 0.36 * force, 0.04, 0.96), borne(d.xy[1] + (Math.random() - 0.5) * 0.5 * force, 0.06, 0.94)];
    poserSon(f, autourDe(f, xy), xy);
  }
  const u = (a) => Math.round((Math.random() - 0.5) * a * force);
  Object.assign(d.off, { tone: borne(d.off.tone + u(50), -100, 100), drive: borne(d.off.drive + u(30), -40, 60), decay: borne(d.off.decay + (Math.random() - 0.5) * 0.9 * force, -2, 2), snap: borne(d.off.snap + u(30), -40, 50) });
};

/** Une glissière couchée : la valeur sous le doigt, de 0 à 1. */
const glisser = (ecrire, avant = retenir) => ({
  debut(i) {
    avant();
    this.bouge(i);
  },
  bouge(i) {
    ecrire(borne((i.x - i.r.x) / i.r.w), i);
    salir();
  },
});
const clic = (fn) => ({ debut: fn, clic: true });

/** Le pas sous la souris, dans une ligne ou la loupe : son rang parmi ceux qu'on voit. */
function pasSous(x) {
  const { Z } = App;
  for (let i = 16 * Z.nm - 1; i >= 0; i--) if (x >= Z.x(i) - PE / 2) return i;
  return 0;
}
const caseDe = (f, i) => (E.vue.mesure * 16 + i) % E.doc.futs[f].long;

const LANCE = { vel: (h, q, y) => (h.v = borne(Math.round(y * 100) / 100, 0, 1)), roll: (h, q) => (h.r = 1 + Math.round(3 * q)), chance: (h, q) => (h.c = borne(Math.round(q * 20) / 20, 0.05, 1)), timing: (h, q) => (h.t = Math.abs(q - 0.5) < 0.05 ? 0 : borne(Math.round((q - 0.5) * 100) / 100, -0.45, 0.45)), tune: (h, q) => (h.n = Math.round((q - 0.5) * 24)) };

const GESTES = {
  lire: clic(() => {
    if (E.vue.joue) Son.arreter();
    else Son.lire();
    salir();
  }),
  mode: clic((i) => {
    E.vue.mode = i.d.v === '1' ? 'live' : 'compo';
    salir();
  }),
  annuler: clic(() => revenir(App.avant, App.apres)),
  refaire: clic(() => revenir(App.apres, App.avant)),
  tempo: {
    debut(i) {
      retenir();
      i.v = E.doc.tempo;
    },
    bouge(i) {
      E.doc.tempo = borne(Math.round(i.v + (i.y0 - i.y) / 3), 60, 220);
      salir();
    },
  },
  energie: glisser((q) => (E.doc.energie = Math.abs(q - 0.5) < 0.03 ? 50 : Math.round(q * 100))),
  ecrire: clic(() => {
    retenir();
    E.doc.motif = E.jeu.map((m, f) => m.map((h) => {
      if (!h || h.genre === 'retrait') return null;
      const { genre, gonfle, ...reste } = h;
      return reste;
    }));
    E.doc.energie = 50;
    dire('Written into the pattern');
  }),
  relance: {
    debut() {
      E.vue.relance = true;
      salir();
    },
    fin() {
      E.vue.relance = false;
      salir();
    },
  },
  fill: clic((i) => {
    retenir();
    E.doc.fill = +i.d.v;
  }),
  idees: clic(() => {
    retenir();
    const l = E.doc.futs.map((d, f) => (d.muet ? null : idee(f, ++E.idees[f] + f)));
    l.forEach((x, f) => {
      if (!x) return;
      E.doc.motif[f] = x.motif;
      E.doc.futs[f].long = x.long;
    });
  }),
  idee: clic(() => {
    retenir();
    const x = idee(E.vue.fut, ++E.idees[E.vue.fut]);
    E.doc.motif[E.vue.fut] = x.motif;
    fut().long = x.long;
  }),
  vider: clic(() => {
    retenir();
    E.doc.motif = E.doc.motif.map(() => new Array(NB_PAS).fill(null));
    dire('Pattern cleared. ⌘Z brings it back');
  }),
  vider_fut: clic(() => {
    retenir();
    E.doc.motif[E.vue.fut] = new Array(NB_PAS).fill(null);
  }),
  kits: clic(() => {
    E.vue.ecran = E.vue.ecran === 'kits' ? 'lignes' : 'kits';
    E.vue.panneau = E.vue.ecran === 'kits' ? 'kit' : 'fut';
  }),
  forme: clic(() => {
    E.vue.ecran = E.vue.ecran === 'forme' ? 'lignes' : 'forme';
    E.vue.panneau = 'fut';
    E.vue.pas_tenu = null;
  }),
  fut: {
    debut(i) {
      const f = +i.d.f;
      choisir(f);
      i.f = f;
      const v = borne(1 - (0.55 * (i.y - i.r.y)) / i.r.h, 0.45, 1);
      Son.jouer(f, v);
      i.attente = setTimeout(() => Son.roulis.set(f, { n: 1, v: 0.85, depuis: Son.ctx?.currentTime ?? 0 }), 240);
      salir();
    },
    bouge(i) {
      const r = Son.roulis.get(i.f);
      if (r) r.n = [1, 2, 3, 4][Math.round(borne((i.x - i.x0) / 90) * 3)];
    },
    fin(i) {
      clearTimeout(i.attente);
      Son.roulis.delete(i.f);
    },
  },
  muet: clic((i) => {
    retenir();
    const d = E.doc.futs[+i.d.f];
    d.muet = !d.muet;
    if (d.muet) d.seul = false;
  }),
  seul: clic((i) => {
    retenir();
    const d = E.doc.futs[+i.d.f];
    d.seul = !d.seul;
  }),
  pas: {
    debut(i) {
      const f = +i.d.f;
      i.f = f;
      const k = pasSous(i.x - i.r.x);
      const p = caseDe(f, k);
      const m = E.doc.motif[f];
      choisir(f);
      if (i.maj || i.droit) {
        E.vue.pas_tenu = m[p] ? E.vue.mesure * 16 + k : null;
        i.rien = true;
        return salir();
      }
      retenir();
      E.vue.pas_tenu = null;
      i.pose = m[p] === null;
      i.vus = new Set();
      this.bouge(i);
      if (i.pose) entendre(f);
    },
    bouge(i) {
      if (i.rien) return;
      const p = caseDe(i.f, pasSous(i.x - i.r.x));
      if (i.vus.has(p)) return;
      i.vus.add(p);
      if (i.pose) E.doc.motif[i.f][p] ??= frappe(i.alt ? 0.45 : 1);
      else E.doc.motif[i.f][p] = null;
      salir();
    },
  },
  long: {
    debut(i) {
      retenir();
      choisir(+i.d.f);
      i.surface = rectDe(i.el.parentElement);
    },
    bouge(i) {
      const x = i.x - i.surface.x;
      const n = 16 * App.Z.nm;
      let k = 1;
      for (let q = 1; q <= n; q++) if (Math.abs(App.Z.x(q) - x) < Math.abs(App.Z.x(k) - x)) k = q;
      fut().long = Math.max(1, E.vue.mesure * 16 + k);
      salir();
    },
  },
  longueur: clic((i) => {
    retenir();
    const l = +i.d.v;
    const d = fut();
    const m = E.doc.motif[E.vue.fut];
    // Allonger redit ce qu'on entendait : rien ne change à l'oreille.
    for (let p = d.long; p < l; p++) m[p] = m[p % d.long] ? { ...m[p % d.long] } : null;
    d.long = l;
  }),
  niveau: glisser((q, i) => {
    choisir(+i.d.f);
    E.doc.futs[+i.d.f].niveau = Math.round(dbDe(1 - q) * 10) / 10;
  }),
  fader: {
    debut(i) {
      retenir();
      this.bouge(i);
    },
    bouge(i) {
      E.doc.futs[+i.d.f].niveau = Math.round(dbDe(borne((i.y - i.r.y - 8) / (i.r.h - 16))) * 10) / 10;
      salir();
    },
  },
  voie: clic((i) => (E.vue.voie = i.d.v)),
  onde: {
    debut(i) {
      const k = pasSous(i.x - i.r.x);
      const m = E.doc.motif[E.vue.fut];
      const p = caseDe(E.vue.fut, k);
      i.k0 = k;
      i.pose = m[p] === null;
      i.vus = -1;
      retenir();
      if (i.pose) {
        m[p] = frappe(0.85);
        E.vue.pas_tenu = null;
        if (E.vue.voie === 'vel') this.bouge(i);
        entendre(E.vue.fut, m[p]);
      }
      salir();
    },
    bouge(i) {
      if (!i.bouge && !i.pose && Math.hypot(i.x - i.x0, i.y - i.y0) < 4) return;
      i.bouge = true;
      const { Z } = App;
      const h = Z.forme ? i.r.h + 8 : i.r.h;
      const k = pasSous(i.x - i.r.x);
      const m = E.doc.motif[E.vue.fut];
      const y0 = (h - 14) / 2 + 1;
      const force = borne(Math.abs(y0 - (i.y - i.r.y)) / ((h - 14) / 2 - 4));
      const q = borne(1 - (i.y - i.r.y - 5) / (h - 24));
      const [a, b] = i.vus < 0 ? [k, k] : [Math.min(i.vus, k), Math.max(i.vus, k)];
      for (let c = a; c <= b; c++) {
        const p = caseDe(E.vue.fut, c);
        if (m[p]) LANCE[E.vue.voie](m[p], q, force);
      }
      i.vus = k;
      salir();
    },
    fin(i) {
      const m = E.doc.motif[E.vue.fut];
      // Tirée jusqu'à rien, une frappe s'en va.
      if (i.bouge && E.vue.voie === 'vel') m.forEach((h, p) => h && h.v < 0.05 && (m[p] = null));
      if (!i.bouge && !i.pose) {
        App.avant.pop();
        const p = E.vue.mesure * 16 + i.k0;
        E.vue.pas_tenu = E.vue.pas_tenu === p ? null : p;
        entendre(E.vue.fut, m[p % fut().long]);
      } else if (!E.vue.joue && E.vue.voie !== 'vel') entendre(E.vue.fut, m[caseDe(E.vue.fut, i.k0)]);
      salir();
    },
  },
  queue: {
    debut(i) {
      retenir();
      i.v = fut().off.decay;
      i.surface = rectDe(i.el.parentElement);
      const premiere = [...Array(16 * App.Z.nm).keys()].find((k) => E.doc.motif[E.vue.fut][caseDe(E.vue.fut, k)]);
      i.depart = i.surface.x + App.Z.x(premiere ?? 0);
      i.d0 = Math.max(10, i.x - i.depart);
    },
    bouge(i) {
      fut().off.decay = borne(Math.round((i.v + Math.log2(Math.max(5, i.x - i.depart) / i.d0)) * 100) / 100, -4, 4);
      salir();
    },
    fin() {
      entendre();
    },
  },
  mesure: clic((i) => {
    const n = App.Z.nm;
    E.vue.mesure = Math.min(4 - n, Math.floor(+i.d.v / n) * n);
    E.vue.pas_tenu = null;
  }),
  swing: glisser((q) => (E.doc.swing = Math.round(50 + 25 * q))),
  voir: clic((i) => {
    E.vue.voir = +i.d.v;
    E.vue.mesure = Math.min(E.vue.mesure, 4 - Math.min(+i.d.v, 4));
    const nm = disposer(App.W, App.H, E.vue).nm;
    if (nm < +i.d.v) dire(`${i.d.v} bars need a wider window`);
    E.vue.mesure = Math.floor(E.vue.mesure / nm) * nm;
  }),
  panneau: clic((i) => (E.vue.panneau = i.d.v)),
  voisin: clic((i) => {
    retenir();
    const f = E.vue.fut;
    const l = [...SONS_DE[f]].sort((a, b) => a.xy[0] - b.xy[0]);
    const x = fut().xy;
    let k = l.findIndex((s) => fut().parts.length === 1 && s.i === fut().parts[0][0]);
    if (k < 0) k = l.reduce((m, s, q) => (Math.hypot(s.xy[0] - x[0], s.xy[1] - x[1]) < Math.hypot(l[m].xy[0] - x[0], l[m].xy[1] - x[1]) ? q : m), 0) - (+i.d.v > 0 ? 1 : 0);
    const s = l[(k + +i.d.v + l.length) % l.length];
    poserSon(f, [[s.i, 1]], s.xy);
    entendre();
  }),
  carte: {
    debut(i) {
      retenir();
      this.bouge(i);
    },
    bouge(i) {
      const xy = [borne((i.x - i.r.x - 10) / (i.r.w - 20), 0.02, 0.98), borne(1 - (i.y - i.r.y - 10) / (i.r.h - 20), 0.04, 0.96)].map((u) => Math.round(u * 1000) / 1000);
      const f = E.vue.fut;
      // Tout près d'un son, on y est : il se prend tel quel.
      const pres = SONS_DE[f].find((s) => Math.hypot((s.xy[0] - xy[0]) * (i.r.w - 20), (s.xy[1] - xy[1]) * (i.r.h - 20)) < 7);
      poserSon(f, pres ? [[pres.i, 1]] : autourDe(f, xy), pres ? pres.xy : xy);
      entendre();
      salir();
    },
    fin() {
      entendre();
    },
  },
  varier: clic(() => {
    retenir();
    hasardise(E.vue.fut);
    entendre();
  }),
  varier_kit: clic(() => {
    retenir();
    E.doc.futs.forEach((d, f) => d.garde || hasardise(f, 0.8));
  }),
  garder: clic(() => dire(E.vue.panneau === 'kit' ? `${E.nomDuKit} kept in My kits` : `${E.nomDe(E.vue.fut)} kept in My sounds`)),
  kit_voisin: clic((i) => {
    retenir();
    prendreLeKit((E.doc.kit + +i.d.v + SONS.kits.length) % SONS.kits.length);
  }),
  kit: clic((i) => {
    retenir();
    prendreLeKit(+i.d.v);
  }),
  prendre: clic((i) => {
    retenir();
    prendreDuKit(+i.d.f, +i.d.v);
    choisir(+i.d.f);
    E.vue.panneau = 'kit';
    entendre(+i.d.f);
  }),
  garde: clic((i) => {
    retenir();
    const d = E.doc.futs[+i.d.f];
    d.garde = !d.garde;
  }),
  molette: {
    debut(i) {
      retenir();
      const id = i.d.m;
      const f = E.vue.fut;
      const h = E.vue.pas_tenu === null ? null : E.doc.motif[f][E.vue.pas_tenu % fut().long];
      i.h = h;
      i.id = id;
      i.base = h ? (id === 'tune' ? h.n : (h.k?.[id] ?? 0)) : fut().off[id];
      if (i.double) {
        ecrireMolette(i, 0);
        i.fige = true;
        salir();
      }
    },
    bouge(i) {
      if (i.fige) return;
      const dy = (i.y0 - i.y) * (i.maj ? 0.2 : 1) + (i.x - i.x0) * 0.25;
      ecrireMolette(i, i.id === 'tune' ? Math.round(i.base + dy / 7) : i.id === 'decay' ? Math.round((i.base + dy / 42) * 100) / 100 : Math.round(i.base + dy * (i.id === 'tone' ? 1.1 : 0.6)));
      entendre(E.vue.fut, i.h);
      salir();
    },
  },
  macro: {
    debut(i) {
      retenir();
      i.base = E.doc.macros[i.d.m];
      if (i.double) {
        E.doc.macros[i.d.m] = 0;
        i.fige = true;
        salir();
      }
    },
    bouge(i) {
      if (i.fige) return;
      const dy = i.y0 - i.y;
      const id = i.d.m;
      E.doc.macros[id] = id === 'tune' ? borne(Math.round(i.base + dy / 7), -12, 12) : id === 'decay' ? borne(Math.round((i.base + dy / 60) * 100) / 100, -2, 2) : id === 'tone' ? borne(Math.round(i.base + dy * 1.1), -100, 100) : borne(Math.round(i.base + dy * 0.6), 0, 100);
      salir();
    },
  },
  frappe: glisser((q, i) => {
    const h = E.doc.motif[E.vue.fut][E.vue.pas_tenu % fut().long];
    if (h) h[i.d.m] = Math.max(0.05, Math.round(q * 100) / 100);
  }),
  frappe_r: clic((i) => {
    retenir();
    const h = E.doc.motif[E.vue.fut][E.vue.pas_tenu % fut().long];
    if (h) h.r = +i.d.v;
  }),
  lacher: clic(() => (E.vue.pas_tenu = null)),
  doc: glisser((q, i) => (E.doc[i.d.m] = Math.round(q * 100))),
  pano: glisser((q) => (fut().pano = Math.abs(q - 0.5) < 0.04 ? 0 : Math.round((q - 0.5) * 200))),
  etouffe: clic((i) => {
    retenir();
    fut().etouffe = i.d.v === '' || +i.d.v === E.vue.fut ? null : +i.d.v;
  }),
  poignee: {
    debut(i) {
      retenir();
      i.v0 = { ...E.reglages(E.vue.fut) };
      i.surface = rectDe(i.el.parentElement);
      i.dx = i.x - (i.r.x + i.r.w / 2);
      i.dy = i.y - (i.r.y + i.r.h / 2);
      // Le dessin garde son échelle tant qu'on tire : la poignée reste sous le doigt.
      i.G = geometrieDeForme(E, App.Z);
      E.poignees(i.G, i.v0);
    },
    bouge(i) {
      tirerLaPoignee(i, borne(i.x - i.dx - i.surface.x, 0, i.surface.w), i.y - i.dy - i.surface.y);
      entendre();
      salir();
    },
    fin() {
      entendre();
    },
  },
  couche: glisser((q, i) => ecrireReglage(i.d.m === 'couleur' ? 'couleur.saturation' : `${i.d.m}.niveau`, Math.round(q * 100))),
  matiere: clic((i) => {
    retenir();
    const choix = { corps: 'onde', claque: 'sorte', bruit: 'sorte', couleur: 'genre' }[i.d.m];
    fut().r[`${i.d.m}.${choix}`] = +i.d.v;
    if (i.d.m === 'corps') fut().r['corps.actif'] = 1;
    entendre();
  }),
  basse: clic(() => {
    retenir();
    E.doc.basse.muet = !E.doc.basse.muet;
  }),
  mixage: clic(() => (E.vue.tiroir = !E.vue.tiroir)),
};

/** Écrit l'écart d'une molette, borné par ce que le son en laisse. Avec une frappe tenue, elle seule le prend. */
function ecrireMolette(i, valeur) {
  const d = fut();
  const id = i.id;
  let v = valeur;
  if (id === 'tune') v = borne(v, -12, 12);
  else if (id === 'tone') v = borne(v, -100, 100);
  else if (id === 'decay') v = borne(v, -4, 4);
  else if (id === 'space') v = i.h ? borne(v, -100, 100) : borne(v, 0, 100);
  else {
    const cle = { drive: 'couleur.saturation', noise: 'bruit.niveau', snap: 'claque.niveau', width: 'bruit.stereo' }[id];
    const nu = reglagesDe({ p: d.parts, o: { ...RIEN, ...(i.h ? { [id]: d.off[id] } : {}) }, r: d.r })[cle];
    v = borne(v, -nu, 100 - nu);
  }
  if (!i.h) d.off[id] = v;
  else if (id === 'tune') i.h.n = v;
  else {
    i.h.k = { ...(i.h.k ?? {}), [id]: v };
    if (v === 0) delete i.h.k[id];
    if (Object.keys(i.h.k).length === 0) i.h.k = null;
  }
}
/** Écrit un réglage de « Shape » : sa valeur vue, molettes comprises. */
function ecrireReglage(cle, valeur) {
  const d = fut();
  const nu = reglagesDe({ p: d.parts, o: RIEN, r: d.r })[cle];
  const vu = E.reglages(E.vue.fut)[cle];
  // L'écart que les molettes ajoutent reste le leur.
  const exp = SONS.sorte[cle] === 'exp';
  d.r[cle] = exp ? (valeur * nu) / Math.max(vu, 1e-6) : valeur - (vu - nu);
}
function tirerLaPoignee(i, x, y) {
  const { G } = i;
  const ms = G.ms(x);
  const h = G.h;
  const y0 = h / 2;
  if (i.d.m === 'corps') {
    const niveau = Math.min(1, gainDe(i.v0['corps.niveau']) / Math.max(E.couches(E.vue.fut).crete, 1e-6));
    const e = borne((y0 - y) / G.demi / niveau, 0.004, 0.92);
    const p = borne(Math.log(-Math.log10(e) / 3) / Math.log(0.18), 0.36, 2.8);
    ecrireReglage('corps.courbe', borne(Math.log2(p) / 0.015, -100, 100));
    ecrireReglage('corps.declin', borne(ms / 0.18, 20, 2600));
  } else if (i.d.m === 'souffle') {
    ecrireReglage('bruit.declin', borne(ms / 0.3, 5, 2600));
    ecrireReglage('bruit.niveau', borne(((y0 - y) / G.demi - 0.12) / 0.8, 0.02, 1) * 100);
  } else if (i.d.m === 'chute') ecrireReglage('corps.chute', borne(((h * 0.77 - y) / (h * 0.77 - 18)) * DEMI_TONS_MAX, 0, 48));
  else if (i.d.m === 'vitesse') ecrireReglage('corps.vitesse', borne(ms / 1.6, 1, 400));
  else if (i.d.m === 'note') fut().off.tune = borne(Math.round(((h * 0.77 - y) / 9)), -12, 12);
  else {
    const c = i.d.m;
    ecrireReglage(`${c}.niveau`, borne(((y - y0 - 16) / (h / 2 - 46)) * 100, 0, 100));
    ecrireReglage(c === 'claque' ? 'claque.duree' : 'bruit.declin', c === 'claque' ? borne(ms, 1, 400) : borne(ms / 0.5, 5, 2600));
    fut().r[`${c}.actif`] = 1;
  }
}

// --- La souris ------------------------------------------------------------------------------------------------------------

const pointDe = (e) => {
  const r = $('fenetre').getBoundingClientRect();
  return { x: (e.clientX - r.left) / App.echelle, y: (e.clientY - r.top) / App.echelle };
};
function rectDe(el) {
  const [f, r] = [$('fenetre').getBoundingClientRect(), el.getBoundingClientRect()];
  return { x: (r.left - f.left) / App.echelle, y: (r.top - f.top) / App.echelle, w: r.width / App.echelle, h: r.height / App.echelle };
}
function brancher() {
  const racine = $('fenetre');
  let dernier = { t: 0, cle: '' };
  racine.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-g]');
    if (!el) return;
    const g = GESTES[el.dataset.g];
    if (!g) return;
    e.preventDefault();
    const { x, y } = pointDe(e);
    const cle = `${el.dataset.g}.${el.dataset.m ?? ''}`;
    const double = performance.now() - dernier.t < 320 && dernier.cle === cle;
    dernier = { t: performance.now(), cle };
    const i = { el, d: { ...el.dataset }, x, y, x0: x, y0: y, r: rectDe(el), alt: e.altKey, maj: e.shiftKey, droit: e.button === 2, double };
    App.geste = { g, i, id: e.pointerId };
    g.debut(i);
    Guide.vu(el.dataset.g, i);
    salir();
  });
  addEventListener('pointermove', (e) => {
    if (App.geste) {
      const { g, i } = App.geste;
      Object.assign(i, pointDe(e), { maj: e.shiftKey });
      g.bouge?.(i);
      return;
    }
    const a = e.target.closest?.('[data-aide]')?.dataset.aide ?? '';
    if (a !== App.aide) {
      App.aide = a;
      if (!App.dit) $('aide').textContent = AIDES[a] ?? '';
    }
  });
  const lacher = () => {
    if (!App.geste) return;
    const { g, i } = App.geste;
    App.geste = null;
    g.fin?.(i);
    salir();
  };
  addEventListener('pointerup', lacher);
  addEventListener('pointercancel', lacher);
  racine.addEventListener('contextmenu', (e) => e.preventDefault());
  // Au clavier, un bouton atteint par Tab se presse par Entrée.
  racine.addEventListener('click', (e) => {
    const el = e.target.closest('[data-g]');
    if (e.detail === 0 && el && GESTES[el.dataset.g]?.clic) {
      GESTES[el.dataset.g].debut({ el, d: { ...el.dataset }, r: rectDe(el) });
      salir();
    }
  });
  racine.addEventListener('wheel', (e) => {
    const el = e.target.closest('[data-g]');
    if (!el || !['onde', 'molette'].includes(el.dataset.g)) return;
    e.preventDefault();
    App.roue = (App.roue ?? 0) - e.deltaY;
    if (Math.abs(App.roue) < 30) return;
    const s = Math.sign(App.roue);
    App.roue = 0;
    if (el.dataset.g === 'onde') {
      const h = E.doc.motif[E.vue.fut][caseDe(E.vue.fut, pasSous(pointDe(e).x - rectDe(el).x))];
      if (!h || borne(h.r + s, 1, 4) === h.r) return;
      retenir();
      h.r = borne(h.r + s, 1, 4);
    } else {
      retenir();
      const i = { id: el.dataset.m, h: null };
      ecrireMolette(i, fut().off[i.id] + s * (i.id === 'decay' ? 0.08 : i.id === 'tune' ? 1 : 3));
      entendre();
    }
    salir();
  }, { passive: false });

  const RANGEE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'];
  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input, textarea')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) GESTES.lire.debut();
      Guide.vu('lire');
    } else if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
      e.preventDefault();
      e.shiftKey ? revenir(App.apres, App.avant) : revenir(App.avant, App.apres);
    } else if (e.metaKey || e.ctrlKey || e.altKey) return;
    else if (e.code === 'Escape') {
      if (E.vue.tiroir) E.vue.tiroir = false;
      else if (E.vue.pas_tenu !== null) E.vue.pas_tenu = null;
      else if (E.vue.ecran !== 'lignes') (E.vue.ecran = 'lignes'), (E.vue.panneau = 'fut');
    } else if (e.code === 'Tab') return;
    else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
      choisir((E.vue.fut + (e.code === 'ArrowUp' ? 7 : 1)) % 8);
    } else if ((e.code === 'Backspace' || e.code === 'Delete') && E.vue.pas_tenu !== null) {
      retenir();
      E.doc.motif[E.vue.fut][E.vue.pas_tenu % fut().long] = null;
      E.vue.pas_tenu = null;
    } else {
      const f = RANGEE.indexOf(e.code);
      if (f < 0 || e.repeat) return;
      choisir(f);
      Son.jouer(f, e.shiftKey ? 0.5 : 0.95);
      Guide.vu('fut');
    }
    salir();
  });

  // Un son posé sur une ligne : elle le joue.
  const ligneSous = (e) => {
    const { y } = pointDe(e);
    const { Z } = App;
    const f = Math.floor((y - Z.centre.y - Z.py - Z.yl) / (Z.lh + Z.le));
    return f >= 0 && f < 8 ? f : E.vue.fut;
  };
  addEventListener('dragover', (e) => {
    e.preventDefault();
    if (App.Z && E.vue.mode === 'compo') montrerLeDepot(ligneSous(e));
  });
  addEventListener('dragleave', (e) => e.relatedTarget === null && montrerLeDepot(null));
  addEventListener('drop', async (e) => {
    e.preventDefault();
    montrerLeDepot(null);
    const x = e.dataTransfer?.files?.[0];
    if (!x) return;
    const f = ligneSous(e);
    try {
      await Son.ouvrir();
      const b = await Son.ctx.decodeAudioData(await x.arrayBuffer());
      const nom = `${x.name.replace(/\.[^.]+$/, '').slice(0, 22)}`;
      const n = Math.min(b.length, Math.floor(8 * b.sampleRate));
      const c = (k) => b.getChannelData(k).slice(0, n);
      const [g, d] = [c(0), b.numberOfChannels > 1 ? c(1) : null];
      let debut = g.findIndex((v) => Math.abs(v) > 0.004);
      if (debut < 0) debut = 0;
      FICHIERS.set(nom, { nom, g, d, fs: b.sampleRate, debut: debut / n, fin: 1 });
      retenir();
      Object.assign(E.doc.futs[f], { parts: [[nom, 1]], r: {} });
      Object.assign(E.doc.futs[f].off, { ...RIEN, space: E.doc.futs[f].off.space });
      choisir(f);
      E.vue.ecran = 'lignes';
      entendre(f);
      dire(`${nom} plays on ${FUTS[f]}`);
    } catch {
      dire('This file is not a sound I can read');
    }
    salir();
  });
}
function montrerLeDepot(f) {
  if (App.depot === f) return;
  App.depot = f;
  const { Z } = App;
  $('depot').style.display = f === null ? 'none' : 'flex';
  if (f !== null) {
    $('depot').style.top = `${Z.centre.y + Z.py + Z.ligne(f) - 3}px`;
    $('depot').style.left = `${Z.centre.x + Z.px - 3}px`;
    $('depot').style.width = `${Z.iw + 6}px`;
    $('depot').style.height = `${Z.lh + 6}px`;
    $('depot').textContent = `${FUTS[f]} plays this sound`;
  }
}

/** Un mot dans la ligne d'aide, le temps de le lire. */
function dire(t) {
  App.dit = t;
  $('aide').textContent = t;
  $('aide').style.color = K.blanc;
  clearTimeout(App.finDit);
  App.finDit = setTimeout(() => {
    App.dit = null;
    $('aide').style.color = K.legende;
    $('aide').textContent = AIDES[App.aide] ?? '';
  }, 2600);
}

const AIDES = {
  lire: 'Space plays and stops.', tempo: 'Drag up or down.', energie: 'Left: a lighter beat. Right: ghost hits and rolls. Middle: as written.', ecrire: 'Turns what you hear into real steps.',
  relance: 'Hold it: a fill plays until you let go.', idees: 'Another beat. Undo brings yours back.', vider: 'Empties the pattern.', kits: 'Eight kits by eight drums.',
  fut: 'Click: hear it, see it big. Hold while playing: it rolls.', muet: 'Mute.', seul: 'Only this drum.', pas: 'Click or sweep. Option: soft. Shift: hold one hit.', long: 'Drag: this drum loops on its own length.',
  niveau: 'Drag: its level in the kit.', voie: 'What you draw in the wave.', onde: 'Pull a hit up or down. Sweep to draw. Click: hold it. Wheel: rolls.', queue: 'Drag the tail: its decay.', forme: 'The hit, big, with handles.',
  idee: 'Another line for this drum.', vider_fut: 'Empties this line.', mesure: 'Shows this bar.', swing: 'Every other sixteenth, later.', voisin: 'The next sound of this family.', carte: 'Slide: every sound in between is playable.',
  varier: 'Another version of this sound.', garder: 'Into My sounds.', garde: 'Pinned: a new kit leaves it alone.', kit: 'Takes the whole kit, pinned drums aside.', prendre: 'Takes this drum only.', varier_kit: 'Another version of every drum.',
  m_tune: 'Drag up or down. Double-click: back to the sound’s own.', m_tone: 'Darker, brighter.', m_drive: 'Dirt.', m_noise: 'Breath, skin.', m_snap: 'The stick.', m_decay: 'Shorter, longer.', m_width: 'Mono to wide.', m_space: 'Into the room.',
  grondement: 'The kick’s tail in a big room, kept low.', pousse: 'How far the bass steps back.', pano: 'Left, right.', dessin: 'Pull the dots.', p_souffle: 'Sideways: length. Up: louder.', p_corps: 'Sideways: length. Up or down: its bend.', p_chute: 'How high the pitch starts.',
  p_vitesse: 'How fast it falls.', p_note: 'Its note, by semitones.', p_claque: 'Down: louder. Sideways: longer.', p_bruit: 'Down: louder. Sideways: longer.', basse: 'Bring the bass in to hear it duck.', lacher: 'The knobs go back to the whole drum.',
};

/** Où est, à l'écran, ce que montre une étape du guide : ses « n » premiers éléments, d'un seul cadre. */
function repereDe(g, n = 1) {
  const l = [...document.querySelectorAll(`#fenetre [data-g="${g}"]`)].slice(0, n).map(rectDe);
  if (l.length === 0) return null;
  const x = Math.min(...l.map((r) => r.x));
  const y = Math.min(...l.map((r) => r.y));
  return [x, y, Math.max(...l.map((r) => r.x + r.w)) - x, Math.max(...l.map((r) => r.y + r.h)) - y];
}

// --- Le guide, en français, sous la fenêtre : ce qu'il y a à essayer ----------------------------------------------------

const Guide = {
  n: 0,
  etapes: [
    ['Lance la boucle, ou appuie sur espace.', ['lire'], () => null],
    ['Touche un fût à gauche : tu l’entends, il s’affiche en grand dessous, et ses réglages viennent à droite.', ['fut'], (Z) => [Z.centre.x + Z.px, Z.centre.y + Z.py + Z.yl, Z.TL, Z.hl]],
    ['Dans la loupe, tire une frappe vers le haut ou le bas. Glisse de l’une à l’autre pour dessiner.', ['onde'], (Z) => [Z.centre.x + Z.px + Z.x0, Z.centre.y + Z.py + Z.yo, Z.gl, Z.ho]],
    ['Glisse sur la carte : tous les sons de ce fût, et tout ce qu’il y a entre deux.', ['carte'], (Z) => repereDe('carte')],
    ['Règle ce fût avec les huit molettes, ou tire la poignée blanche au bout de l’onde.', ['molette', 'queue'], (Z) => repereDe('molette', 8)],
    ['« Energy » : à gauche le rythme s’allège, à droite il se charge. Ton motif ne change pas.', ['energie'], (Z) => repereDe('energie')],
    ['Ouvre le kit, en haut à gauche : huit kits par huit fûts. Prends le kick de l’un, le charley d’un autre.', ['prendre', 'kit'], (Z) => repereDe('kits')],
    ['« Shape » : la frappe en grand. Tire les points.', ['poignee', 'couche', 'matiere'], (Z) => repereDe('forme')],
    ['Rends la basse (son M, en bas) : le kick la pousse. Puis passe en Live, en haut.', ['basse', 'mode'], () => repereDe('basse')],
    ['Et si tu as un WAV sous la main : pose-le sur une ligne, elle le joue.', ['rien'], () => null],
  ],
  montrer() {
    const { Z } = App;
    const [texte, , ou] = this.etapes[this.n];
    const h = `${this.n}`;
    if (App.cache.guide !== h) {
      App.cache.guide = h;
      $('guide-texte').textContent = texte;
      $('guide-points').innerHTML = this.etapes.map((_, i) => `<button type="button" data-n="${i}" aria-label="Étape ${i + 1}" aria-current="${i === this.n ? 'step' : 'false'}"></button>`).join('');
    }
    const p = E.vue.mode === 'compo' && E.vue.ecran === 'lignes' && this.n > 0 ? ou(Z) : null;
    const s = p ? `<div style="${abs(p[0], p[1], p[2], p[3])}">${coins(p[2], p[3], '', { m: 7, c: K.rose })}</div>` : '';
    if (App.cache.repere !== s) {
      App.cache.repere = s;
      $('repere').innerHTML = s;
    }
  },
  vu(g) {
    if (!this.etapes[this.n][1].includes(g)) return;
    clearTimeout(this.suite);
    const n = this.n;
    this.suite = setTimeout(() => {
      if (this.n === n && n < this.etapes.length - 1) this.aller(n + 1);
    }, n === 0 ? 900 : 3600);
  },
  aller(n) {
    this.n = (n + this.etapes.length) % this.etapes.length;
    clearTimeout(this.suite);
    salir();
  },
};

/** Les 64 formes des kits, une à la fois, entre deux images : les ouvrir ne fera pas hoqueter le son. */
function preparerLesKits() {
  const l = SONS.kits.flatMap((k) => k.futs);
  const taille = tailleDansLesKits(...caseDesKits(disposer(App.W, App.H, { ...E.vue, ecran: 'kits' })));
  const suivant = () => {
    const s = l.shift();
    if (s === undefined) return;
    traceDUsine(s, Math.round(taille[0]), Math.round(taille[1]));
    setTimeout(suivant, 28);
  };
  clearTimeout(App.kits);
  App.kits = setTimeout(suivant, 700);
}

// --- Le départ ------------------------------------------------------------------------------------------------------------

function mesurerLaFenetre() {
  const [w, h] = [innerWidth, innerHeight - GUIDE_H];
  App.W = Math.max(1180, w);
  App.H = Math.max(760, h);
  App.echelle = Math.min(w / App.W, h / App.H);
  if (App.echelle < 1) {
    // Une fenêtre trop petite : l'app garde sa taille minimale et se réduit d'un bloc.
    App.W = Math.max(1180, w / App.echelle);
    App.H = Math.max(760, h / App.echelle);
  }
  Object.assign($('fenetre').style, { width: `${App.W}px`, height: `${App.H}px`, transform: `scale(${App.echelle})` });
  preparerLesKits();
  salir();
}
function demarrer(garde) {
  if (garde?.doc) {
    E.doc = garde.doc;
    // Un sample ne survit pas à une nouvelle version de la page : sa ligne reprend le son de son kit.
    E.doc.futs.forEach((d, f) => typeof d.parts[0][0] === 'string' && prendreDuKit(f, E.doc.kit));
    Guide.n = garde.guide ?? 0;
  }
  $('guide').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.n) Guide.aller(+b.dataset.n);
    else Guide.aller(Guide.n + (b.id === 'guide-avant' ? -1 : 1));
  });
  brancher();
  addEventListener('resize', mesurerLaFenetre);
  mesurerLaFenetre();
  requestAnimationFrame(image);
}
