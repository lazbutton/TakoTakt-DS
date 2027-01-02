// Les croquis : des morceaux d'écran de l'app redessinés en vecteurs, à son trait. Noir, blanc fin, une teinte par
// bras (celles de bras/traits.ts, ramenées de 5 à 8 bits), l'ambre pour ce qui attend.
//
// Un croquis est une fonction (d, on, W, regle) : d dessine, on(id) dit si une ligne est cochée, W est la largeur,
// regle(id) dit une règle (la langue des phrases). Elle rend sa hauteur. « Aujourd'hui » est le même croquis où on()
// répond toujours non : les deux dessins ne peuvent pas diverger sans qu'une ligne le dise.
"use strict";

const NS = "http://www.w3.org/2000/svg";
const G = { blanc: "#ffffff", clair: "#bdbdbd", mot: "#878787", faible: "#5c5c5c", fond: "#3d3d3d", eteint: "#2a2a2a", ambre: "#f7bd63", rouge: "#ff6373" };
const T = ["#29d6e6", "#84bdff", "#ff9cc5", "#cea5ff", "#6bd6a5", "#ffa57b", "#bdde6b", "#f794ef"];
const CALME = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const TEMPS = "0.484s"; // un temps à 124 à la noire

function el(tag, a, kids) {
  const e = document.createElementNS(NS, tag);
  if (a) for (const k in a) { const v = a[k]; if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v); }
  if (kids !== undefined && kids !== null) for (const c of [].concat(kids)) if (c !== undefined && c !== null && c !== false) e.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  return e;
}
const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** La largeur d'un mot, à peu près : assez pour poser un trait dessous. */
const lg = (s, z = 7.5, e = 0.8) => String(s).length * (z * 0.58 + e);

function Dessin(racine) {
  const d = {
    racine,
    aj(e) { racine.appendChild(e); return e; },
    /** Un mot de l'écran : en capitales. */
    t(x, y, s, o = {}) { return d.aj(el("text", { x, y, fill: o.c || G.mot, "font-size": o.z || 7.5, "text-anchor": o.a, "font-weight": o.w || 500, "letter-spacing": o.e === undefined ? 0.8 : o.e, opacity: o.o }, String(s).toUpperCase())); },
    /** Un nombre : grand et fin. */
    n(x, y, s, o = {}) { return d.aj(el("text", { x, y, fill: o.c || G.blanc, "font-size": o.z || 18, "text-anchor": o.a, "font-weight": o.w || 300, "letter-spacing": 0.4, opacity: o.o }, String(s))); },
    /** Un nombre et son unité, en un seul texte. */
    nu(x, y, val, unite, o = {}) {
      const z = o.z || 18, t = el("text", { x, y, "text-anchor": o.a, fill: o.c || G.blanc, "letter-spacing": 0.4 });
      t.appendChild(el("tspan", { "font-size": z, "font-weight": 300 }, String(val)));
      if (unite) t.appendChild(el("tspan", { "font-size": Math.max(6.5, z * 0.34), "font-weight": 600, dx: 2.5, fill: G.clair, "letter-spacing": 0.8 }, unite));
      return d.aj(t);
    },
    /** Une phrase : en minuscules, dans la police de texte. */
    ph(x, y, s, o = {}) { return d.aj(el("text", { x, y, fill: o.c || G.clair, "font-size": o.z || 7.6, "text-anchor": o.a, class: "phrase" }, String(s))); },
    l(x1, y1, x2, y2, o = {}) { return d.aj(el("line", { x1, y1, x2, y2, stroke: o.c || G.faible, "stroke-width": o.w || 1, "stroke-dasharray": o.d, "stroke-linecap": "round", opacity: o.o })); },
    r(x, y, w, h, o = {}) { return d.aj(el("rect", { x, y, width: w, height: h, rx: o.rx || 0, fill: o.f || "none", "fill-opacity": o.fo, stroke: o.c === undefined ? G.faible : o.c, "stroke-width": o.w || 1, "stroke-dasharray": o.d, opacity: o.o })); },
    o(cx, cy, r, o = {}) { return d.aj(el("circle", { cx, cy, r, fill: o.f || "none", "fill-opacity": o.fo, stroke: o.c === undefined ? G.blanc : o.c, "stroke-width": o.w || 1, "stroke-dasharray": o.d, opacity: o.o })); },
    p(chemin, o = {}) { return d.aj(el("path", { d: chemin, fill: o.f || "none", "fill-opacity": o.fo, stroke: o.c === undefined ? G.blanc : o.c, "stroke-width": o.w || 1, "stroke-dasharray": o.d, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: o.o })); },
  };
  return d;
}
/** Ce qui bouge : rien si le lecteur a demandé le calme. */
function animer(e, attribut, valeurs, duree) {
  if (!CALME) e.appendChild(el("animate", { attributeName: attribut, values: valeurs, dur: duree, repeatCount: "indefinite" }));
  return e;
}
/** Dessine un croquis. Avec « zone », n'en montre que cette part (celles que le croquis rend). */
function croquer(svg, fn, on, W, regle, zone) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const r = fn(Dessin(svg), on, W, regle) || 200;
  const z = zone && r.zones ? r.zones[zone] : null;
  svg.setAttribute("viewBox", z ? z.map((v) => Math.round(v)).join(" ") : `0 0 ${W} ${Math.ceil(typeof r === "number" ? r : r.H)}`);
  if (z) svg.style.aspectRatio = Math.round(z[2]) + " / " + Math.round(z[3]); // la boîte a la forme de la zone : rien d'à côté ne dépasse
}

// --- Les pièces ------------------------------------------------------------------------------------------------------

/** Elle : une tête, deux yeux carrés. */
function pieuvre(d, cx, cy, r, o = {}) {
  d.p(`M${cx - r * 0.5},${cy + r * 1.55} C${cx - r * 0.15},${cy + r} ${cx - r},${cy + r * 0.7} ${cx - r},${cy} A${r},${r} 0 1 1 ${cx + r},${cy} C${cx + r},${cy + r * 0.7} ${cx + r * 0.15},${cy + r} ${cx + r * 0.5},${cy + r * 1.55}`, { c: G.blanc, w: o.w || 1.3 });
  const y = cy - r * 0.05, k = r * 0.16, dx = o.regarde ? r * 0.18 : 0;
  d.r(cx - r * 0.42 + dx - k / 2, y, k, k, { f: G.blanc, c: "none" });
  d.r(cx + r * 0.42 + dx - k / 2, y, k, k, { f: G.blanc, c: "none" });
}
function oiseau(d, x, y, s, c = G.clair) {
  d.o(x, y - 4 * s, 4 * s, { c, w: 1.1 });
  d.o(x + 3.6 * s, y - 8.6 * s, 2.3 * s, { c, w: 1.1 });
  d.l(x + 5.8 * s, y - 8.6 * s, x + 8 * s, y - 8 * s, { c, w: 1.1 });
  d.l(x - 3.6 * s, y - 4.5 * s, x - 8 * s, y - 7 * s, { c, w: 1.1 });
}
function grille(d, x, y, w, h, lignes, cols) {
  const ph = h / lignes, pc = w / cols;
  for (let c = 0; c <= cols; c += 4) d.l(x + c * pc, y, x + c * pc, y + h, { c: G.eteint });
  for (let r = 0; r < lignes; r++) for (let c = 0; c < cols; c++) if (c % 4) d.o(x + c * pc, y + r * ph + ph / 2, 0.55, { f: G.fond, c: "none" });
  return { ph, pc };
}
/** Le signe d'une sorte de bras, à sa teinte. */
function signe(d, i, x, y, c) {
  if (i === 0) [-3, 0, 3].forEach((k) => d.l(x - 4, y + k, x + 4, y + k, { c, w: 1.2 }));
  else if (i === 1) d.p(`M${x - 5},${y} q2.5,-7 5,0 t5,0`, { c, w: 1.2 });
  else if (i === 2) [[-4, 3], [0, 0], [4, -3]].forEach(([a, b]) => d.o(x + a, y + b, 0.9, { f: c, c: "none" }));
  else if (i === 3) d.p(`M${x - 5},${y + 3} l3,-5 l3,3 l4,-5`, { c, w: 1.2 });
  else { d.o(x, y, 4.2, { c, w: 1.1 }); d.o(x, y, 1.6, { c, w: 1.1 }); }
}
function de(d, x, y, c = G.blanc) {
  d.r(x, y, 11, 11, { c, rx: 2.5, w: 1.1 });
  [[2.8, 2.8], [8.2, 2.8], [5.5, 5.5], [2.8, 8.2], [8.2, 8.2]].forEach(([a, b]) => d.o(x + a, y + b, 0.8, { f: c, c: "none" }));
}
const MOTIFS = ["1011010010110100", "1010110110101101", "1111111111111111", "1000000010000000", "1010101010111010"];

// Les vraies basses de la sonothèque (mac/sons/index.json) : nom, ses deux mots, durée en ms, brillance en Hz, la
// forme de son volume.
const BASSES = [
  ["Basse acide", "acid, resonant", 1008, 117, [97, 97, 93, 94, 97, 0]],
  ["Basse boom", "long, driven", 1008, 151, [100, 59, 30, 15, 8, 0]],
  ["Basse FM", "metallic, nervy", 1016, 368, [100, 84, 85, 78, 88, 0]],
  ["Basse ronde", "round, full", 1008, 92, [100, 86, 82, 84, 82, 0]],
  ["Basse sync", "biting, dry", 1016, 130, [100, 86, 87, 86, 84, 0]],
  ["Basse tenue", "held, dark", 1008, 67, [97, 96, 100, 97, 99, 0]],
  ["Bitume", "black, thick", 1040, 127, [100, 66, 70, 76, 80, 0]],
  ["Cachemire", "soft, deep", 1256, 76, [79, 88, 82, 79, 84, 13]],
  ["Clapot", "liquid, short", 96, 128, [100, 0, 0, 0, 0, 0]],
  ["Contrebasse", "woody, plucked", 384, 87, [100, 15, 2, 0, 0, 0]],
  ["Diesel", "knocking, turning", 1032, 185, [98, 70, 73, 67, 78, 0]],
  ["Dub", "round, far away", 888, 60, [100, 51, 15, 6, 2, 0]],
  ["Enclume", "struck, metal", 408, 190, [100, 23, 3, 0, 0, 0]],
  ["Ferraille", "fuzzy, cutting", 1112, 731, [100, 69, 66, 76, 66, 2]],
  ["Galop", "bouncing, dry", 1024, 217, [71, 47, 56, 38, 37, 0]],
  ["Gomme", "rubbery, lively", 320, 161, [100, 11, 1, 0, 0, 0]],
  ["Gouffre", "slow, bottomless", 2056, 54, [13, 50, 98, 96, 92, 63]],
  ["Médiator", "electric, crisp", 1160, 154, [100, 65, 55, 37, 24, 3]],
  ["Morse", "chopped, in rhythm", 1032, 132, [33, 89, 36, 93, 33, 0]],
  ["Octet", "video game, rough", 296, 900, [100, 9, 0, 0, 0, 0]],
  ["Ogre", "growling, talking", 1064, 315, [98, 66, 67, 88, 100, 1]],
  ["Onyx", "hollow, smooth", 1440, 106, [100, 82, 83, 81, 80, 24]],
  ["Pédalier", "organ, held", 1024, 93, [95, 91, 94, 90, 91, 1]],
  ["Phare", "bright, bold", 1384, 395, [98, 98, 88, 81, 84, 22]],
  ["Pouce", "slapped, funky", 560, 280, [100, 40, 8, 1, 0, 0]],
  ["Quinte noire", "in fifths, heavy", 600, 384, [100, 38, 6, 2, 0, 0]],
  ["Reese", "dark, beating", 1016, 101, [100, 90, 91, 66, 48, 0]],
  ["Rondin", "struck, very deep", 1360, 68, [100, 69, 50, 38, 27, 11]],
  ["Sans frette", "singing, woody", 1048, 119, [100, 78, 55, 42, 36, 0]],
  ["Sub", "deep, pure", 1016, 107, [100, 91, 91, 91, 91, 0]],
  ["Tuba", "brass, round", 1048, 120, [37, 81, 79, 77, 70, 1]],
  ["Ventriloque", "speaks in vowels", 1040, 470, [100, 82, 72, 66, 73, 0]],
  ["Violone", "bowed, woody", 1136, 321, [27, 96, 78, 85, 84, 3]],
  ["Vipère", "acid, hissing", 744, 144, [100, 60, 19, 4, 1, 0]],
  ["Wobble", "a talking filter", 1016, 125, [75, 78, 86, 80, 81, 0]],
];

