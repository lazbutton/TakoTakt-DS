// TakoTakt Atelier, la batterie repensée : ce que joue la maquette. Un kit, ses huit fûts, 64 pas ; la carte des sons ;
// l'énergie et les relances, qui changent ce qu'on entend sans rien réécrire. Des fonctions pures, sans écran.

const PAS_MESURE = 16;
const NB_PAS = 64;

// --- Un son : un mélange des sons d'usine, et ce qu'on y a changé --------------------------------------------------

const memo = (fn, max = 400) => {
  const m = new Map();
  return (...a) => {
    const cle = JSON.stringify(a);
    if (m.has(cle)) return m.get(cle);
    const r = fn(...a);
    if (m.size > max) m.delete(m.keys().next().value);
    m.set(cle, r);
    return r;
  };
};

const SONS_DE = Array.from({ length: 8 }, (_, f) => SONS.sons.map((s, i) => ({ ...s, i })).filter((s) => s.f === f));

/** Les réglages d'un mélange de sons : [[rang du son, poids]…]. Une fréquence et une durée se mélangent en rapport, un
 * choix (la sorte d'onde, de bruit) est celui du son le plus proche. */
function melanger(parts) {
  const v = {};
  const total = parts.reduce((s, [, p]) => s + p, 0) || 1;
  const fort = parts.reduce((a, b) => (b[1] > a[1] ? b : a));
  for (const id of Object.keys(SONS.defauts)) {
    const de = (i) => SONS.sons[i].r[id] ?? SONS.defauts[id];
    if (SONS.sorte[id] === 'choix') v[id] = de(fort[0]);
    else if (SONS.sorte[id] === 'exp') v[id] = Math.exp(parts.reduce((s, [i, p]) => s + (p / total) * Math.log(Math.max(de(i), 0.1)), 0));
    else v[id] = parts.reduce((s, [i, p]) => s + (p / total) * de(i), 0);
  }
  return v;
}

/** Les sons qu'on entend à cette place de la carte : les trois plus proches, chacun d'autant plus qu'il l'est. Le
 * quatrième dit où s'arrête leur cercle : passer d'un voisin à l'autre ne saute jamais. */
function autourDe(f, [x, y]) {
  const l = SONS_DE[f].map((s) => ({ i: s.i, d: Math.hypot(s.xy[0] - x, 0.55 * (s.xy[1] - y)) })).sort((a, b) => a.d - b.d);
  if (l[0].d < 0.012) return [[l[0].i, 1]];
  const R = l[3].d;
  const p = l.slice(0, 3).map(({ i, d }) => [i, Math.pow(Math.max(0, 1 / d - 1 / R), 2)]);
  const s = p.reduce((a, [, w]) => a + w, 0) || 1;
  return p.map(([i, w]) => [i, Math.round((w / s) * 1000) / 1000]).filter(([, w]) => w > 0.02);
}

const HUIT = ['tune', 'tone', 'drive', 'noise', 'snap', 'decay', 'width', 'space'];
const NOMS_HUIT = { tune: 'Tune', tone: 'Tone', drive: 'Drive', noise: 'Noise', snap: 'Snap', decay: 'Decay', width: 'Width', space: 'Space' };
const RIEN = { tune: 0, tone: 0, drive: 0, noise: 0, snap: 0, decay: 0, width: 0, space: 0 };

/** La couche qui fait la durée de ce son : son corps, sinon son bruit. */
const aUnCorps = (v) => v['corps.actif'] >= 0.5 && v['corps.niveau'] > 20 && v['corps.accord'] < 1200;
const declinDe = (v) => (aUnCorps(v) ? v['corps.declin'] : Math.max(v['bruit.declin'], 5));

/** Les réglages d'un son : { p : son mélange, o : l'écart de chacune des huit molettes, r : ce que « Shape » y a changé }.
 * À 0, une molette ne change rien : Tune compte en demi-tons, Decay en octaves de temps, les autres en points. */
const reglagesDe = memo(({ p, o: off, r }) => {
  const v = typeof p[0][0] === 'string' ? { ...SONS.defauts, 'corps.actif': 0, 'bruit.declin': 400 } : melanger(p);
  Object.assign(v, r);
  const t = Math.pow(2, off.tune / 12);
  v['corps.accord'] = borne(v['corps.accord'] * t, 20, 2000);
  v['bruit.accord'] = borne(v['bruit.accord'] + off.tune, -24, 24);
  v['claque.hauteur'] = borne(v['claque.hauteur'] * Math.pow(t, 0.5), 100, 16000);
  if (!aUnCorps(v)) v['bruit.coupure'] = borne(v['bruit.coupure'] * Math.pow(t, 0.6), 60, 18000);
  if (off.tone) {
    const k = off.tone / 100;
    v['bruit.coupure'] = borne(v['bruit.coupure'] * Math.pow(2, 1.4 * k), 60, 18000);
    v['claque.hauteur'] = borne(v['claque.hauteur'] * Math.pow(2, 1.2 * k), 100, 16000);
    v['couleur.aigus'] = borne(v['couleur.aigus'] + 12 * k, -18, 18);
    v['couleur.graves'] = borne(v['couleur.graves'] - 4 * k, -18, 18);
  }
  v['couleur.saturation'] = borne(v['couleur.saturation'] + off.drive, 0, 100);
  v['bruit.niveau'] = borne(v['bruit.niveau'] + off.noise, 0, 100);
  v['claque.niveau'] = borne(v['claque.niveau'] + off.snap, 0, 100);
  const d = Math.pow(2, off.decay);
  v['corps.declin'] = borne(v['corps.declin'] * d, 8, 2600);
  v['bruit.declin'] = borne(v['bruit.declin'] * d, 5, 2600);
  v['claque.duree'] = borne(v['claque.duree'] * Math.pow(d, 0.5), 1, 400);
  v['bruit.stereo'] = borne(v['bruit.stereo'] + off.width, 0, 100);
  return v;
});

/** L'énergie visée : celle qu'auraient en moyenne les sons du mélange, pour qu'aucune place de la carte ne saute. */
const energieDe = (parts) => {
  const s = parts.reduce((a, [, q]) => a + q, 0) || 1;
  return Math.exp(parts.reduce((a, [i, q]) => a + (q / s) * Math.log(SONS.sons[i].e), 0));
};
/** L'énergie du même son, molettes au repos et sans « Shape ». */
const energieNue = memo((p, fs) => mesurerCoup(rendreCoup(reglagesDe({ p, o: RIEN, r: {} }), fs), fs).energie);

// Les samples posés sur une ligne : leurs échantillons, par leur nom. Le document n'en garde que le nom.
const FICHIERS = new Map();

/** Le son rendu, prêt à jouer et à dessiner. Un son d'usine tel quel garde son niveau exact ; un mélange prend celui de
 * ses voisins ; une molette change le timbre plus que le volume. */
const rendre = memo((s, fs) => {
  const fichier = typeof s.p[0][0] === 'string';
  const v = reglagesDe(s);
  const x = fichier ? rendreFichier(FICHIERS.get(s.p[0][0]), s.o, v, fs) : rendreCoup(v, fs);
  const m = mesurerCoup(x, fs);
  let gain = 1;
  if (!fichier) {
    const nue = energieNue(s.p, fs);
    if (s.p.length > 1) gain = Math.sqrt(energieDe(s.p) / Math.max(nue, 1e-9));
    const memeDuree = s.o.decay === 0 && s.r['corps.declin'] === undefined && s.r['bruit.declin'] === undefined;
    if (memeDuree) gain *= Math.pow(nue / Math.max(m.energie, 1e-9), 0.35);
  }
  gain = Math.min(gain, 0.95 / Math.max(m.crete, 1e-6));
  if (gain !== 1) for (const c of [x.g, x.d]) if (c) for (let i = 0; i < c.length; i++) c[i] *= gain;
  return { ...x, fs, crete: m.crete * gain, duree: m.duree };
}, 160);

/** Un sample mené par les mêmes huit molettes : Tune le lit plus ou moins vite, Tone le penche, Drive le sature, Noise lui
 * ajoute du souffle, Snap avance son attaque, Decay le raccourcit, Width l'élargit. */