const APERCUS = {};

// --- 1. Les valeurs --------------------------------------------------------------------------------------------------
APERCUS.valeurs = (d, on, W) => {
  const teinte = T[1];
  let x = 40;
  [["OSC", 0], ["FILTER", 1], ["ENV", 1], ["LFO", 0], ["DISTORT", 1], ["ECHO", 0]].forEach(([nom, bouge], i) => {
    const l = lg(nom, 8);
    d.t(x, 18, nom, { c: i === 1 ? G.blanc : G.mot, z: 8 });
    if (i === 1) d.l(x, 24, x + l, 24, { c: teinte, w: 1.4 });
    if (on("v-change") && bouge) d.o(x + l + 4, 15, 1.7, { f: teinte, c: "none" });
    x += l + 36;
  });
  const cs = [
    { nom: "CUTOFF", val: "98", u: "HZ", part: 0.23, min: "20", max: "20K", repos: 1, mus: "G2", bouge: [0.12, 0.44], pas: true, change: true },
    { nom: "DECAY", val: "56", u: "MS", part: 0.38, min: "1", max: "10S", repos: 0.45, mus: "≈ 1/32", change: true },
    { nom: "VOLUME", val: "−12.6", u: "DB", part: 0.62, min: "−60", max: "+6", repos: 0.91, mus: "", change: true, champ: true },
    { nom: "PITCH", val: "+7", u: "ST", part: 0.65, min: "−24", max: "+24", repos: 0.5, mus: "A FIFTH UP", change: true },
    { nom: "DRIVE", val: "0", u: "%", part: 0, min: "0", max: "100", repos: 0, mus: "", change: false },
  ];
  const pas = (W - 48) / cs.length, w = 96, y = 56;
  const bas = on("v-bornes") || on("v-musique");
  cs.forEach((c, i) => {
    const x0 = 24 + i * pas + (pas - w) / 2, mx = x0 + w / 2, yl = y + 42;
    if (i === 0) d.r(x0 - 12, y - 15, w + 24, 64 + (bas ? 14 : 0) + (on("v-pas") ? 20 : 0), { c: G.blanc, rx: 5, w: 1.1 }); // le cadre : le réglage choisi
    d.t(mx, y, c.nom, { a: "middle", z: 8, c: i === 0 ? G.blanc : G.mot });
    if (on("v-change") && c.change) d.o(mx + lg(c.nom, 8) / 2 + 5, y - 3, 1.7, { f: teinte, c: "none" });
    d.nu(mx, y + 30, c.val, on("v-unite") ? c.u : "", { a: "middle", z: 26 });
    if (on("v-clic") && c.champ) { d.r(x0 + 2, y + 7, w - 4, 29, { c: G.clair, rx: 3 }); d.l(x0 + w - 9, y + 12, x0 + w - 9, y + 31, { c: G.blanc, w: 1.2 }); }
    d.l(x0, yl, x0 + w, yl, { c: G.eteint, w: 1.2 });
    if (on("v-module") && c.bouge) {
      const a = x0 + w * c.bouge[0], b = x0 + w * c.bouge[1];
      d.l(a, yl, b, yl, { c: teinte, w: 5, o: 0.32 });
      d.t(b + 4, yl - 5, "LFO 2", { z: 5.5, c: G.clair });
      animer(d.o(a, yl, 2.3, { f: teinte, c: "none" }), "cx", `${a};${b};${a}`, "2.4s");
    }
    if (c.part > 0) d.l(x0, yl, x0 + w * c.part, yl, { c: teinte, w: 1.6 });
    d.l(x0 + w * c.part, yl - 3.5, x0 + w * c.part, yl + 3.5, { c: G.blanc, w: 1.4 });
    if (on("v-bornes")) {
      d.t(x0, yl + 12, c.min, { z: 6, c: G.faible });
      d.t(x0 + w, yl + 12, c.max, { z: 6, c: G.faible, a: "end" });
      const xr = x0 + w * c.repos;
      d.p(`M${xr - 2.6},${yl - 8} L${xr + 2.6},${yl - 8} L${xr},${yl - 4} Z`, { f: G.clair, c: "none" });
    }
    if (on("v-musique") && c.mus) d.t(mx, yl + 12, c.mus, { z: 6.5, c: G.clair, a: "middle" });
    if (on("v-pas") && c.pas) {
      const yb = yl + (bas ? 34 : 22);
      [3, 6, 3, 8, 5, 8, 2, 6].forEach((v, k) => d.l(x0 + 12 + k * 6, yb, x0 + 12 + k * 6, yb - v, { c: teinte, w: 2.4 }));
      d.t(x0 + 64, yb, "8 STEPS", { z: 5.5, c: G.faible });
    }
  });
  return 112 + (bas ? 14 : 0) + (on("v-pas") ? 22 : 0);
};

// --- 2. Comprendre un réglage ----------------------------------------------------------------------------------------
APERCUS.aide = (d, on, W, regle) => {
  const fr = regle("lg-fr"), clair = on("a-mots");
  const cs = [[clair ? "VELOCITY" : "VEL", "100"], ["LENGTH", "1"], ["CHANCE", "100"], [clair ? "PLAYS" : "WHEN", "ALWAYS"], [clair ? "REPEATS" : "ROLL", "X1"], [clair ? "EARLY · LATE" : "NUDGE", "0"]];
  const x0 = 30, pas = 64, y = on("a-carte") ? 50 : 32, nom = cs[5][0];
  cs.forEach(([n, val], i) => {
    const mx = x0 + i * pas + 26;
    d.t(mx, y, n, { a: "middle", z: n.length > 9 ? 6 : 7.5, c: i === 5 ? G.blanc : G.mot });
    if (val.length > 3) d.t(mx, y + 19, val, { a: "middle", z: 8.5, c: G.blanc, w: 600 });
    else d.n(mx, y + 22, val, { a: "middle", z: 20 });
    d.l(mx - 24, y + 30, mx + 24, y + 30, { c: G.eteint, w: 1.2 });
  });
  const nx = x0 + 5 * pas + 26;
  d.r(nx - 31, y - 13, 62, 50, { c: G.faible, rx: 4 }); // le survol : le filet gris que l'app pose déjà
  d.p(`M${nx + 12},${y + 10} l0,13 l3.5,-3 l2.5,5.5 l2.2,-1 l-2.5,-5.5 l4.5,0 Z`, { f: G.blanc, c: "#000", w: 0.6 });
  const P = fr ? ["Joue ce pas un peu en avance ou en retard.", "À −50, il tombe à mi-chemin du pas d'avant."] : ["Plays this step a little early or late.", "At −50 it lands halfway to the step before."];
  const GESTES = "DRAG · SHIFT FINER · 2 CLICKS RESET · ENTER TYPES";
  if (on("a-carte")) {
    d.r(x0 - 8, y - 20, 6 * pas + 6, 64, { c: G.clair, rx: 6, d: "3 3" });
    d.t(x0 - 4, y - 27, "THE SETTINGS OF THE STEP YOU CHOSE", { z: 6.5, c: G.blanc });
    d.r(W - 52, 6, 16, 14, { c: G.blanc, rx: 3 });
    d.t(W - 44, 16.5, "?", { a: "middle", c: G.blanc, z: 9, w: 700 });
    d.t(W - 58, 16, "HELD", { a: "end", z: 6 });
  }
  if (on("a-bulle")) {
    d.r(nx - 168, y + 46, 214, 22, { f: "#0e0e10", c: G.fond, rx: 5 });
    d.ph(nx - 160, y + 60.5, P[0], { z: 7.8, c: G.blanc });
  }
  let bas = y + 46;
  if (on("a-bulle")) bas = y + 76;
  if (on("a-fiche")) {
    const fx = 466, fy = y - 8;
    bas = Math.max(bas, fy + 112);
    d.t(fx, fy, nom, { c: G.blanc, z: 12, w: 600 });
    d.t(fx, fy + 12, "THE TIMING OF THIS STEP", { z: 6.5 });
    d.ph(fx, fy + 30, P[0]);
    d.ph(fx, fy + 42, P[1]);
    [["RANGE", "−50 TO +50 % OF A STEP"], ["AT REST", "0"], ["MOVED BY", "NOTHING YET"]].forEach(([a, b], i) => {
      d.t(fx, fy + 62 + i * 11, a, { z: 6 });
      d.t(fx + 52, fy + 62 + i * 11, b, { z: 6.3, c: G.clair });
    });
    d.t(fx, fy + 103, GESTES, { z: 5.8, c: G.clair });
  }
  if (on("a-ligne")) {
    d.l(30, bas + 4, W - 30, bas + 4, { c: G.eteint });
    d.t(30, bas + 18, nom, { c: G.blanc, z: 7 });
    d.ph(38 + lg(nom, 7), bas + 18, P[0]);
    d.t(W - 30, bas + 18, GESTES, { a: "end", z: 6, c: G.mot });
    bas += 24;
  }
  return bas + 6;
};