function rendreFichier(f, off, v, fs) {
  const pas = Math.pow(2, off.tune / 12) * (f.fs / fs);
  const [a, b] = [Math.floor(f.debut * f.g.length), Math.ceil(f.fin * f.g.length)];
  const plein = Math.floor((b - a) / pas);
  const declin = off.decay >= 0 ? Infinity : (plein / fs) * Math.pow(2, off.decay * 1.4);
  const n = Math.max(64, Math.min(plein, Math.ceil(Math.min(declin * 1.3, 3) * fs)));
  const des = hasard(5);
  const kp = 1 - Math.exp((-2 * Math.PI * 900) / fs);
  const t = off.tone / 100;
  const pousse = 1 + 12 * Math.pow(off.drive / 100, 2);
  const lire = (x) => {
    const y = new Float32Array(n);
    let bas = 0;
    for (let i = 0; i < n; i++) {
      const u = a + i * pas;
      const k = Math.floor(u);
      let s = (x[k] ?? 0) + ((x[k + 1] ?? 0) - (x[k] ?? 0)) * (u - k);
      bas += kp * (s - bas);
      s = t >= 0 ? s + t * 1.4 * (s - bas) : bas + (1 + t) * (s - bas);
      const e = declin === Infinity ? 1 : Math.exp((-6.9 * i) / fs / declin);
      s += (off.noise / 100) * 0.25 * des() * Math.exp((-9 * i) / fs);
      s *= e * (1 + (off.snap / 100) * 1.6 * Math.exp((-i / fs) * 260));
      if (off.drive > 0) s = Math.tanh(s * pousse) / Math.tanh(pousse);
      y[i] = s * Math.min(1, (n - i) / (0.004 * fs));
    }
    return y;
  };
  const g = lire(f.g);
  return { g, d: f.d ? lire(f.d) : null };
}

/** Le nom d'un mélange : le son le plus proche, et celui vers qui il va. */
function nomDuSon(parts) {
  if (typeof parts[0][0] === 'string') return FICHIERS.get(parts[0][0])?.nom ?? 'Sample';
  const l = [...parts].sort((a, b) => b[1] - a[1]);
  const s = l.reduce((a, [, p]) => a + p, 0) || 1;
  const premier = SONS.sons[l[0][0]].n;
  const autre = l.slice(1).find(([i, p]) => p / s > 0.2 && SONS.sons[i].n !== premier);
  return autre ? `${premier} × ${SONS.sons[autre[0]].n}` : premier;
}
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteDe = (hz) => {
  const m = Math.round(69 + 12 * Math.log2(hz / 440));
  return `${NOTES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
};

// --- Le motif -------------------------------------------------------------------------------------------------------

/** Une frappe : v sa force, r ses coups, c sa chance, t son décalage en fraction de pas, n sa hauteur en demi-tons, k ce
 * que les molettes y ont verrouillé. */
const frappe = (v = 1, plus = {}) => ({ v, r: 1, c: 1, t: 0, n: 0, k: null, ...plus });
const SIGNES = { '#': 1, o: 0.72, '+': 0.45 };
function mesures(...l) {
  const m = new Array(NB_PAS).fill(null);
  l.forEach((mesure, k) => [...mesure].forEach((s, i) => {
    if (SIGNES[s]) m[k * 16 + i] = frappe(SIGNES[s]);
  }));
  return m;
}

/** Le morceau de la maquette : une boucle de tekno à 170, sur le kit Béton. */
function morceau() {
  const kick = '#---#---#---#---';
  const ouvert = '--#---#---#---#-';
  const motif = [
    mesures(kick, kick, kick, '#---#---#---#-o-'),
    mesures('----#-------#---', '----#-------#--+', '----#-------#---', '----#--+----#-o#'),
    mesures('-+-o-+-o-+-o-+-o'),
    mesures(ouvert, ouvert, ouvert, '--#---#---#-----'),
    mesures('------------o---', '----------------', '------------o---', '----o-------#---'),
    mesures('---o------o-----', '---o------o--o--', '---o------o-----', '---o--o---o--o--'),
    mesures('--o--+-o--+-'),
    mesures('o---o---o---o---'),
  ];
  Object.assign(motif[2][3], { v: 0.8 });
  Object.assign(motif[2][5], { c: 0.6, v: 0.5 });
  Object.assign(motif[2][7], { v: 0.86 });
  Object.assign(motif[2][11], { r: 3, v: 0.74 });
  Object.assign(motif[2][13], { v: 0.38 });
  Object.assign(motif[2][15], { t: -0.16, v: 0.9 });
  [[3, 0], [10, 3], [19, 0], [26, 5], [29, 3], [35, 0], [42, 3], [51, 0], [54, 0], [58, 7], [61, 5]].forEach(([p, n]) => (motif[5][p].n = n));
  motif[1][63].r = 4;
  motif[6][7].c = 0.75;
  const long = [64, 64, 16, 64, 64, 64, 12, 16];
  const kit = SONS.kits[0];
  const niveau = [0, -3, -2, -4, -3, -1, 0, -2];
  return {
    tempo: 170,
    swing: 53,
    energie: 50,
    fill: 8,
    kit: 0,
    futs: FUTS.map((_, f) => ({
      parts: [[kit.futs[f], 1]],
      xy: SONS.sons[kit.futs[f]].xy,
      r: {},
      off: { ...RIEN, space: [0, 14, 4, 10, 26, 18, 22, 16][f] },
      niveau: niveau[f],
      pano: [0, 0, 8, -10, 0, -14, 22, 12][f],
      muet: f === 7,
      seul: false,
      garde: false,
      long: long[f],
      etouffe: f === 3 ? 2 : null,
    })),
    grondement: 22,
    pousse: 60,
    basse: { muet: true },
    macros: { ...RIEN },
    motif,
  };
}

// --- L'énergie : 50 joue ce qui est écrit --------------------------------------------------------------------------

const PRIORITE = [1, 0.8, 0.4, 0.62, 0.7, 0.42, 0.34, 0.5];
const METRE = (p) => (p % 16 === 0 ? 1 : p % 8 === 0 ? 0.9 : p % 4 === 0 ? 0.8 : p % 2 === 0 ? 0.5 : 0.25);
/** Ce qui vient au-dessus de 50 : le fût, la place dans la mesure, sa force, à partir de quelle énergie. */
const FANTOMES = [
  [2, [0, 4, 8, 12], 0.34, 56], [1, [7], 0.3, 61], [4, [4], 0.5, 64], [6, [1, 9], 0.42, 67], [1, [9], 0.26, 71],
  [5, [6], 0.5, 74], [2, [2, 6, 10], 0.3, 77], [1, [15], 0.42, 80], [5, [13], 0.55, 83], [0, [14], 0.7, 86],
  [6, [4, 13], 0.4, 89], [1, [2], 0.28, 92], [0, [7], 0.55, 95], [4, [15], 0.5, 97],
];
const ROULEMENTS = [[2, 7, 2, 72], [2, 15, 2, 79], [2, 3, 2, 85], [2, 15, 3, 91], [1, 12, 2, 96]];

/** Ce que jouent les huit fûts à cette énergie : une case par pas, avec son genre : écrite, « ajout », « retrait ». */
const jouer = memo((doc) => {
  const { motif, long, muets, energie } = doc;
  const sortie = motif.map((m) => m.map((h) => (h === null ? null : { ...h, genre: 'ecrit' })));
  if (energie < 50) {
    const notes = [];
    motif.forEach((m, f) => {
      if (muets[f]) return;
      m.slice(0, long[f]).forEach((h, p) => h && notes.push({ f, p, s: 0.5 * PRIORITE[f] + 0.3 * METRE(p) + 0.2 * h.v }));
    });
    const l = notes.map((n) => n.s).sort((a, b) => a - b);
    const seuil = l[Math.min(l.length - 1, Math.floor((1 - energie / 50) * l.length))] ?? 0;
    for (const n of notes) if (n.s < seuil - 1e-9) sortie[n.f][n.p].genre = 'retrait';
  } else if (energie > 50) {
    for (const [f, places, v, a] of FANTOMES) {
      if (energie < a || muets[f] || !motif[f].some(Boolean)) continue;
      for (let p = 0; p < long[f]; p++) {
        if (!places.includes(p % 16) || motif[f][p]) continue;
        sortie[f][p] = { ...frappe(v * borne(0.6 + (energie - a) / 20, 0, 1)), genre: 'ajout' };
      }
    }
    for (const [f, place, r, a] of ROULEMENTS)
      if (energie >= a && !muets[f])
        for (let p = place; p < long[f]; p += 16) if (sortie[f][p] && sortie[f][p].genre === 'ecrit') sortie[f][p] = { ...sortie[f][p], r: Math.max(r, sortie[f][p].r), gonfle: true };
  }
  return sortie;
}, 40);

/** La relance : la seconde moitié d'une mesure, réécrite pour amener la suivante. Rien ne change dans le motif. */
const RELANCE = { 0: { 8: [1, 1], 11: [0.8, 1] }, 1: { 8: [0.5, 1], 10: [0.6, 1], 12: [0.7, 2], 13: [0.78, 2], 14: [0.88, 3], 15: [1, 4] }, 5: { 9: [0.7, 1], 11: [0.8, 1], 13: [0.9, 1] }, 3: { 15: [0.8, 1] } };
const HAUTEURS_TOM = { 9: 7, 11: 4, 13: 0 };
function enRelance(f, p, h) {
  const q = p % 16;
  if (q < 8) return h;
  const r = RELANCE[f]?.[q];
  if (r) return { ...frappe(r[0], { r: r[1], n: f === 5 ? HAUTEURS_TOM[q] : 0 }), genre: 'relance' };
  return h && { ...h, genre: 'retrait' };
}

/** Ce qu'on entend du fût f au pas absolu p : ce fût boucle sur sa propre longueur. */
function auPas(joue, doc, f, p, relance = false) {
  const h = joue[f][p % doc.futs[f].long];
  return relance && !doc.futs[f].muet ? enRelance(f, p, h) : h;
}
const cleDuJeu = (d) => ({ motif: d.motif, long: d.futs.map((x) => x.long), muets: d.futs.map((x) => x.muet), energie: d.energie });

/** Les idées : quatre mesures par fût, écrites, dans la manière du départ « Tekno » de l'app. */
const IDEES = {
  0: ['#---#---#---#---|#---#---#---#---|#---#---#---#---|#---#---#---#-#-', '#---#---#---#---|#---#---#---#--o|#---#---#---#---|#---#---#-#-#-o-', '#--#--#---#-#---|#--#--#---#-#---|#--#--#---#-#---|#--#--#-#-#-#-#-'],
  1: ['----#-------#---|----#--+----#---|----#-------#---|----#--+----#-oo', '------+-----#--+|------+-----#---|------+-----#--+|------+-o---#-o#', '---#--#----#--#-|---#--#----#--#-|---#--#----#--#-|---#--#----#-###'],
  2: ['+-o++-o++-o++-o+', '-+-o-+-o-+-o-+-o', 'o+++o+++o+++o++o', '+-+o+-+o+-+o+-+o'],
  3: ['--#---#---#---#-', '------#-------#-', '--#---#---#---oo'],
  4: ['------------#---', '----#-------#---', '-------+----#--+'],
  5: ['---o------o-----|---o------o--o--', '-------o-----o--|-------o--o--o--', '--o--o--o-------|--o--o--o---o-o-'],
  6: ['--o--+-o--+-', 'o--o--o--o--o-o-', '---o--o----o--o-', '-+--o-+--o'],
  7: ['o---o---o---o---', '--o---o---o---o-', 'o-+-o-+-o-+-o-+-'],
};
function idee(f, rang) {
  const l = IDEES[f];
  const m = l[((rang % l.length) + l.length) % l.length].split('|');
  const long = m.length === 1 ? m[0].length : m.length * 16;
  const plein = m.length === 1 ? m : m.length === 2 ? [m[0], m[1], m[0], m[1]] : m;
  return { motif: mesures(...plein), long: m.length === 1 ? long : 64 };
}

if (typeof module !== 'undefined') module.exports = { autourDe, melanger, reglagesDe, morceau, jouer, idee };