// --- 3. Les bras -----------------------------------------------------------------------------------------------------
APERCUS.bras = (d, on, W) => {
  const bras = [["CHORDS", "FLUTE", 0.7, "−6.0"], ["BASS", "FROM REESE", 0.55, "−9.5"], ["ARP", "FROM CHOEUR", 0.8, "−12.0"], ["MELODY", "FROM CAISSE", 0.2, "−14.5"], ["DRUMS", "ROUND · BRIGHT · 808", 0.9, "−4.0"]];
  const forme = on("c-console") ? "console" : on("c-cartes") ? "cartes" : "auj";
  let y0;
  if (on("b-pieuvre")) { pieuvre(d, 18, 12, 6.5, { w: 1.1 }); y0 = 44; }
  else {
    const cx = 157, pos = [[52, 62], [100, 76], [150, 62], [205, 76], [262, 62]];
    pos.forEach(([x, y], i) => {
      const c = i === 1 ? G.blanc : G.faible;
      d.p(`M${cx},37 C${cx},${y - 26} ${x},38 ${x},${y - 10}`, { c, w: i === 1 ? 1.4 : 1 });
      d.l(x - 13, y - 10, x + 13, y - 10, { c: i === 1 ? G.blanc : G.mot, w: 1.5 });
      d.t(x, y, bras[i][0], { a: "middle", z: 6.5, c: i === 1 ? G.blanc : G.mot });
    });
    pieuvre(d, cx, 20, 10.5);
    y0 = 104;
  }
  const h = forme === "cartes" ? 42 : forme === "console" ? 32 : 28;
  const part = (vol) => (parseFloat(vol.replace("−", "-")) + 60) / 66;
  bras.forEach(([nom, son, niv, vol], i) => {
    const y = y0 + i * h, t = T[i], choisi = i === 1, m = MOTIFS[i];
    signe(d, i, 13, y - 3, t);
    d.t(28, y, nom, { z: forme === "cartes" ? 10 : 9, c: choisi ? G.blanc : G.clair, w: choisi ? 700 : 500 });
    const lettre = (x, yy) => {
      d.t(x, yy, "A", { z: 7, c: G.mot });
      if (on("b-joue") && i === 2) d.t(x + 9, yy, "→ B IN 2", { z: 6.2, c: G.ambre });
    };
    if (forme === "auj") {
      d.t(28, y + 9, son.slice(0, 10), { z: 6, c: choisi ? G.clair : G.mot });
      for (let k = 0; k < 16; k++) { const xb = 142 + k * 5; d.l(xb, y + 1, xb, y + 1 - (m[k] === "1" ? 8 : 1.2), { c: t, w: 1.3, o: m[k] === "1" ? 1 : 0.5 }); }
      lettre(236, y);
      if (on("b-voix")) d.t(236, y + 9, ["4", "1", "3", "1", "5"][i] + " VOICES", { z: 5.3, c: i === 4 ? G.ambre : G.faible });
      d.o(300, y - 3, 4.6, { c: G.blanc, w: 1.2 });
      d.o(300, y - 3, 2, { f: t, c: "none" });
      d.l(28, y + 15, W - 12, y + 15, { c: G.eteint });
      if (on("b-niveau")) { d.l(28, y + 15, 28 + niv * (W - 40), y + 15, { c: t, w: 2.2 }); d.l(28 + niv * (W - 40) + 8, y + 12.5, 28 + niv * (W - 40) + 8, y + 17.5, { c: t, w: 1.2 }); }
      else d.l(28, y + 15, 28 + (choisi ? 150 : 70 + i * 12), y + 15, { c: t, w: 1.3, o: choisi ? 1 : 0.55 });
    } else if (forme === "console") {
      d.t(28, y + 9, son, { z: 6, c: choisi ? G.clair : G.mot });
      lettre(118, y);
      d.t(170, y, "M", { z: 7.5, c: i === 3 ? G.blanc : G.mot, w: i === 3 ? 700 : 500 });
      d.t(184, y, "S", { z: 7.5, c: G.mot });
      if (on("b-voix")) d.t(170, y + 9, ["4", "1", "3", "1", "5"][i] + " VOICES", { z: 5.3, c: i === 4 ? G.ambre : G.faible });
      const xa = 204, xb = 292, xk = xa + part(vol) * (xb - xa);
      d.l(xa, y - 4, xb, y - 4, { c: G.fond, w: 1.2 });
      d.l(xk, y - 9, xk, y + 1, { c: G.blanc, w: 1.8 });
      animer(d.l(xa, y + 4, xa + niv * (xb - xa), y + 4, { c: t, w: 1.8 }), "x2", `${xa + niv * (xb - xa)};${xa + niv * 0.55 * (xb - xa)};${xa + niv * (xb - xa)}`, TEMPS);
      d.t(W - 10, y, vol + " DB", { a: "end", z: 6.2, c: G.clair });
      d.l(28, y + 16, W - 12, y + 16, { c: G.eteint });
      for (let k = 0; k < 16; k++) if (m[k] === "1") d.l(28 + k * 8.2, y + 16, 28 + k * 8.2 + 4, y + 16, { c: t, w: 1.8 });
    } else {
      d.t(28, y + 10, son, { z: 6.2, c: choisi ? G.clair : G.mot });
      for (let k = 0; k < 16; k++) { const xb = 28 + k * 9.6; d.l(xb, y + 25, xb, y + 25 - (m[k] === "1" ? 9 : 1.2), { c: t, w: 1.6, o: m[k] === "1" ? 1 : 0.5 }); }
      if (choisi) d.l(28 + 5.5 * 9.6, y + 14, 28 + 5.5 * 9.6, y + 27, { c: G.blanc, w: 1 });
      d.t(204, y, "M", { z: 7.5, c: i === 3 ? G.blanc : G.mot, w: i === 3 ? 700 : 500 });
      d.t(218, y, "S", { z: 7.5, c: G.mot });
      lettre(238, y);
      d.t(W - 10, y, vol + " DB", { a: "end", z: 6.2, c: G.clair });
      const xa = 204, xb = W - 12, xk = xa + part(vol) * (xb - xa);
      d.l(xa, y + 10, xb, y + 10, { c: G.fond, w: 1.2 });
      d.l(xk, y + 5, xk, y + 15, { c: G.blanc, w: 1.8 });
      d.l(xa, y + 18, xa + niv * (xb - xa), y + 18, { c: t, w: 1.8 });
      if (on("b-voix")) d.t(204, y + 28, ["4", "1", "3", "1", "5"][i] + " VOICES", { z: 5.3, c: i === 4 ? G.ambre : G.faible });
      d.l(28, y + 32, W - 12, y + 32, { c: G.eteint });
    }
    if (on("b-actes") && choisi) d.t(W - 10, y + (forme === "auj" ? 0 : 10), "···", { a: "end", z: 10, c: G.blanc, e: 0.4 });
  });
  const yb = y0 + bras.length * h + 4;
  d.t(28, yb, "+  ADD A TRACK", { z: 7 });
  if (!on("b-actes")) d.t(12, yb + 24, forme === "auj" ? "TYPE    NAME    SOLO    COPY    REMOVE" : "TYPE    NAME    COPY    REMOVE", { z: 6, c: G.clair });
  return yb + (on("b-actes") ? 10 : 32);
};

// --- 4. La barre du haut ---------------------------------------------------------------------------------------------
APERCUS.barre = (d, on, W) => {
  const y = 20;
  d.t(24, y, "DEPART", { c: G.blanc, z: 10, w: 700 });
  d.p(`M76,${y - 6} l3.5,3.5 l3.5,-3.5`, { c: G.blanc, w: 1.2 });
  let xl = 246;
  ["COMPO", "SOUND", "MIX", "LIVE"].forEach((n, i) => {
    d.t(xl, y, n, { c: i === 0 ? G.blanc : G.mot, z: 9, w: i === 0 ? 700 : 500 });
    if (i === 0) d.o(xl + lg(n, 9) / 2, y + 8, 1.1, { f: G.blanc, c: "none" });
    xl += lg(n, 9) + 24;
  });
  let x = W - 20;
  d.p(`M${x - 9},${y - 9} L${x},${y - 3.5} L${x - 9},${y + 2} Z`, { c: G.blanc, w: 1.2 });
  x -= 24;
  d.t(x, y, "1.3", { a: "end", z: 7.5, c: G.mot });
  x -= 24;
  d.t(x, y, "124 BPM", { a: "end", z: 8, c: G.blanc });
  x -= 56;
  d.t(x, y, "REC", { a: "end", z: 8, c: G.mot });
  d.o(x - 24, y - 3, 4, { c: G.mot, w: 1.2 });
  x -= 44;
  if (on("h-metro")) {
    d.t(x, y, "CLICK", { a: "end", z: 8, c: G.blanc });
    d.l(x - lg("CLICK", 8), y + 5, x, y + 5, { c: G.blanc, w: 1.2 });
    x -= 46;
  }
  d.p(`M${x},${y - 6} h-7 a3.6,3.6 0 0 0 0,7.2 h5 M${x - 3},${y - 9} l3,3 l-3,3`, { c: G.faible, w: 1.1 }); // refaire
  x -= 24;
  d.p(`M${x - 11},${y - 6} h7 a3.6,3.6 0 0 1 0,7.2 h-5 M${x - 8},${y - 9} l-3,3 l3,3`, { c: G.blanc, w: 1.1 }); // défaire
  x -= 26;
  d.p(`M${x - 8},${y + 2} v-11 l8,3 l-8,3`, { c: G.mot, w: 1.1 }); // le drapeau
  // une seconde ligne, fine : l'état
  let x2 = 24, second = false;
  const y2 = 44, place = (l) => { x2 += l + 18; second = true; };
  if (on("h-garde")) { d.t(x2, y2, "SAVED · ICLOUD", { z: 6.5 }); place(78); }
  if (on("h-scene")) {
    d.t(x2, y2, "VERSE", { z: 8, c: G.blanc, w: 700 });
    d.t(x2 + 38, y2, "3/16", { z: 7 });
    d.l(x2, y2 + 6, x2 + 90, y2 + 6, { c: G.fond, w: 1.5 });
    d.l(x2, y2 + 6, x2 + 17, y2 + 6, { c: G.blanc, w: 1.5 });
    d.t(x2 + 102, y2, "→ DROP", { z: 7, c: G.ambre });
    place(140);
  }
  if (on("h-ton")) { d.t(x2, y2, "B MAJOR", { z: 7.5, c: G.clair }); place(44); }
  if (on("h-temps")) { d.t(x2, y2, "0:42 / 3:12", { z: 7.5, c: G.clair }); place(60); }
  if (on("h-sortie")) {
    [[-7, 0.7], [-2, 0.62]].forEach(([dy, n]) => {
      d.l(x2, y2 + dy, x2 + 60, y2 + dy, { c: G.fond, w: 1.7 });
      animer(d.l(x2, y2 + dy, x2 + 60 * n, y2 + dy, { c: G.blanc, w: 1.7 }), "x2", `${x2 + 60 * n};${x2 + 60 * n * 0.6};${x2 + 60 * n}`, TEMPS);
    });
    d.o(x2 + 67, y2 - 4.5, 1.9, { f: G.rouge, c: "none" });
    d.t(x2 + 75, y2, "−13.2 LUFS", { z: 7, c: G.clair });
    place(128);
  }
  if (on("h-charge")) {
    d.t(x2, y2, "CPU 23 %", { z: 7, c: G.clair });
    d.l(x2 + 50, y2 - 3, x2 + 92, y2 - 3, { c: G.fond, w: 1.7 });
    d.l(x2 + 50, y2 - 3, x2 + 60, y2 - 3, { c: G.blanc, w: 1.7 });
    place(92);
  }
  let H = second ? 58 : 36;
  if (on("h-frise")) {
    const yf = H + 8, sc = [["INTRO", 8], ["VERSE", 16], ["BREAK", 8], ["DROP", 16], ["VERSE 2", 16], ["OUTRO", 8]], lw = (W - 48) / 72;
    let xf = 24;
    sc.forEach(([n, b], i) => {
      d.t(xf, yf, n, { z: 6.2, c: i === 1 ? G.blanc : G.mot });
      d.l(xf, yf + 6, xf + b * lw - 5, yf + 6, { c: i === 1 ? G.blanc : G.fond, w: 1.3 });
      d.l(xf, yf + 3, xf, yf + 6, { c: i === 1 ? G.blanc : G.fond });
      xf += b * lw;
    });
    const xp = 24 + 10.5 * lw;
    d.l(xp, yf - 9, xp, yf + 10, { c: G.blanc, w: 1.3 });
    H = yf + 18;
  }
  return H;
};

// --- 5. COMPO : le grand dessin --------------------------------------------------------------------------------------
APERCUS.dessin = (d, on, W) => {
  const mode = on("d-petit") ? "petit" : on("d-phrase") ? "phrase" : on("d-bascule") ? "bascule" : "auj";
  const t = T[3], H = 236;
  d.t(12, 16, "BMAJ7", { c: G.blanc, z: 11 }); d.l(12, 22, 118, 22, { c: G.clair });
  d.t(126, 16, "Bm7", { z: 11, c: G.faible, e: 0.8 }); d.l(126, 22, 186, 22, { c: G.fond });
  d.t(194, 16, "D", { z: 11, c: G.faible }); d.l(194, 22, 254, 22, { c: G.fond });
  d.t(W - 12, 12, "B", { a: "end", c: G.blanc, z: 8, w: 700 }); d.t(W - 12, 21, "MAJOR", { a: "end", z: 5.5 });
  const notes = [[9, 0, 2], [7, 3, 1], [8, 6, 4], [5, 10, 2], [2, 13, 1], [10, 14, 2], [0, 8, 1], [11, 4, 1]]; // hauteur (0 en bas), pas, longueur
  const outils = (y) => {
    d.t(12, y, "A", { z: 7, c: G.blanc, w: 700 }); d.l(12, y + 4, 19, y + 4, { c: t, w: 1.4 });
    d.t(28, y, "B    C    D", { z: 7 });
    d.t(92, y, "IDEA", { z: 6.5, c: G.clair }); d.l(92, y + 4, 110, y + 4, { c: G.clair, d: "1.5 2" });
    d.t(128, y, "1", { z: 6.5 }); d.t(142, y, "2", { z: 6.5, c: G.blanc, w: 700 }); d.l(141, y + 4, 148, y + 4, { c: t, w: 1.4 }); d.t(156, y, "4    8", { z: 6.5 });
    d.t(200, y, "PATTERN", { z: 6.5, c: G.clair }); d.t(250, y, "SELECT", { z: 6.5, c: G.clair });
  };
  const fils = (x1, x2, y, n, ecart) => {
    for (let k = 0; k < n; k++) d.p(`M${x1},${y + k * ecart} Q${(x1 + x2) / 2},${y + k * ecart + 3} ${x2},${y + k * ecart}`, { c: G.faible, w: 0.9 });
    d.l(x1, y - 6, x1, y + (n - 1) * ecart + 6, { c: G.clair, w: 1.1 }); d.l(x2, y - 6, x2, y + (n - 1) * ecart + 6, { c: G.clair, w: 1.1 });
  };
  let yg, lignes, bas;
  if (mode === "auj") {
    [["STEP", "11", 74], ["LENGTH", "4", 238], ["VEL", "100", 298]].forEach(([n, v, x]) => { d.t(x, 42, n, { a: "middle", z: 7 }); d.n(x, 62, v, { a: "middle", z: 17 }); });
    d.n(160, 64, "G#4", { a: "middle", z: 30 });
    fils(70, 284, 80, 5, 9);
    oiseau(d, 212, 80, 1, G.blanc); d.l(214, 80, 250, 79.4, { c: G.blanc, w: 1.6 });
    oiseau(d, 92, 98, 1); oiseau(d, 156, 116, 1);
    outils(140); yg = 150; lignes = 5; bas = 5;
  } else if (mode === "phrase") {
    d.t(12, 40, "STEP 11  ·  G#4  ·  LENGTH 4  ·  VEL 100", { z: 7, c: G.clair });
    const x1 = 14, x2 = W - 14, yf = 62;
    for (let b = 0; b < 4; b++) { const xb = x1 + b * (x2 - x1) / 4; d.t(xb + 4, yf - 8, String(b + 1), { z: 6.5, c: b === 1 ? G.blanc : G.mot }); if (b) d.l(xb, yf - 12, xb, yf + 34, { c: G.eteint }); }
    fils(x1, x2, yf, 3, 14);
    for (let b = 0; b < 4; b++) notes.forEach(([p, c], k) => { if ((k + b) % 3 === 0 && b !== 1) return; oiseau(d, x1 + 6 + (b * 16 + c) / 64 * (x2 - x1 - 12), yf + (2 - Math.floor(p / 4)) * 14, 0.45, b === 1 ? G.blanc : G.mot); });
    const xa = x1 + (x2 - x1) / 4, xb = x1 + (x2 - x1) / 2;
    d.l(xa + 2, yf + 40, xb - 2, yf + 40, { c: G.blanc, w: 1.5 });
    d.l(xa + 36, yf - 12, xa + 36, yf + 36, { c: G.blanc, w: 1.1 });
    outils(118); yg = 128; lignes = 8; bas = 3;
  } else {
    d.t(12, 40, "STEP 11  ·  G#4  ·  LENGTH 4  ·  VEL 100", { z: 7, c: G.clair });
    if (mode === "petit") { fils(282, 336, 32, 3, 5); oiseau(d, 312, 32, 0.45, G.blanc); }
    else { d.r(W - 100, 31, 12, 12, { c: G.blanc, rx: 2.5 }); d.t(W - 94, 40, "D", { a: "middle", z: 7, c: G.blanc, w: 700 }); d.t(W - 12, 40, "THE DRAWING", { a: "end", z: 6.2, c: G.clair }); }
    outils(60); yg = 70; lignes = 12; bas = 0;
  }
  const x0 = 34, w = W - x0 - 12, { ph, pc } = grille(d, x0, yg, w, H - yg - 8, lignes, 16);
  const NOMS = ["B3", "C#4", "D#4", "E4", "F#4", "G#4", "A#4", "B4", "C#5", "D#5", "E5", "F#5"];
  for (let r = 0; r < lignes; r++) { const p = bas + lignes - 1 - r; d.t(6, yg + r * ph + ph / 2 + 2.2, NOMS[p], { z: 5.5, c: p === 9 ? G.blanc : G.faible }); }
  notes.forEach(([p, c, l]) => {
    const r = bas + lignes - 1 - p;
    if (r < 0 || r >= lignes) return;
    const choisie = p === 9, hh = Math.min(ph - 2.5, 11);
    d.r(x0 + c * pc + 1, yg + r * ph + (ph - hh) / 2, Math.max(l * pc - 2, hh), hh, { c: choisie ? G.blanc : t, rx: hh / 2, w: choisie ? 1.5 : 1.2 });
  });
  d.l(x0 + 2.6 * pc, yg, x0 + 2.6 * pc, H - 8, { c: G.blanc, w: 1 });
  d.t(W - 12, H - 1, lignes + " NOTES HIGH", { a: "end", z: 5.5, c: G.mot });
  return H + 4;
};

// --- 6. COMPO : la grille des notes ----------------------------------------------------------------------------------
APERCUS.notes = (d, on, W) => {
  const t = T[3];
  const GAMME = ["A#4", "G#4", "F#4", "E4", "D#4", "C#4", "B3", "A#3"];
  const DOUZE = ["A#4", "A4", "G#4", "G4", "F#4", "F4", "E4", "D#4", "D4", "C#4", "C4", "B3"];
  const DEG = { B3: "I", "C#4": "II", "D#4": "III", E4: "IV", "F#4": "V", "G#4": "VI", "A#4": "VII", "A#3": "VII" };
  const ACCORD = ["B3", "D#4", "F#4", "A#4", "A#3"];
  const rangs = on("n-hors") ? DOUZE : GAMME;
  const notes = [["C#4", 0, 2, 100], ["E4", 3, 1, 60], ["F#4", 6, 4, 90], ["B3", 9, 1, 75], ["D#4", 11, 1.5, 45], ["G#4", 13, 3, 100], ["G4", 5, 1, 70]];
  const x0 = on("n-clavier") ? 52 : 46, y0 = 10 + (on("n-etat") ? 14 : 0) + (on("n-regle") ? 22 : 0), w = W - x0 - 10, h = 132;
  const ph = h / rangs.length, pc = w / 16;
  if (on("n-etat")) d.t(x0, 14, "3 NOTES  ·  C#4 TO F#4  ·  VEL 60–100", { z: 6.5, c: G.blanc });
  if (on("n-regle")) {
    const yr = y0 - 16;
    d.l(x0, yr, x0 + w, yr, { c: G.clair, w: 1.1 }); d.l(x0, yr - 3, x0, yr + 3, { c: G.clair }); d.l(x0 + w, yr - 3, x0 + w, yr + 3, { c: G.clair });
    for (let b = 0; b < 4; b++) d.t(x0 + b * 4 * pc + 2, y0 - 4, "1." + (b + 1), { z: 6 });
  }
  rangs.forEach((n, r) => {
    const y = y0 + r * ph, dans = GAMME.includes(n), ton = n === "B3", my = y + ph / 2;
    if (on("n-accord") && ACCORD.includes(n)) { d.r(x0, y + 1, w, ph - 2, { f: T[0], c: "none", fo: 0.09 }); d.r(x0 - 3.4, my - 3, 2, 6, { f: T[0], c: "none" }); }
    if (on("n-clavier")) {
      const noire = n.includes("#");
      d.r(4, y + 0.8, noire ? 28 : 40, ph - 1.6, { c: G.fond, f: noire ? "#1c1c1c" : "none", rx: 1.5 });
      d.t(7, my + 2, n, { z: Math.min(5.6, ph - 5), c: ton ? G.blanc : dans ? G.clair : G.faible });
    } else d.t(8, my + 2.3, n, { z: Math.min(6.2, ph - 4), c: ton ? G.blanc : dans ? G.faible : G.fond });
    if (on("n-degres") && dans) d.t(x0 - 5, my + 2, DEG[n] || "", { a: "end", z: 5, c: G.mot, e: 0.2 });
    if (ton) d.l(x0, my, x0 + w, my, { c: G.eteint });
    for (let c = 0; c < 16; c++) if (c % 4) d.o(x0 + c * pc, my, 0.55, { f: dans ? G.fond : "#222", c: "none" });
  });
  for (let c = 0; c <= 16; c += 4) d.l(x0 + c * pc, y0, x0 + c * pc, y0 + h, { c: G.eteint });
  if (on("n-fantome")) [["B3", 0, 3], ["B3", 8, 2], ["F#4", 4, 2], ["E4", 12, 3]].forEach(([n, c, l]) => {
    const r = rangs.indexOf(n);
    if (r >= 0) d.r(x0 + c * pc + 1, y0 + r * ph + ph / 2 - 1.8, l * pc - 2, 3.6, { f: T[1], c: "none", fo: 0.38, rx: 1.8 });
  });
  notes.forEach(([n, c, l, v], i) => {
    const r = rangs.indexOf(n);
    if (r < 0) return;
    const x = x0 + c * pc, y = y0 + r * ph, prise = on("n-etat") && (i === 0 || i === 1 || i === 2), hh = Math.min(ph - 3, 12);
    d.r(x + 1, y + (ph - hh) / 2, Math.max(l * pc - 2, hh), hh, { c: prise ? G.blanc : t, rx: hh / 2, w: prise ? 1.5 : 1.2, f: on("n-force") ? t : "none", fo: on("n-force") ? v / 125 : undefined, d: n === "G4" ? "2 2" : undefined });
    if (on("n-nom") && l >= 3) d.t(x + 6, y + ph / 2 + 2, n, { z: Math.min(5.5, hh - 3), c: on("n-force") ? "#000" : G.clair, w: 700 });
  });
  let yb = y0 + h + 6;
  if (on("n-force")) {
    d.t(8, yb + 13, "VEL", { z: 6 });
    d.l(x0, yb + 16, x0 + w, yb + 16, { c: G.eteint });
    notes.forEach(([n, c, , v]) => { if (rangs.indexOf(n) >= 0) d.l(x0 + c * pc + 3, yb + 16, x0 + c * pc + 3, yb + 16 - v * 0.14, { c: t, w: 2.2 }); });
    yb += 24;
  }
  if (on("n-zoom")) {
    d.t(8, yb + 9, "ZOOM", { z: 6 });
    d.l(x0, yb + 6, x0 + w, yb + 6, { c: G.eteint, w: 3 });
    d.r(x0, yb + 2.5, w * 0.4, 7, { c: G.clair, rx: 2 });
    yb += 16;
  }
  return yb + 2;
};

// --- 7. COMPO : la batterie ------------------------------------------------------------------------------------------
APERCUS.futs = (d, on, W) => {
  const t = T[4];
  const futs = [["KICK", "909 LONG", 0.9], ["SNARE", "CLAP SNARE", 0.35], ["HAT", "TIGHT", 0.12], ["OPEN", "SIZZLE", 0.5]];
  const coups = [{ 0: 100, 4: 100, 8: 100, 12: 100, 10: 45 }, { 4: 100, 12: 100, 15: 40 }, { 2: 80, 6: 80, 10: 80, 14: 80, 3: 35, 7: 35 }, { 14: 90 }];
  let x0 = 50;
  const xo = 50;
  if (on("f-onde")) x0 += 34;
  const xt = x0 + 2;
  if (on("f-tete")) x0 += 36;
  x0 += 10;
  const y0 = on("f-regle") ? 34 : 18, ph = 30, w = W - x0 - 12, pc = w / 16;
  if (on("f-regle")) for (let b = 0; b < 4; b++) d.t(x0 + b * 4 * pc, y0 - 14, String(b + 1), { z: 6.5, a: "middle", c: b === 0 ? G.blanc : G.mot });
  for (let c = 0; c <= 16; c += 4) d.l(x0 + c * pc - pc / 2, y0 - 8, x0 + c * pc - pc / 2, y0 + 4 * ph - 10, { c: G.eteint });
  futs.forEach(([nom, son, long], r) => {
    const y = y0 + r * ph + 4;
    d.t(8, y + 2.5, nom, { z: 7.5, c: r === 0 ? G.blanc : G.clair, w: r === 0 ? 700 : 500 });
    if (on("f-nom")) d.t(8, y + 11.5, son, { z: 5.2, c: G.mot });
    if (on("f-onde")) {
      let p = `M${xo},${y}`;
      for (let k = 1; k <= 28; k++) p += ` L${xo + k},${(y + Math.exp(-k / (28 * long * 0.6)) * 7 * (k % 2 ? 1 : -1)).toFixed(1)}`;
      d.p(p, { c: t, w: 0.9 });
    }
    if (on("f-tete")) {
      d.t(xt, y + 2.5, "M", { z: 6.5, c: r === 3 ? G.blanc : G.mot, w: r === 3 ? 700 : 500 });
      d.t(xt + 11, y + 2.5, "S", { z: 6.5, c: G.mot });
      const temoin = d.o(xt + 27, y, 2.3, { f: t, c: t, w: 1, fo: r === 0 ? 1 : 0.15 });
      if (r === 0) animer(temoin, "fill-opacity", "1;0.1;0.1;1", TEMPS);
    }
    for (let c = 0; c < 16; c++) {
      const v = coups[r][c], x = x0 + c * pc;
      if (v === undefined) { d.o(x, y, 0.6, { f: G.fond, c: "none" }); continue; }
      if (!on("f-force")) { d.o(x, y, 4.2, { c: t, w: 1.2 }); d.o(x, y, 1.5, { f: t, c: "none" }); }
      else if (r === 2 && c === 6) { d.o(x - 2.8, y, 2.3, { c: t, f: t, fo: 0.55 }); d.o(x + 2.8, y, 2.3, { c: t, f: t, fo: 0.55 }); } // un roulement
      else d.o(x, y, 2 + v * 0.03, { c: t, w: 1.2, f: t, fo: v / 125, d: r === 1 && c === 15 ? "1.6 1.8" : undefined }); // en tirets : une chance
    }
  });
  return y0 + 4 * ph - 4;
};

// --- 8. SOUND : la chaîne --------------------------------------------------------------------------------------------
const ICONES = {
  OSC: (d, x, y, c) => d.p(`M${x - 8},${y + 6} L${x},${y - 8} L${x + 8},${y + 6} Z`, { c, w: 1.1 }),
  FILTER: (d, x, y, c) => { d.o(x, y, 8.5, { c, w: 1.1 }); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; d.l(x + Math.cos(a) * 8.5, y + Math.sin(a) * 8.5, x + Math.cos(a + 1.9) * 4, y + Math.sin(a + 1.9) * 4, { c, w: 0.9 }); } },
  ENV: (d, x, y, c) => d.p(`M${x - 12},${y + 7} L${x - 8},${y - 8} L${x - 4},${y - 1} L${x + 6},${y - 1} L${x + 11},${y + 7}`, { c, w: 1.1 }),
  LFO: (d, x, y, c) => { d.l(x - 12, y + 4, x + 12, y + 4, { c, w: 1.1 }); d.p(`M${x - 5},${y + 4} l2.5,4 h5 l2.5,-4 M${x},${y + 4} v-10 l4,7`, { c, w: 1 }); },
  DISTORT: (d, x, y, c) => d.p(`M${x - 11},${y + 6} q1,-8 6,-9 l1,-4.5 l2.2,4 l2,-5 l2,5 l2.6,-4 l1,5 q5,2 5,8.5 Z`, { c, w: 1 }),
  ECHO: (d, x, y, c) => d.p(`M${x - 12},${y + 6} q5,-22 10,0 q3.5,-13 7,0 q2.5,-7 5,0`, { c, w: 1.1 }),
  REVERB: (d, x, y, c) => [9.5, 6.5, 3.5].forEach((r) => d.p(`M${x - r},${y + 7} v-${(r * 0.5).toFixed(1)} a${r},${r} 0 0 1 ${2 * r},0 v${(r * 0.5).toFixed(1)}`, { c, w: 1 })),
};
APERCUS.chaine = (d, on, W) => {
  const t = T[1], mode = on("ch-cartes") ? "cartes" : on("ch-schema") ? "schema" : "auj";
  if (mode === "schema") {
    const y = 50, mot = (x, yy, s, c = G.mot) => d.t(x, yy + 2.5, s, { a: "middle", z: 7, c });
    [["OSC 1", 26], ["OSC 2", 50], ["SUB", 74]].forEach(([s, yy]) => { mot(48, yy, s, G.clair); d.p(`M74,${yy} C108,${yy} 100,${y} 132,${y}`, { c: t, w: 1.1 }); });
    const pts = [["FILTER 1", 168], ["FILTER 2", 248], ["AMP", 318], ["DISTORT", 392], ["ECHO", 466], ["REVERB", 540], ["OUT", 612]];
    d.l(132, y, 164, y, { c: t, w: 1.1 });
    pts.forEach(([s, x], i) => {
      mot(x, y - 14, s, i === 0 ? G.blanc : G.clair);
      d.o(x, y, 2.2, { f: i === 0 ? G.blanc : t, c: "none" });
      if (i) d.l(pts[i - 1][1] + 4, y, x - 4, y, { c: t, w: 1.1 });
    });
    [[168, "LFO 2", "CUTOFF +25"], [318, "ENV 1", "VOLUME"]].forEach(([x, a, b]) => { // ce qui mène, en tirets
      mot(x, 104, a, G.clair);
      d.l(x, 96, x, y + 6, { c: G.clair, d: "2 3" });
      d.t(x + 6, 82, b, { z: 5.8 });
    });
    d.p(`M318,${y} C352,${y + 40} 420,${y + 54} 474,${y + 54}`, { c: G.faible, w: 1 });
    d.t(482, y + 56.5, "SEND TO THE ECHO BUS", { z: 6.2 });
    d.t(634, y + 2.5, "−13.2", { z: 6.5, c: G.clair });
    return 118;
  }
  const noms = ["OSC", "FILTER", "ENV", "LFO", "DISTORT", "ECHO", "REVERB"];
  const vals = ["TRI × 2", "DS LP · 98 HZ", "A 1 · D 56", "→ CUTOFF", "34 %", "1/8 · 30 %", "HALL · 1.8 S"];
  const allume = [1, 1, 1, 0, 1, 1, 1], niv = [0.5, 0.42, 0.42, 0.42, 0.95, 0.7, 0.66];
  const yl = 50, pas = 88, xa = 64;
  d.l(24, yl, W - 60, yl, { c: t, w: 1.2 });
  d.t(W - 46, yl + 4.5, "+", { c: G.blanc, z: 14, w: 300, a: "middle" });
  d.l(W - 34, yl, W - 20, yl, { c: t, w: 1.2 });
  noms.forEach((n, i) => {
    const x = xa + i * pas, choisi = i === 1;
    ICONES[n](d, x, 24, choisi ? G.blanc : G.mot);
    d.o(x, yl, choisi ? 2.3 : 1.2, { f: choisi ? G.blanc : G.fond, c: "none" });
    d.t(x, yl + 16, n, { a: "middle", z: 7.5, c: choisi ? G.blanc : G.mot, w: choisi ? 700 : 500 });
    if (choisi) d.l(x - 15, yl + 21, x + 15, yl + 21, { c: t, w: 1.4 });
    if (mode === "cartes") {
      d.o(x - lg(n) / 2 - 6, yl + 13.5, 1.9, allume[i] ? { f: t, c: "none" } : { c: G.mot, w: 0.9 });
      d.t(x, yl + 33, vals[i], { a: "middle", z: 6, c: allume[i] ? G.clair : G.faible });
      const xm = x + pas / 2, chaud = niv[i] > 0.9;
      d.l(xm, yl - 3, xm, yl - 3 - niv[i] * 17, { c: chaud ? G.rouge : G.clair, w: 2.2 });
      if (chaud) d.t(xm + 5, yl - 13, "HOT", { z: 5.5, c: G.rouge });
    }
    if (on("ch-glisser") && i === 5) {
      d.t(x - 44, yl + 16, n, { a: "middle", z: 7.5, c: G.fond });
      d.p(`M${x - 18},${yl + 38} h-30 m0,0 l4,-3 m-4,3 l4,3`, { c: G.clair, w: 1 });
      d.t(x - 12, yl + 40.5, "DRAG", { z: 5.5, c: G.clair });
    }
  });
  return mode === "cartes" || on("ch-glisser") ? 96 : 78;
};

// --- 9. SOUND : voir le son ------------------------------------------------------------------------------------------
APERCUS.voir = (d, on, W) => {
  const t = T[1];
  const gauche = on("s-onde") ? 172 : 0, droite = on("s-env") || on("s-lfo") || on("s-liens") ? 184 : 0;
  const x0 = 30 + gauche, x1 = W - 30 - droite, y0 = 20, y1 = 138, w = x1 - x0, hh = y1 - y0;
  [0.18, 0.5, 0.82].forEach((k, i) => { const x = x0 + w * k; d.l(x, y0, x, y1, { c: G.eteint }); d.t(x + 4, y1 + 11, ["100", "1K", "10K"][i], { z: 6 }); });
  d.l(x0, y1, x1, y1, { c: G.fond });
  const pts = (fn) => Array.from({ length: 61 }, (_, k) => [x0 + k / 60 * w, y1 - fn(k / 60) * hh]);
  const trace = (ps) => ps.map(([x, y], k) => (k ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const bruit = (u, s) => Math.sin(u * 37 + s) * 0.04 + Math.sin(u * 91 + s * 2) * 0.03;
  const avant = (u) => Math.max(0, 0.74 - u * 0.5 + bruit(u, 1)) * (u > 0.93 ? (1 - u) / 0.07 : 1);
  const apres = (u) => Math.max(0, (0.78 - u * 0.5 + bruit(u, 2)) * (u < 0.22 ? 1 : Math.max(0, 1 - (u - 0.22) * 1.7)));
  const A = pts(avant), B = pts(apres);
  if (on("s-avant")) {
    d.p(trace(A) + " " + B.slice().reverse().map(([x, y]) => "L" + x.toFixed(1) + "," + y.toFixed(1)).join(" ") + " Z", { f: t, c: "none", fo: 0.12 });
    d.t(x0 + w * 0.66, y0 + 56, "−14 DB ABOVE 1K", { z: 6.5, c: G.blanc, a: "middle" });
  }
  d.p(trace(A), { c: G.faible, w: 1 });
  d.p(trace(B), { c: t, w: 1.5 });
  d.t(x1, y0 + 2, "BEFORE", { a: "end", z: 6, c: G.faible });
  d.t(x1 - 40, y0 + 2, "AFTER", { a: "end", z: 6, c: t });
  if (on("s-filtre")) {
    const fc = 0.18, rep = (u) => (u < fc - 0.07 ? 0.6 : u < fc ? 0.6 + (u - (fc - 0.07)) / 0.07 * 0.26 : Math.max(0, 0.86 - (u - fc) * 2.3));
    d.p(trace(pts(rep)), { c: G.blanc, w: 1.2 });
    d.o(x0 + fc * w, y1 - 0.86 * hh, 3, { f: "#000", c: G.blanc, w: 1.3 });
    d.t(x0 + fc * w + 8, y1 - 0.86 * hh - 3, "DS LP · 98 HZ · RESO 74", { z: 6, c: G.blanc });
  }
  if (on("s-onde")) {
    const sx = 30, sw = 150, my = (y0 + y1) / 2;
    d.l(sx, my, sx + sw, my, { c: G.eteint });
    let p = "";
    for (let k = 0; k <= 90; k++) { const a = k / 90 * Math.PI * 4, v = (Math.sin(a) + 0.42 * Math.sin(2 * a + 0.4) + 0.2 * Math.sin(3 * a + 0.9)) / 1.45; p += (k ? " L" : "M") + (sx + k / 90 * sw).toFixed(1) + "," + (my - v * 44).toFixed(1); }
    d.p(p, { c: t, w: 1.4 });
    d.t(sx, y0 + 2, "THE WAVE · AFTER FILTER", { z: 6, c: G.clair });
    d.t(sx, y1 + 11, "2 CYCLES", { z: 6 });
  }
  let yr = y0;
  const xr = W - 30 - 160;
  if (on("s-env")) {
    d.t(xr, yr + 2, "ENV 1 · VOLUME", { z: 6, c: G.clair });
    const b = yr + 38;
    d.p(`M${xr},${b} L${xr + 8},${b - 26} L${xr + 40},${b - 13} L${xr + 110},${b - 13} L${xr + 150},${b}`, { c: G.blanc, w: 1.2 });
    animer(animer(d.o(xr + 8, b - 26, 2.5, { f: t, c: "none" }), "cx", `${xr};${xr + 8};${xr + 40};${xr + 110};${xr + 150}`, "2.2s"), "cy", `${b};${b - 26};${b - 13};${b - 13};${b}`, "2.2s");
    [["A 1 MS", 0], ["D 56", 34], ["S 49 %", 70], ["R 14", 126]].forEach(([s, dx]) => d.t(xr + dx, b + 9, s, { z: 5.3 }));
    yr += 58;
  }
  if (on("s-lfo")) {
    d.t(xr, yr + 2, "LFO 2  →  CUTOFF 25 %", { z: 6, c: G.clair });
    let p = "";
    for (let k = 0; k <= 50; k++) p += (k ? " L" : "M") + (xr + k * 3).toFixed(1) + "," + (yr + 17 - Math.sin(k / 50 * Math.PI * 4) * 7).toFixed(1);
    d.p(p, { c: t, w: 1.2 });
    animer(animer(d.l(xr + 40, yr + 8, xr + 40, yr + 26, { c: G.blanc, w: 1 }), "x1", `${xr};${xr + 150}`, "3s"), "x2", `${xr};${xr + 150}`, "3s");
    yr += 36;
  }
  if (on("s-liens")) {
    d.t(xr, yr + 2, "WHAT MOVES WHAT", { z: 6, c: G.clair });
    [["LFO 2", "CUTOFF", "+25"], ["ENV 2", "CUTOFF", "+9"], ["VEL", "VOLUME", "+40"]].forEach(([a, b, c], i) => {
      const y = yr + 15 + i * 10.5;
      d.t(xr, y, a, { z: 6.2, c: G.blanc });
      d.t(xr + 36, y, "→  " + b, { z: 6.2 });
      d.t(xr + 150, y, c, { z: 6.2, a: "end", c: G.clair });
    });
    yr += 48;
  }
  let H = Math.max(156, yr + 10);
  if (on("s-notes")) {
    const kw = (W - 60) / 28;
    d.r(30, H, W - 60, 16, { c: G.fond, rx: 2 });
    for (let k = 1; k < 28; k++) d.l(30 + k * kw, H + 6, 30 + k * kw, H + 16, { c: G.fond });
    [3, 7, 10].forEach((k) => d.r(30 + k * kw + 1, H + 1, kw - 2, 14, { f: t, c: "none", fo: 0.6 }));
    d.t(30, H + 27, "THE SEQUENCER LIGHTS THE KEYS", { z: 5.8 });
    H += 34;
  }
  return H;
};

// --- 10. La banque ---------------------------------------------------------------------------------------------------
APERCUS.banque = (d, on, W) => {
  const t = T[1], mode = on("q-lignes") ? "lignes" : on("q-ciel") ? "ciel" : "auj";
  d.t(10, 14, "TYPE A NAME", { z: 7, c: G.fond });
  d.l(10, 19, 118, 19, { c: G.fond });
  if (on("q-survol")) {
    d.p(`M${W - 98},9 h3 l4,-3 v10 l-4,-3 h-3 Z M${W - 88},8 q3,3 0,6`, { c: G.clair, w: 1 });
    d.t(W - 10, 14, "HOVER TO HEAR", { a: "end", z: 6, c: G.clair });
  }
  const onglets = [];
  if (on("q-fav")) onglets.push("★ FAVORITES", "RECENT");
  if (on("q-proche")) onglets.push("CLOSE TO REESE");
  onglets.push("ALL", "PADS", "BASSES", "KEYS", "LEADS", "BELLS", "PERC", "FX");
  let x = 10;
  for (const o of onglets) {
    const l = lg(o, 6.2);
    if (x + l > W - 10) break;
    d.t(x, 34, o, { z: 6.2, c: o === "BASSES" ? G.blanc : o.startsWith("★") || o === "RECENT" || o.startsWith("CLOSE") ? G.clair : G.mot, w: o === "BASSES" ? 700 : 500 });
    if (o === "BASSES") d.l(x, 38.5, x + l, 38.5, { c: t, w: 1.4 });
    x += l + 12;
  }
  let y = 46;
  if (on("q-tags")) {
    let xt = 10;
    ["DARK", "BRIGHT", "SOFT", "DIRTY", "WOOD", "METAL", "WIDE", "BREATH"].forEach((s, i) => {
      d.t(xt, y + 6, s, { z: 6, c: i === 0 ? G.blanc : G.mot, w: i === 0 ? 700 : 500 });
      d.l(xt, y + 10, xt + lg(s, 6), y + 10, { c: i === 0 ? G.blanc : G.eteint, w: i === 0 ? 1.3 : 1 });
      xt += lg(s, 6) + 12;
    });
    y += 18;
  }
  const choisi = "Basse tenue";
  const sombres = BASSES.filter((b) => !on("q-tags") || b[3] < 135); // DARK allumé : les moins brillantes
  if (mode === "auj") {
    const noms = sombres.map((b) => b[0]);
    for (let i = 0; i < Math.min(27, noms.length); i++) {
      const n = noms[i], cx = 10 + (i % 3) * 114, cy = y + 12 + Math.floor(i / 3) * 14, pris = n === choisi;
      d.t(cx, cy, sansAccent(n), { z: 7, c: pris ? G.blanc : G.clair });
      if (pris) d.l(cx, cy + 4, cx + lg(n, 7), cy + 4, { c: t, w: 1.2, d: "1.5 2.5" });
    }
    return y + 12 + 9 * 14;
  }
  if (mode === "lignes") {
    sombres.slice(0, 9).forEach(([nom, mots, duree, , forme], i) => {
      const cy = y + 14 + i * 17, pris = nom === choisi;
      d.t(10, cy, "★", { z: 7.5, c: i === 3 || i === 5 ? G.blanc : G.eteint, e: 0 });
      d.t(24, cy, sansAccent(nom), { z: 7.2, c: pris ? G.blanc : G.clair, w: pris ? 700 : 500 });
      if (pris) d.l(24, cy + 4, 24 + lg(nom, 7.2), cy + 4, { c: t, w: 1.2, d: "1.5 2.5" });
      d.t(118, cy, mots.replace(", ", " · "), { z: 6, c: G.mot });
      d.l(236, cy + 0.5, 236 + 65, cy + 0.5, { c: G.eteint });
      d.p(forme.map((v, k) => (k ? "L" : "M") + (236 + k * 13) + "," + (cy - v * 0.1).toFixed(1)).join(" "), { c: pris ? t : G.clair, w: 1.1 });
      d.t(W - 10, cy, (duree / 1000).toFixed(1) + " S", { a: "end", z: 6, c: G.mot });
    });
    return y + 14 + 9 * 17;
  }
  // le ciel : sombre à gauche, brillant à droite ; pincé en bas, tenu en haut
  const cx0 = 26, cx1 = W - 16, cy0 = y + 12, cy1 = y + 152;
  d.l(cx0, cy1, cx1, cy1, { c: G.eteint });
  d.l(cx0, cy0, cx0, cy1, { c: G.eteint });
  d.t(cx0, cy1 + 11, "DARK", { z: 6 }); d.t(cx1, cy1 + 11, "BRIGHT", { z: 6, a: "end" });
  d.t(cx0 + 5, cy0 + 4, "HELD", { z: 6 }); d.t(cx0 + 5, cy1 - 5, "PLUCKED", { z: 6 });
  const place = ([, , , bril, forme]) => [cx0 + 14 + (Math.log(bril) - Math.log(50)) / (Math.log(1000) - Math.log(50)) * (cx1 - cx0 - 28), cy1 - 10 - (forme.reduce((a, b) => a + b, 0) / 600) * (cy1 - cy0 - 24)];
  const dits = ["Gouffre", "Basse tenue", "Contrebasse", "Reese", "Phare", "Ferraille", "Octet", "Dub"];
  const fil = BASSES.filter((b) => dits.includes(b[0])).map(place).sort((a, b) => a[0] - b[0]);
  d.p(fil.map(([px, py], k) => (k ? "L" : "M") + px.toFixed(1) + "," + py.toFixed(1)).join(" "), { c: G.eteint, w: 0.9 });
  BASSES.forEach((b) => {
    const [px, py] = place(b), dit = dits.includes(b[0]), pris = b[0] === choisi;
    if (on("q-tags") && b[3] >= 135) { d.o(px, py, 0.9, { f: G.eteint, c: "none" }); return; }
    d.o(px, py, dit ? 1.7 : 1.1, { f: pris ? G.blanc : dit ? G.clair : G.faible, c: "none" });
    if (pris) d.o(px, py, 5.5, { c: t, w: 1.2 });
    if (dit) d.t(px + (pris ? 9 : 5), py + (b[0] === "Reese" ? 9 : -4), sansAccent(b[0]), { z: 5.6, c: pris ? G.blanc : G.mot });
  });
  return cy1 + 18;
};

// --- 11. MIX ---------------------------------------------------------------------------------------------------------
APERCUS.mix = (d, on, W) => {
  const noms = [["WARM WIDE", "CHORDS"], ["MAMMOTH", "BASS"], ["WANDERING", "ARP"], ["WHISTLING", "MELODY"], ["ALL", ""]];
  const courts = ["WARM", "MAMMO", "WANDER", "WHISTLI", "ALL"];
  const vols = ["−12.6", "−13.6", "−14.6", "−15.6", "0"], niv = [0.62, 0.78, 0.5, 0.44, 0.72];
  const pan = [0, -0.3, 0.12, 0], ech = [0.05, 0.5, 0.7, 0.3], rev = [0.2, 0.05, 0.6, 0.5];
  const ditPan = ["C", "L30", "R12", "C"], ditEch = ["OFF", "−12", "−7", "−18"], ditRev = ["−24", "OFF", "−9", "−12"];
  const xs = [82, 140, 198, 256, 318];
  let y = 0;
  if (on("m-spectres")) {
    const sx = 56, sw = W - 70;
    [0, 1, 2, 3].forEach((i) => {
      const c = [0.2, 0.08, 0.5, 0.65][i];
      let p = "";
      for (let k = 0; k <= 40; k++) { const u = k / 40, v = Math.exp(-Math.pow((u - c) / 0.16, 2)) * (0.55 + i * 0.08) + Math.sin(u * 40 + i) * 0.03; p += (k ? " L" : "M") + (sx + u * sw).toFixed(1) + "," + (40 - Math.max(0, v) * 34).toFixed(1); }
      d.p(p, { c: T[i], w: 1.1 });
    });
    let p = "";
    for (let k = 0; k <= 40; k++) { const u = k / 40; p += (k ? " L" : "M") + (sx + u * sw).toFixed(1) + "," + (40 - (0.8 - u * 0.45 + Math.sin(u * 23) * 0.05) * 34).toFixed(1); }
    d.p(p, { c: G.blanc, w: 1.3 });
    d.l(sx, 40, sx + sw, 40, { c: G.eteint });
    y = 46;
  }
  xs.forEach((x, i) => {
    if (on("m-noms")) { d.t(x, y + 11, noms[i][0], { a: "middle", z: 5.6, c: i === 0 ? G.blanc : G.clair, w: i === 0 ? 700 : 500 }); d.t(x, y + 19, noms[i][1], { a: "middle", z: 5.6, c: i === 0 ? G.blanc : G.clair, w: i === 0 ? 700 : 500 }); }
    else d.t(x, y + 14, courts[i], { a: "middle", z: 7, c: i === 0 ? G.blanc : G.clair, w: i === 0 ? 700 : 500 });
    if (i === 0) d.l(x - 14, y + 23, x + 14, y + 23, { c: T[0], w: 1.4 });
  });
  y += 24;
  if (on("m-chaine")) { ["REVERB · COMP", "COMP", "ECHO", "—", "EQ · GLUE"].forEach((s, i) => d.t(xs[i], y + 10, s, { a: "middle", z: 5.2, c: G.mot })); y += 12; }
  [["PAN", pan, ditPan], ["ECHO", ech, ditEch], ["REVERB", rev, ditRev]].forEach(([nom, v, dit], r) => {
    const yy = y + 12 + r * 12;
    d.t(8, yy + 2, nom, { z: 6 });
    for (let i = 0; i < 4; i++) {
      const x = xs[i], a = x - 14, b = x + 14, xp = r === 0 ? x + v[i] * 14 : a + v[i] * 28;
      d.l(a, yy, b, yy, { c: G.fond });
      d.o(xp, yy, 1.5, { f: G.blanc, c: "none" });
      if (on("m-valeurs")) d.t(b + 3, yy + 2, dit[i], { z: 5, c: G.clair, e: 0.3 });
    }
  });
  // ce qui sort : l'intensité
  d.n(xs[4], y + 16, "−13.2", { a: "middle", z: 11 });
  d.t(xs[4], y + 26, on("m-cible") ? "LUFS" : "LOUDNESS", { a: "middle", z: 5.2 });
  if (on("m-cible")) { d.l(xs[4] - 20, y + 33, xs[4] + 20, y + 33, { c: G.fond, w: 1.6 }); d.l(xs[4] - 2, y + 33, xs[4] + 12, y + 33, { c: G.clair, w: 3 }); d.o(xs[4] + 8, y + 33, 1.8, { f: G.blanc, c: "none" }); d.t(xs[4], y + 42, "AIM −14", { a: "middle", z: 5, c: G.clair }); }
  y += 48;
  d.t(8, y + 2, "VOLUME", { z: 6 });
  xs.forEach((x, i) => d.t(x, y + 2, vols[i] + (on("v-unite") ? " DB" : ""), { a: "middle", z: 6, c: i === 0 ? G.blanc : G.mot, e: 0.3 }));
  const yt = y + 12, yb = y + 100, part = (v) => (parseFloat(v.replace("−", "-")) + 60) / 66;
  if (on("m-echelle")) [0, -6, -12, -24, -48].forEach((db) => {
    const yy = yb - (db + 60) / 66 * (yb - yt);
    d.t(44, yy + 2, db === 0 ? "0" : "−" + -db, { a: "end", z: 5.2, c: G.faible, e: 0.2 });
    xs.forEach((x) => d.l(x - 4, yy, x + 4, yy, { c: G.fond }));
  });
  xs.forEach((x, i) => {
    const t = i < 4 ? T[i] : G.blanc, yk = yb - part(vols[i]) * (yb - yt), ym = yb - niv[i] * (yb - yt);
    d.l(x, yt, x, yb, { c: G.fond });
    d.l(x - 7, yk, x + 7, yk, { c: G.blanc, w: 2 });
    animer(d.l(x + 6, yb, x + 6, ym, { c: t, w: 1.8 }), "y2", `${ym};${ym + (yb - ym) * 0.4};${ym}`, TEMPS);
    if (on("m-crete")) { d.l(x + 3.5, ym - 6, x + 8.5, ym - 6, { c: t, w: 1.2 }); if (i === 1) d.o(x + 6, yt - 3, 1.9, { f: G.rouge, c: "none" }); }
    if (on("m-baisse") && (i === 1 || i === 4)) { const l = i === 1 ? 14 : 24; d.l(x - 6, yt, x - 6, yt + l, { c: G.ambre, w: 1.8 }); d.t(x - 10, yt + l + 2, i === 1 ? "−3" : "−5", { a: "end", z: 5, c: G.ambre, e: 0.2 }); }
  });
  y = yb + 12;
  [["MUTE", "M"], ["SOLO", "S"]].forEach(([nom, l], r) => {
    d.t(8, y + r * 12, nom, { z: 6 });
    xs.forEach((x, i) => { if (!(r === 1 && i === 4)) d.t(x, y + r * 12, l, { a: "middle", z: 7, c: G.clair }); });
  });
  y += 18;
  if (on("m-largeur")) {
    const x = xs[4];
    d.l(x - 22, y + 6, x + 22, y + 6, { c: G.fond, w: 1.6 });
    d.l(x - 14, y + 6, x + 14, y + 6, { c: G.clair, w: 1.6 });
    d.t(x, y + 16, "WIDTH 82", { a: "middle", z: 5, c: G.clair });
    y += 18;
  }
  return y + 4;
};

// --- 12. LIVE --------------------------------------------------------------------------------------------------------
APERCUS.live = (d, on, W) => {
  const bras = ["CHORDS", "BASS", "ARP", "MELODY", "DRUMS"], xs = [124, 168, 212, 256, 300];
  const scenes = [["INTRO", 8, "A.A..", 0.3], ["VERSE", 16, "AAA.A", 0.75], ["BREAK", 8, "A..B.", 0.35], ["DROP", 16, "ABABA", 1]];
  let y0 = 16;
  if (on("l-suite")) { d.t(10, 15, "DROP IN 2 BARS", { z: 10, c: G.ambre, w: 700 }); y0 = 36; }
  if (on("l-grand")) { d.p(`M${W - 20},7 h6 v6 M${W - 14},7 l-7,7 M${W - 24},17 h-6 v-6`, { c: G.clair, w: 1 }); d.t(W - 36, 15, "STAGE", { a: "end", z: 6.2, c: G.clair }); }
  d.t(92, y0, "BARS", { a: "end", z: 5.6 });
  bras.forEach((b, i) => d.t(xs[i], y0, b, { a: "middle", z: 5.8, c: i === 0 ? G.blanc : G.mot }));
  scenes.forEach(([nom, mes, cases, energie], r) => {
    const y = y0 + 24 + r * 26, joue = r === 1, attend = r === 3;
    d.t(10, y, nom, { z: 8.5, c: joue ? G.blanc : attend ? G.ambre : G.clair, w: joue ? 700 : 500 });
    if (joue) d.l(10, y + 5, 10 + lg(nom, 8.5), y + 5, { c: G.blanc, w: 1.4 });
    if (attend) { d.l(10, y + 5, 10 + lg(nom, 8.5), y + 5, { c: G.ambre, w: 1.2, d: "2.5 2.5" }); if (!on("l-suite")) d.t(50, y, "2", { z: 8, c: G.ambre }); }
    d.t(92, y, joue && on("l-avance") ? "3/16" : String(mes), { a: "end", z: 6.5, c: joue && on("l-avance") ? G.blanc : G.mot });
    [...cases].forEach((c, i) => {
      const x = xs[i];
      if (c === ".") { d.o(x, y - 2.5, 0.7, { f: G.fond, c: "none" }); return; }
      const coul = attend ? G.ambre : joue ? G.blanc : G.mot;
      if (on("l-cases")) {
        const m = MOTIFS[(i + (c === "B" ? 2 : 0)) % MOTIFS.length];
        for (let k = 0; k < 8; k++) d.l(x - 12 + k * 3, y + 1, x - 12 + k * 3, y + 1 - (m[k * 2] === "1" ? 7.5 : 1.5), { c: joue ? T[i] : attend ? G.ambre : G.faible, w: 1.5 });
        d.t(x + 14, y, c, { z: 5.5, c: coul });
      } else {
        d.t(x, y, c, { a: "middle", z: 8.5, c: coul, w: joue ? 700 : 500 });
        if (joue) d.l(x - 7, y + 5, x + 7, y + 5, { c: T[i], w: 1.3 });
      }
    });
    if (on("l-energie")) { d.l(322, y - 2.5, 342, y - 2.5, { c: G.fond, w: 2.2 }); d.l(322, y - 2.5, 322 + energie * 20, y - 2.5, { c: G.clair, w: 2.2 }); }
    if (joue && on("l-avance")) { d.l(10, y + 11, W - 10, y + 11, { c: G.fond, w: 1.3 }); d.l(10, y + 11, 10 + (W - 20) * 3 / 16, y + 11, { c: G.blanc, w: 1.5 }); }
  });
  const yp = y0 + 24 + 4 * 26 + 6, eff = ["BREAK", "ROLL", "FREEZE", "CHOP", "BITS", "FLANGER", "GRAINS", "INFINITE"], touches = "QWERASDF";
  eff.forEach((e, i) => {
    const x = 12 + (i % 4) * 84, y = yp + Math.floor(i / 4) * 32, tenu = on("l-effets") && i === 1;
    d.t(x + 36, y + 11, e, { a: "middle", z: 7.5, c: tenu ? G.blanc : G.clair, w: tenu ? 700 : 500 });
    d.l(x, y + 19, x + 72, y + 19, { c: tenu ? G.blanc : G.fond, w: tenu ? 1.4 : 1 });
    if (!on("l-effets")) return;
    d.r(x, y + 2, 10, 11, { c: G.mot, rx: 2 });
    d.t(x + 5, y + 10.5, touches[i], { a: "middle", z: 6, c: G.clair, e: 0 });
    if (tenu) { d.l(x, y + 19, x + 47, y + 19, { c: T[4], w: 2.6 }); d.t(x + 72, y + 28, "DRUMS · 65 %", { a: "end", z: 5.2, c: G.clair }); }
  });
  return yp + 66;
};

// --- 13. Les feuilles ------------------------------------------------------------------------------------------------
APERCUS.pages = (d, on, W) => {
  const morceaux = [["DEPART", "124 BPM · B MAJOR", "3:12", "TODAY 17:33", 5, [1, 1, 1]], ["NUIT BLANCHE", "170 BPM · A MINOR", "4:48", "YESTERDAY", 8, [0, 1, 1]], ["SEE YOU SOON", "98 BPM · F MAJOR", "2:56", "28 DEC", 6, [1, 0, 1]], ["MAMMOTH", "187.5 BPM · C MAJOR", "10:55", "26 DEC", 8, [0, 0, 1]]];
  let y = 16;
  if (on("p-neuf")) {
    [["TEKNO 170", "1010101011101010"], ["TECHNO 132", "1000100010001010"], ["HOUSE 124", "1000101010001010"], ["AMBIENT 90", "1000000010000000"], ["EMPTY", "0000000000000000"]].forEach(([s, m], i) => {
      const x = 10 + i * 68;
      d.p(`M${x},${y - 7} l6,3.5 l-6,3.5 Z`, { c: G.clair, w: 1 });
      d.t(x + 10, y, s, { z: 5.8, c: i === 0 ? G.blanc : G.clair });
      for (let k = 0; k < 16; k++) d.l(x + k * 3.6, y + 15, x + k * 3.6, y + 15 - (m[k] === "1" ? 8 : 1.2), { c: i === 0 ? T[4] : G.faible, w: 1.4 });
    });
    y += 34;
  }
  d.t(10, y, "THIS MAC · ICLOUD DRIVE", { z: 5.8 });
  ["DS", "PHONE", "MAC"].forEach((s, i) => d.t(W - 84 + i * 32, y, s, { a: "middle", z: 5.8 }));
  y += 8;
  const fiche = on("p-morceaux"), h = fiche ? 37 : 24;
  morceaux.forEach(([nom, sous, duree, quand, nb, app], r) => {
    const yy = y + 12 + r * h;
    d.t(10, yy, nom, { z: 8.5, c: r === 0 ? G.blanc : G.clair, w: r === 0 ? 700 : 500 });
    if (r === 0) d.l(10, yy + 4.5, 10 + lg(nom, 8.5), yy + 4.5, { c: G.blanc, w: 1.3 });
    d.t(10, yy + (fiche ? 13 : 10), fiche ? sous + " · " + duree + " · " + quand : sous.replace("MAJOR", "MAJ").replace("MINOR", "MIN"), { z: 5.4, c: G.mot });
    if (fiche) {
      for (let k = 0; k < nb; k++) d.l(10 + k * 9, yy + 21, 10 + k * 9 + 6, yy + 21, { c: T[k], w: 2 });
      let p = "";
      for (let k = 0; k <= 24; k++) { const v = Math.abs(Math.sin(k * 0.5 + r * 1.7)) * 0.5 + (k > 8 && k < 18 ? 0.4 : 0.1) + (r % 2) * 0.05; p += (k ? " L" : "M") + (178 + k * 2.8).toFixed(1) + "," + (yy + 14 - Math.min(1, v) * 15).toFixed(1); }
      d.p(p, { c: r === 0 ? G.blanc : G.faible, w: 1 });
    }
    app.forEach((a, i) => { const cx = W - 84 + i * 32, cy = yy - 2.5; if (a) { d.o(cx, cy, 3.6, { c: G.clair, w: 1.1 }); d.o(cx, cy, 1.5, { f: G.blanc, c: "none" }); } else d.o(cx, cy, 0.7, { f: G.fond, c: "none" }); });
  });
  y += 12 + morceaux.length * h;
  if (on("p-export")) { d.t(10, y + 4, "EXPORT", { z: 6.5, c: G.blanc, w: 700 }); d.t(50, y + 4, "24 BITS · 48 KHZ", { z: 6 }); d.t(W - 10, y + 4, "110 MB · ABOUT 40 S · −13.2 LUFS", { a: "end", z: 6, c: G.clair }); y += 14; }
  d.t(10, y + 6, "NEW    RENAME    COPY    DELETE    FROM THE DS    EXPORT    SETTINGS", { z: 5.6, c: G.clair });
  return y + 16;
};

// --- 14. Prendre l'app en main ---------------------------------------------------------------------------------------
APERCUS.main = (d, on, W, regle) => {
  const fr = regle("lg-fr"), t = T[1];
  pieuvre(d, 26, 16, 7, { w: 1.1 });
  ["CHORDS", "BASS", "ARP", "MELODY", "DRUMS"].forEach((n, i) => {
    const y = 50 + i * 15;
    d.t(14, y, n, { z: 7, c: i === 1 ? G.blanc : G.clair, w: i === 1 ? 700 : 500 });
    d.l(14, y + 5, 132, y + 5, { c: G.eteint });
    d.l(14, y + 5, 14 + [60, 90, 40, 30, 100][i], y + 5, { c: T[i], w: 1.2 });
  });
  const gx = 170, gy = 40, gw = 330, gh = 84, pc = gw / 16;
  grille(d, gx, gy, gw, gh, 6, 16);
  [[4, 0, 3], [2, 4, 2], [3, 8, 3], [1, 12, 2]].forEach(([r, c, l]) => d.r(gx + c * pc + 1, gy + r * 14 + 2, l * pc - 2, 10, { c: t, rx: 5, w: 1.2 }));
  d.t(gx, 26, "BMAJ7", { c: G.blanc, z: 10 }); d.t(gx + 68, 26, "Bm7", { c: G.faible, z: 10 }); d.t(gx + 112, 26, "D", { c: G.faible, z: 10 });
  d.t(536, 26, "REESE", { c: G.blanc, z: 8, w: 700 });
  [["CUTOFF", "50"], ["RESO", "0"], ["DRIVE", "0"], ["NOISE", "0"]].forEach(([n, v], i) => {
    const x = 552 + i * 42;
    d.t(x, 48, n, { a: "middle", z: 6 });
    d.n(x, 66, v, { a: "middle", z: 15 });
    d.l(x - 15, 72, x + 15, 72, { c: G.eteint, w: 1.2 });
  });
  if (on("t-vide")) { d.t(536, 100, "NO EFFECT YET", { z: 6.5, c: G.clair }); d.t(536, 112, "+ REVERB    + ECHO    + DRIVE", { z: 6.2, c: G.blanc }); }
  else d.t(536, 100, "+  ADD AN EFFECT", { z: 6.5 });
  if (on("t-demo")) { d.t(536, 140, "3 SONGS TO TAKE APART", { z: 6.2, c: G.clair }); d.t(536, 151, "TEKNO · HOUSE · AMBIENT", { z: 5.8, c: G.mot }); }
  if (on("t-curseur")) {
    d.p(`M544,86 h16 M544,86 l3,-3 M544,86 l3,3 M560,86 l-3,-3 M560,86 l-3,3`, { c: G.blanc, w: 1.2 });
    d.p(`M${gx + 22},${gy + 22} l9,-9 l3,3 l-9,9 l-4,1 Z`, { c: G.blanc, w: 1.1 });
  }
  if (on("t-droit")) {
    const mx = gx + 13.6 * pc - 112, my = gy + 28;
    d.r(mx, my, 112, 58, { f: "#101013", c: G.fond, rx: 5 });
    [["VELOCITY  100", ""], ["COPY", "CMD C"], ["DOUBLE", "CMD D"], ["REMOVE", "⌫"]].forEach(([a, b], i) => {
      d.t(mx + 8, my + 14 + i * 12.5, a, { z: 6.4, c: i === 0 ? G.blanc : G.clair });
      d.t(mx + 104, my + 14 + i * 12.5, b, { z: 5.8, a: "end", c: G.mot });
    });
  }
  if (on("t-tour")) {
    const cx = gx + 6.5 * pc, cy = gy + 5 * 14 + 7;
    animer(d.o(cx, cy, 10, { c: G.blanc, w: 1.4 }), "r", "10;14;10", "1.6s");
    d.r(cx - 24, cy + 22, 256, 24, { f: "#0e0e10", c: G.fond, rx: 6 });
    d.t(cx - 14, cy + 37.5, "2 / 6", { z: 7, c: G.blanc, w: 700 });
    d.ph(cx + 18, cy + 37.5, fr ? "Clique un pas pour écrire une note." : "Click a step to write a note.", { z: 8, c: G.blanc });
    d.t(cx + 222, cy + 37.5, "SKIP", { a: "end", z: 6, c: G.mot });
  }
  if (on("t-missions")) {
    d.t(14, 138, "MISSIONS  2 / 12", { z: 6.5, c: G.blanc, w: 700 });
    [["MAKE A BEAT", 1], ["WRITE A BASS", 1], ["MOVE THE FILTER", 0], ["FOUR SCENES", 0]].forEach(([s, fait], i) => {
      const y = 151 + i * 11;
      if (fait) d.p(`M14,${y - 3} l2.5,2.5 l4.5,-5.5`, { c: G.blanc, w: 1.2 });
      else d.o(17.5, y - 2.5, 2.6, { c: G.mot, w: 1 });
      d.t(28, y, s, { z: 6.2, c: fait ? G.mot : G.clair });
    });
  }
  if (on("t-premier")) { d.r(44, 5, 118, 20, { f: "#0e0e10", c: G.fond, rx: 6 }); d.ph(52, 18.5, fr ? "⇧ rend le geste plus fin." : "Shift makes it finer.", { z: 7.6, c: G.blanc }); }
  if (on("t-antiseche")) { d.r(W - 34, 8, 16, 14, { c: G.blanc, rx: 3 }); d.t(W - 26, 18.5, "?", { a: "middle", c: G.blanc, z: 9, w: 700 }); d.t(W - 40, 18, "ALL THE GESTURES", { a: "end", z: 5.8, c: G.clair }); }
  return Math.max(134, on("t-demo") ? 160 : 0, on("t-tour") ? 178 : 0, on("t-missions") ? 196 : 0);
};

// --- 15. Le jeu ------------------------------------------------------------------------------------------------------
APERCUS.jeu = (d, on, W) => {
  // elle, et ses cinq bras
  const cx = 112, noms = ["CHORDS", "BASS", "ARP", "MELODY", "DRUMS"], niv = [0.5, 0.8, 0.3, 0.15, 1];
  noms.forEach((n, i) => {
    const x = 24 + i * 44, y = i % 2 ? 134 : 116, vit = on("j-pieuvre"), e = 1 + niv[i] * 2.4;
    const p = d.p(`M${cx},56 C${cx},${y - 36} ${x},72 ${x},${y - 10}`, { c: vit ? T[i] : G.clair, w: vit ? e : 1.1 });
    if (vit) animer(p, "stroke-width", `${e};1;${e}`, TEMPS);
    d.l(x - 13, y - 10, x + 13, y - 10, { c: G.clair, w: 1.5 });
    d.t(x, y, n, { a: "middle", z: 6.5, c: G.clair });
  });
  pieuvre(d, cx, 34, 14, { regarde: on("j-pieuvre") });
  if (on("j-bravo")) { d.p(`M${cx + 30},26 v-14 l11,4 l-11,4`, { c: G.blanc, w: 1.1 }); d.t(cx + 46, 19, "FIRST EXPORT", { z: 6.5, c: G.blanc, w: 700 }); }
  // un dessin de réglage : l'iris du filtre
  const ix = 366, iy = 74, r = 44, t = T[1];
  d.o(ix, iy, r, { c: G.clair, w: 1.2 });
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; d.l(ix + Math.cos(a) * r, iy + Math.sin(a) * r, ix + Math.cos(a + 1.9) * 18, iy + Math.sin(a + 1.9) * 18, { c: G.clair, w: 1 }); }
  if (on("j-vivant")) {
    animer(d.o(ix, iy, 14, { f: t, c: t, fo: 0.28, w: 1.2 }), "r", "9;19;9", "2.4s");
    d.p(`M${ix - r - 10},${iy - 14} q-6,14 0,28 M${ix + r + 10},${iy - 14} q6,14 0,28`, { c: t, w: 1.1 });
    d.t(ix, iy + r + 28, "LFO 2 OPENS IT", { a: "middle", z: 6, c: G.clair });
  } else d.o(ix, iy, 12, { c: G.faible, w: 1 });
  d.t(ix - r - 26, iy + r + 2, "CUTOFF", { a: "middle", z: 7, c: G.blanc });
  d.n(ix - r - 26, iy + r + 20, "98", { a: "middle", z: 17 });
  const tri = d.p(`M${ix + r + 18},${iy + r - 2} l12,7 l-12,7 Z`, { c: G.blanc, w: 1.3, f: on("j-rythme") ? G.blanc : "none" });
  if (on("j-rythme")) { animer(tri, "fill-opacity", "1;0.1;0.1", TEMPS); d.t(ix + r + 36, iy + r + 8, "VERSE", { z: 6.5, c: G.blanc, w: 700 }); }
  // la grille et les touches
  const gx = 506, gy = 38, gw = 196, t3 = T[3], pc = gw / 8;
  if (on("j-de")) { de(d, gx, 10); d.t(gx + 17, 19, "PATTERN · CHORDS · EFFECTS · SCENE", { z: 5.6, c: G.clair }); }
  grille(d, gx, gy, gw, 60, 5, 8);
  [[1, 0, 2], [3, 3, 1], [2, 5, 2]].forEach(([rr, c, l]) => d.r(gx + c * pc + 1, gy + rr * 12 + 1.5, l * pc - 2, 9, { c: t3, rx: 4.5, w: 1.2 }));
  if (on("j-traces")) {
    [[0, 2, 1], [4, 4, 1], [1, 6, 2]].forEach(([rr, c, l]) => d.r(gx + c * pc + 1, gy + rr * 12 + 1.5, l * pc - 2, 9, { c: G.clair, rx: 4.5, w: 1.1, d: "2 2" }));
    d.t(gx, gy + 70, "JUST PLAYED · CLICK TO KEEP", { z: 5.6, c: G.clair });
  }
  const ky = 122;
  for (let k = 0; k < 8; k++) {
    d.r(gx + k * pc + 1, ky, pc - 2, 30, { c: G.fond, rx: 2 });
    if (on("j-clavier")) d.t(gx + k * pc + pc / 2, ky + 24, "ASDFGHJK"[k], { a: "middle", z: 7.5, c: G.blanc, e: 0 });
  }
  if (on("j-duel")) { d.t(gx, ky + 50, "JAM", { z: 11, c: G.blanc, w: 700 }); d.l(gx, ky + 55, gx + 26, ky + 55, { c: G.blanc, w: 1.4 }); d.t(gx + 36, ky + 50, "A BEAT · A BASS · CHORDS", { z: 5.8, c: G.clair }); }
  return on("j-duel") ? 186 : 162;
};
