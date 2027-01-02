// COMPOSE, vivant : la maquette animée et jouable de l'écran où l'on compose, rangé selon le choix du 2 janvier 2027 :
// la carte du morceau en haut et ses accords section par section, la grille dessous, le son toujours à droite, ce qu'on
// joue toujours en bas. Une seule toile, redessinée à chaque image.
//
// Sa signature, cinq mouvements qui disent tous quelque chose :
//   les bras     elle tient chaque piste d'un bras, qui grossit avec son niveau et se replie quand on la coupe
//   la corde     tout trait est une corde : il vibre quand on le règle, ou quand une note le frappe
//   le courant   le son du bras choisi court sur un fil : de la grille au son, puis à la sortie
//   l'ambre      ce qui attend la mesure marche en tirets, et compte ses temps
//   le trait     rien n'apparaît d'un coup : une note se trace, une section s'écrit de gauche à droite
"use strict";

const LARG = 1440, HAUT = 900;
const GRIS = { blanc: "#ffffff", clair: "#c4c4c4", mot: "#8a8a8a", faible: "#5e5e5e", fond: "#3a3a3a", eteint: "#242424", ambre: "#f7bd63", rouge: "#ff6373" };
const TEINTES = ["#29d6e6", "#84bdff", "#ff9cc5", "#cea5ff", "#6bd6a5", "#ffa57b", "#bdde6b", "#f794ef"];
const CALME = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const X = { bras: 112, ms: 268, fa: 306, fb: 392, vol: 442, carte: 470, carteFin: 1084, grille: 96, grilleFin: 1096, fil: 1122, pan: 1146, fin: 1416 };
const Y = { barre: 36, sections: 112, harm: 138, rang: 172, pasRang: 36, acc: 404, ligne: 442, grille: 458, bas: 700, pasY: 708, bande: 774, bandeFin: 854, touches: 880 };
const PRESETS = { accords: [["FLUTE", 52, 8, 62], ["NACRE", 38, 20, 80], ["ORGUE", 70, 4, 40]], basse: [["REESE", 38, 42, 40], ["SUB", 22, 6, 55], ["BASSE ACIDE", 56, 78, 24]], arpege: [["CHOEUR", 58, 24, 30], ["CLOCHE", 82, 10, 22], ["PHARE", 70, 40, 44]], melodie: [["CAISSE", 64, 12, 46], ["SANS FRETTE", 48, 18, 60], ["OCTET", 90, 6, 18]], kit: [["ROUND · BRIGHT · 808", 50, 0, 50], ["909", 62, 0, 36], ["BETON", 38, 0, 70]] };

const toile = document.getElementById("ecran"), c = toile.getContext("2d");
const U = { M: morceauNeuf(), bras: 1, section: 1, note: null, joue: false, mode: "LOOP", attente: null, jouee: 1, pop: null, avec: false, tire: null, propose: null, sx: 0, sy: 0, molette: null, dit: null, ditA: 0, dernier: 0, bouge: -9 };
let histoire = [], apres = [], cibles = [], maintenant = 0, dt = 0.016;
const lisse = new Map(), cordes = new Map(), nes = new Map(), eclats = new Map(), impulsions = [];
const niveaux = new Array(8).fill(0);
let essuie = -9, fileVue = [];
const regles = []; // ce que le son sait déjà du volume de chaque bras
const tenues = new Map(), allumees = new Map(); // ce qu'on tient sur la bande du bas ; ce que la lecture vient d'y toucher

// --- Le temps : la lecture ---------------------------------------------------------------------------------------------
// pasAbs compte tous les pas depuis le départ ; une section qui prend la suite repart de son premier pas (base).
let seq = 1, pasAbs = 0, base = 0, baseVue = 0, tProchain = 0, tPas0 = 0, mesuresFaites = 0;
const dureePas = () => 60 / U.M.tempo / 4;
function jouer() {
  if (!Son.ouvrir()) return dire("NO SOUND IN THIS BROWSER");
  accorderLeSon();
  U.joue = true; seq = U.jouee = U.section; U.attente = null; pasAbs = 0; base = baseVue = 0; mesuresFaites = 0;
  tPas0 = tProchain = Son.temps() + 0.08;
  fileVue = [];
  U.M.bras.forEach((_, i) => setTimeout(() => pincer("rang" + i, 0.9), i * 55)); // une onde descend les fils des bras
}
function arreter() { U.joue = false; U.attente = null; fileVue = []; }
function ordonnancer() {
  if (!U.joue) return;
  const t = Son.temps();
  const avance = document.hidden ? 1.4 : 0.14; // caché, le navigateur ne nous réveille qu'une fois par seconde
  while (tProchain < t + avance) {
    if ((pasAbs - base) % 16 === 0 && pasAbs > 0) { // une barre de mesure : ce qui attendait part
      mesuresFaites++;
      let vers = null;
      if (U.attente !== null) vers = U.attente;
      else if (U.mode === "SONG" && mesuresFaites >= U.M.sections[seq].mesures) vers = (seq + 1) % U.M.sections.length;
      if (vers !== null) {
        const s = vers, suit = U.attente === null, b0 = pasAbs; // en SONG, la page suit la lecture
        seq = s; mesuresFaites = 0; base = b0;
        fileVue.push({ t: tProchain, faire: () => { U.jouee = s; baseVue = b0; if (U.attente === s) U.attente = null; if (suit) { U.section = s; U.note = null; U.pop = null; essuie = maintenant; } pincer("sec" + s, 1.4); pincer("har" + s, 1.2); } });
      }
    }
    const p = (pasAbs - base) % PAS;
    for (const e of aCePas(U.M, Math.min(seq, U.M.sections.length - 1), p)) {
      const b = U.M.bras[e.i];
      if (b.sorte === "kit") Son.coup(e.i, e.fut, tProchain, e.v, b.m);
      else e.notes.forEach((n) => Son.note(e.i, { accords: "nappe", arpege: "arpege", basse: "basse", melodie: "melodie" }[b.sorte], n, tProchain, e.l * dureePas() * 0.92, e.v, b.m));
      fileVue.push({ t: tProchain, e, p });
    }
    tProchain += dureePas(); pasAbs++;
  }
}
setInterval(ordonnancer, 25);
const absolu = () => (U.joue ? Math.max(0, (Son.temps() - tPas0) / dureePas()) : 0);
/** Où en est la lecture, en pas, depuis le début de la section qu'on entend. */
const position = () => Math.max(0, absolu() - baseVue);

// --- Défaire -----------------------------------------------------------------------------------------------------------
function ecrire(fn) { histoire.push(JSON.stringify(U.M)); if (histoire.length > 80) histoire.shift(); apres = []; fn(U.M); }
/** Ce qu'on a écrit survit à une nouvelle version de la page : elle le rend à l'ouverture. */
const chaud = window.claude && window.claude.hot;
const garde = () => ({ M: U.M, bras: U.bras, section: U.section, mode: U.mode });
function reprendre(d) {
  try {
    if (!d || !d.M || !Array.isArray(d.M.bras) || !Array.isArray(d.M.sections) || !d.M.sections.length || d.M.bras.length !== U.M.bras.length) return;
    if (!d.M.suites) { d.M.suites = { A: d.M.accords }; d.M.sections.forEach((x) => { x.suite = "A"; }); delete d.M.accords; } // d'avant les accords par section
    U.M = d.M; U.bras = Math.max(0, Math.min(U.M.bras.length - 1, d.bras | 0));
    U.section = U.jouee = seq = Math.max(0, Math.min(U.M.sections.length - 1, d.section | 0)); U.mode = d.mode === "SONG" ? "SONG" : "LOOP";
  } catch (e) { U.M = morceauNeuf(); }
}
function defaire(sens) {
  const [de, vers] = sens > 0 ? [apres, histoire] : [histoire, apres];
  if (!de.length) return;
  vers.push(JSON.stringify(U.M));
  U.M = JSON.parse(de.pop());
  U.section = Math.min(U.section, U.M.sections.length - 1); seq = Math.min(seq, U.M.sections.length - 1); U.jouee = Math.min(U.jouee, U.M.sections.length - 1);
  U.note = null; U.pop = null; essuie = maintenant;
}
function dire(s) { U.dit = s; U.ditA = maintenant; }
/** Le son apprend ce qui a changé : le volume de chaque bras, qui est coupé, son écho. Dès qu'il existe, avant la première note. */
function accorderLeSon() {
  if (!Son.existe()) return;
  U.M.bras.forEach((b, i) => { const cle = b.vol + "|" + entendu(U.M, i) + "|" + b.m.space + "|" + U.M.tempo; if (regles[i] !== cle) { regles[i] = cle; Son.regler(i, b.vol, !entendu(U.M, i), b.m.space, dureePas() * 3); } });
}
/** L'éveil : à l'ouverture, elle déroule ses bras l'un après l'autre (de 0 à 1 pour le rang donné). */
let debut = 0;
const eveil = (rang) => (CALME ? 1 : douce((maintenant - debut - 0.15 - rang * 0.11) / 0.55));

// --- Ce qui bouge ------------------------------------------------------------------------------------------------------
function vers(cle, cible, tau = 0.1) {
  let v = lisse.get(cle);
  if (v === undefined || CALME) v = cible;
  else v += (cible - v) * (1 - Math.exp(-dt / tau));
  lisse.set(cle, v);
  return v;
}
function pincer(cle, amp = 1) { if (!CALME) cordes.set(cle, { t0: maintenant, amp }); }
/** Un trait qui vibre comme une corde pincée, puis se calme. */
function corde(cle, x1, x2, y, couleur, epais = 1, alpha = 1) {
  const k = cordes.get(cle);
  let amp = 0;
  if (k) { const d = maintenant - k.t0; amp = k.amp * Math.exp(-d / 0.32) * Math.sin(d * 52); if (d > 1.8) cordes.delete(cle); }
  c.globalAlpha = alpha; c.strokeStyle = couleur; c.lineWidth = epais; c.beginPath(); c.moveTo(x1, y);
  if (Math.abs(amp) < 0.04) c.lineTo(x2, y);
  else { const n = 18, l = x2 - x1, h = Math.min(7, 2.5 + l / 90) * amp; for (let i = 1; i <= n; i++) { const u = i / n; c.lineTo(x1 + u * l, y + Math.sin(Math.PI * u) * h + Math.sin(2 * Math.PI * u) * h * 0.35); } }
  c.stroke(); c.globalAlpha = 1;
}
const douce = (u) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
const rebond = (u) => { u = Math.max(0, Math.min(1, u)); const k = 1.9; return 1 + (k + 1) * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2); };

// --- Dessiner : les pièces ----------------------------------------------------------------------------------------------
function mot(x, y, s, o = {}) {
  c.font = `${o.w || 500} ${o.z || 11}px Jura, "Avenir Next", "Segoe UI", sans-serif`;
  c.fillStyle = o.c || GRIS.mot; c.textAlign = o.a || "left"; c.textBaseline = "alphabetic"; c.globalAlpha = o.o === undefined ? 1 : o.o;
  try { c.letterSpacing = (o.e === undefined ? 1.3 : o.e) + "px"; } catch (e) { /* un navigateur sans cela écrit plus serré */ }
  const t = o.brut ? String(s) : String(s).toUpperCase();
  c.fillText(t, x, y);
  const l = c.measureText(t).width;
  c.globalAlpha = 1;
  return l;
}
/** La largeur d'un mot, sans l'écrire. */
const largeur = (s, z, w = 500, e = 1.3) => { c.font = `${w} ${z}px Jura, "Avenir Next", "Segoe UI", sans-serif`; try { c.letterSpacing = e + "px"; } catch (e) { /* plus serré */ } return c.measureText(s).width; };
const nombre = (x, y, s, o = {}) => mot(x, y, s, { w: 300, z: 26, c: GRIS.blanc, e: 0.5, ...o });
function trait(x1, y1, x2, y2, couleur, epais = 1, alpha = 1, tirets) {
  c.globalAlpha = alpha; c.strokeStyle = couleur; c.lineWidth = epais; c.setLineDash(tirets || []); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
}
function rond(x, y, r, o = {}) { c.globalAlpha = o.o === undefined ? 1 : o.o; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); if (o.f) { c.fillStyle = o.f; c.fill(); } if (o.c) { c.strokeStyle = o.c; c.lineWidth = o.w || 1; c.stroke(); } c.globalAlpha = 1; }
function pilule(x, y, w, h, o = {}) {
  const r = Math.min(h / 2, w / 2, o.r === undefined ? 99 : o.r);
  c.globalAlpha = o.o === undefined ? 1 : o.o; c.beginPath(); c.roundRect(x, y, Math.max(0.5, w), h, r);
  if (o.f) { c.fillStyle = o.f; c.globalAlpha *= o.fo === undefined ? 1 : o.fo; c.fill(); c.globalAlpha = o.o === undefined ? 1 : o.o; }
  if (o.c) { c.strokeStyle = o.c; c.lineWidth = o.w || 1.4; c.setLineDash(o.d || []); c.stroke(); c.setLineDash([]); }
  c.globalAlpha = 1;
}
function cible(x, y, w, h, o) { cibles.push({ x, y, w, h, ...o }); }
const dedans = (z, x, y) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
const survole = (x, y, w, h) => U.sx >= x && U.sx <= x + w && U.sy >= y && U.sy <= y + h;
function signe(i, x, y, col) {
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.5; c.beginPath();
  const s = U.M.bras[i].sorte;
  if (s === "accords") { for (const k of [-4, 0, 4]) { c.moveTo(x - 6, y + k); c.lineTo(x + 6, y + k); } c.stroke(); }
  else if (s === "basse") { c.moveTo(x - 7, y); c.quadraticCurveTo(x - 3.5, y - 9, x, y); c.quadraticCurveTo(x + 3.5, y + 9, x + 7, y); c.stroke(); }
  else if (s === "arpege") { for (const [a, b] of [[-5, 4], [0, 0], [5, -4]]) { c.beginPath(); c.arc(x + a, y + b, 1.3, 0, 7); c.fill(); } }
  else if (s === "melodie") { c.moveTo(x - 7, y + 4); c.lineTo(x - 2, y - 3); c.lineTo(x + 2, y + 1); c.lineTo(x + 7, y - 5); c.stroke(); }
  else { c.arc(x, y, 5.6, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, 2, 0, 7); c.stroke(); }
}

// --- Dessiner : l'écran -----------------------------------------------------------------------------------------------
function barre(pos) {
  mot(36, Y.barre, "DEPART", { c: GRIS.blanc, z: 15, w: 700 });
  c.strokeStyle = GRIS.blanc; c.lineWidth = 1.5; c.beginPath(); c.moveTo(118, Y.barre - 9); c.lineTo(123, Y.barre - 4); c.lineTo(128, Y.barre - 9); c.stroke();
  let x = 600;
  ["COMPOSE", "MIX", "LIVE"].forEach((n, i) => {
    const l = mot(x, Y.barre, n, { c: i === 0 ? GRIS.blanc : survole(x - 6, 12, 80, 36) ? GRIS.clair : GRIS.mot, z: 13.5, w: i === 0 ? 700 : 500 });
    if (i === 0) rond(x + l / 2, Y.barre + 11, 1.6, { f: GRIS.blanc });
    else cible(x - 8, 12, l + 16, 36, { clic: () => dire("THIS MOCK-UP ONLY BUILDS COMPOSE") });
    x += l + 36;
  });
  // défaire, refaire
  [[-1, 1010], [1, 1040]].forEach(([sens, ux]) => {
    const oui = (sens < 0 ? histoire : apres).length > 0, col = oui ? GRIS.blanc : GRIS.fond;
    c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath();
    if (sens < 0) { c.moveTo(ux, Y.barre - 10); c.lineTo(ux + 10, Y.barre - 10); c.arc(ux + 10, Y.barre - 5, 5, -Math.PI / 2, Math.PI / 2); c.lineTo(ux + 3, Y.barre); c.moveTo(ux + 4, Y.barre - 14); c.lineTo(ux, Y.barre - 10); c.lineTo(ux + 4, Y.barre - 6); }
    else { c.moveTo(ux + 15, Y.barre - 10); c.lineTo(ux + 5, Y.barre - 10); c.arc(ux + 5, Y.barre - 5, 5, -Math.PI / 2, Math.PI / 2, true); c.lineTo(ux + 12, Y.barre); c.moveTo(ux + 11, Y.barre - 14); c.lineTo(ux + 15, Y.barre - 10); c.lineTo(ux + 11, Y.barre - 6); }
    c.stroke();
    cible(ux - 6, 12, 28, 36, { clic: () => defaire(sens) });
  });
  // le tempo : on le tire
  const lt = mot(1178, Y.barre, U.M.tempo + " BPM", { a: "right", c: GRIS.blanc, z: 13 });
  corde("tempo", 1178 - lt, 1178, Y.barre + 7, GRIS.fond, 1.2);
  cible(1178 - lt - 6, 12, lt + 12, 36, { curseur: "ns-resize", debut: () => U.M.tempo, glisser: (dx, dy, v0) => { const v = Math.max(70, Math.min(190, Math.round(v0 - dy / 3))); if (v !== U.M.tempo) { const p = absolu(); U.M.tempo = v; tPas0 = Son.temps() - p * dureePas(); tProchain = Math.max(tProchain, Son.temps() + 0.02); pincer("tempo", 0.8); } } });
  const mesure = Math.floor((pos % PAS) / 16) + 1, temps = Math.floor((pos % 16) / 4) + 1;
  mot(1232, Y.barre, U.joue ? mesure + "." + temps : "1.1", { a: "right", z: 12, c: GRIS.mot });
  // LOOP, SONG
  ["LOOP", "SONG"].forEach((m, i) => {
    const xx = 1262 + i * 56, la = U.mode === m, l = mot(xx, Y.barre, m, { z: 11.5, c: la ? GRIS.blanc : GRIS.mot, w: la ? 700 : 500 });
    if (la) corde("mode", xx, xx + l, Y.barre + 7, GRIS.blanc, 1.5);
    cible(xx - 6, 12, l + 12, 36, { clic: () => { U.mode = m; mesuresFaites = 0; pincer("mode", 1); } });
  });
  // lire : le triangle devient un carré
  const k = vers("lire", U.joue ? 1 : 0, 0.07), px = 1392, py = Y.barre - 5, r = 9;
  const tri = [[-r * 0.8, -r], [r, 0], [r, 0], [-r * 0.8, r]], car = [[-r * 0.8, -r * 0.8], [r * 0.8, -r * 0.8], [r * 0.8, r * 0.8], [-r * 0.8, r * 0.8]];
  c.strokeStyle = GRIS.blanc; c.lineWidth = 1.7; c.lineJoin = "round"; c.beginPath();
  tri.forEach((a, i) => { const b = car[i], qx = px + a[0] + (b[0] - a[0]) * k, qy = py + a[1] + (b[1] - a[1]) * k; if (i) c.lineTo(qx, qy); else c.moveTo(qx, qy); });
  c.closePath(); c.stroke();
  if (!U.joue && !CALME) rond(px, py, 17 + Math.sin(maintenant * 2.4) * 2, { c: GRIS.blanc, o: 0.16 + 0.1 * Math.sin(maintenant * 2.4) });
  cible(px - 22, 8, 44, 44, { clic: () => (U.joue ? arreter() : jouer()) });
}

/** Elle : le contour de sa tête et ses yeux carrés sont ceux de l'app (pupitre/ecrans/poulpe.js, la tête du logo, rayon 11),
 *  pas un dessin d'ici. Comme dans la colonne de l'app : un bras par piste, celui qu'on a choisi est blanc et elle le regarde,
 *  sa main tombe sur la piste à chaque note, un bras coupé se range, et elle bat avec la grosse caisse. */
let dernierKick = -9;
const gris = (v) => { const g = Math.round(0x58 + (0xd6 - 0x58) * Math.max(0, Math.min(1, v))); return `rgb(${g},${g},${g})`; };
function pieuvre() {
  const M = U.M, k = 14 / 11, dort = !U.joue && maintenant - U.dernier > 24, souffle = CALME ? 0 : Math.sin(maintenant * 1.3);
  const coup = U.joue ? Math.exp(-(maintenant - dernierKick) / 0.2) : 0, pose = vers("dort", dort ? 1 : 0, 0.5);
  const cx = 54, cy = 114 + 1.7 * coup, ex = 1 + 0.035 * coup + 0.15 * pose, ey = 1 - 0.05 * coup - (0.22 - 0.04 * souffle) * pose + 0.012 * souffle * (1 - pose);
  M.bras.forEach((b, i) => { // ses bras : un par piste, du cou jusqu'à elle
    const oui = entendu(M, i), la = i === U.bras, n = vers("niv" + i, niveaux[i], 0.05), c0 = i < M.bras.length / 2 ? -1 : 1;
    const long = vers("bras" + i, oui ? 1 : 0.42, 0.16) * eveil(i), leve = oui ? (U.joue ? 5 : 2) * (1 - Math.min(1, n * 1.8)) : 0;
    const y = Y.rang + i * Y.pasRang - 5 - leve, ondule = CALME ? 0 : Math.sin(maintenant * 0.9 + i * 1.3) * 3.5, xm = X.bras - 15;
    const part = M.bras.length > 1 ? i / (M.bras.length - 1) : 0, ecart = 11 - 40 * part; // en éventail : le premier part à droite, le dernier fait le grand tour
    const P = [[cx + c0 * 2.6 * k, cy], [cx + ecart + ondule, cy + (y - cy) * 0.5 + 4], [cx + ecart * 0.75 - 8 - ondule * 0.4, y + 1], [xm, y]];
    c.strokeStyle = la ? GRIS.blanc : gris(oui ? 0.18 + n * 0.8 : 0); c.lineWidth = (la ? 1.8 : 1.3) + n * 1.5; c.lineCap = "round"; c.beginPath();
    for (let q = 0; q <= 26; q++) {
      const u = (q / 26) * long, v = 1 - u, x = v * v * v * P[0][0] + 3 * v * v * u * P[1][0] + 3 * v * u * u * P[2][0] + u * u * u * P[3][0];
      const yy = v * v * v * P[0][1] + 3 * v * v * u * P[1][1] + 3 * v * u * u * P[2][1] + u * u * u * P[3][1] + (long < 0.98 ? Math.sin(u * 9 + maintenant * 1.4) * (1 - long) * 5 : 0);
      if (q) c.lineTo(x, yy); else c.moveTo(x, yy);
    }
    c.stroke(); c.lineCap = "butt";
    if (long > 0.97) rond(xm, y, 1.8 + n * 2, { f: TEINTES[i], o: 0.5 + 0.5 * Math.min(1, n * 1.5) }); // sa main, à la couleur de la piste
  });
  // sa tête, d'un côté du cou à l'autre
  const q = 11 * 0.5523, p = (u, v) => [cx + u * k * ex, cy - v * k * ey], courbe = (a, b, d) => c.bezierCurveTo(...p(...a), ...p(...b), ...p(...d));
  c.fillStyle = "#000"; c.strokeStyle = GRIS.blanc; c.lineWidth = 1.7; c.lineJoin = "round"; c.beginPath(); c.moveTo(...p(-3, 0));
  courbe([-3, 4.5], [-11, 8], [-11, 16]); courbe([-11, 16 + q], [-q, 27], [0, 27]); courbe([q, 27], [11, 16 + q], [11, 16]); courbe([11, 8], [3, 4.5], [3, 0]);
  c.fill(); c.stroke();
  // ses yeux : elle regarde le bras choisi, ou la souris quand elle vient de bouger ; elle cligne, et dort si rien ne se passe
  const suit = maintenant - U.bouge < 2.2, bx = suit ? U.sx : X.bras + 60, by = suit ? U.sy : Y.rang + U.bras * Y.pasRang;
  const a = Math.atan2(by - (cy - 14.5 * k), bx - cx), loin = Math.min(1, Math.hypot(bx - cx, by - cy) / 90);
  const du = vers("du", Math.cos(a) * 2.2 * loin, 0.09), dv = vers("dv", -Math.sin(a) * 1.5 * loin, 0.09), clos = pose > 0.5 || (maintenant % 4.6) < 0.11, l = 2 * k * 1.05;
  c.fillStyle = GRIS.blanc; c.strokeStyle = GRIS.blanc; c.lineWidth = 1.25;
  for (const cote of [-1, 1]) {
    const [x, y] = p(cote * 4.5 + du, 14.5 + dv), u = l / 2;
    if (clos) { c.beginPath(); c.moveTo(x - 1.5 * u, y + 0.1 * u); c.bezierCurveTo(x - 0.7 * u, y + 0.75 * u, x + 0.7 * u, y + 0.75 * u, x + 1.5 * u, y + 0.1 * u); c.stroke(); }
    else c.fillRect(x - u, y - u, l, l);
  }
  cible(cx - 22, cy - 44, 44, 50, { clic: () => { U.dernier = maintenant; pincer("tempo", 0.5); dire(U.joue ? "SHE PLAYS WHAT THEY PLAY" : "SPACE TO PLAY"); } });
}

function bras() {
  const M = U.M;
  M.bras.forEach((b, i) => {
    const y = Y.rang + i * Y.pasRang, t = TEINTES[i], la = i === U.bras, oui = entendu(M, i), ev = eveil(i + 1.5);
    cible(X.bras - 20, y - 22, X.ms - X.bras + 12, 36, { clic: () => choisir(i, U.section) });
    if (ev < 1) { c.save(); c.globalAlpha = 1; c.beginPath(); c.rect(0, y - 24, X.bras - 18 + (X.carteFin - X.bras + 40) * ev, 46); c.clip(); }
    signe(i, X.bras, y - 5, oui ? t : GRIS.fond);
    mot(X.bras + 22, y, b.nom, { z: 14.5, c: la ? GRIS.blanc : oui ? GRIS.clair : GRIS.faible, w: la ? 700 : 500 });
    mot(X.bras + 22, y + 13, b.son, { z: 8.5, c: la ? GRIS.clair : GRIS.faible });
    [["M", b.muet, X.ms, "muet"], ["S", b.seul, X.ms + 19, "seul"]].forEach(([l, on, x, cle]) => {
      mot(x, y, l, { z: 12, c: on ? GRIS.blanc : survole(x - 5, y - 16, 18, 22) ? GRIS.clair : GRIS.faible, w: on ? 700 : 500 });
      if (on) trait(x - 1, y + 5, x + 10, y + 5, cle === "muet" ? GRIS.blanc : t, 1.6);
      cible(x - 6, y - 18, 19, 26, { clic: () => { b[cle] = !b[cle]; pincer("vol" + i, 0.7); } });
    });
    // le volume : une corde, son curseur, sa valeur ; dessous, le niveau qui vit
    const part = (b.vol + 40) / 46, xk = X.fa + part * (X.fb - X.fa);
    corde("vol" + i, X.fa, X.fb, y - 5, GRIS.fond, 1.4);
    trait(xk, y - 12, xk, y + 2, oui ? GRIS.blanc : GRIS.faible, 2.2);
    const n = vers("niv" + i, niveaux[i], 0.05);
    if (n > 0.01) trait(X.fa, y + 5, X.fa + n * (X.fb - X.fa), y + 5, t, 2.2);
    mot(X.vol, y, (b.vol > 0 ? "+" : b.vol < 0 ? "−" : "") + Math.abs(b.vol).toFixed(1), { a: "right", z: 11, c: la ? GRIS.blanc : GRIS.clair, e: 0.4 });
    mot(X.vol, y + 11, "DB", { a: "right", z: 7.5, c: GRIS.faible });
    cible(X.fa - 8, y - 20, X.fb - X.fa + 16, 30, { curseur: "ew-resize", debut: () => b.vol, glisser: (dx, dy, v0) => { const v = Math.max(-40, Math.min(6, Math.round((v0 + dx / (X.fb - X.fa) * 46) * 2) / 2)); if (v !== b.vol) { b.vol = v; pincer("vol" + i, 0.6); } } });
    // le fil du bras : de ses mains à la carte
    corde("rang" + i, X.bras - 18, X.carteFin, y + 18, la ? t : GRIS.eteint, la ? 1.3 : 1, la ? 0.55 : 1);
    if (ev < 1) c.restore();
  });
  const yf = Y.rang + M.bras.length * Y.pasRang;
  mot(X.bras + 22, yf - 2, "+   ADD A TRACK", { z: 10, c: survole(X.bras, yf - 18, 180, 24) ? GRIS.clair : GRIS.faible });
  cible(X.bras, yf - 18, 180, 24, { clic: () => dire("EIGHT ARMS AT MOST · NOT IN THIS MOCK-UP") });
}

/** Où commence et combien mesure chaque section sur la carte. */
function colonnes(sections) {
  const total = sections.reduce((a, s) => a + s.mesures, 0), lw = (X.carteFin - X.carte - 96) / Math.max(48, total);
  let x = X.carte;
  return sections.map((s) => { const r = [x, s.mesures * lw]; x += s.mesures * lw; return r; });
}
function carte(pos) {
  const M = U.M, prop = U.propose, sections = prop || M.sections, cols = colonnes(sections);
  const tirets = prop ? [3, 4] : null, marche = CALME ? 0 : -(maintenant * 26) % 14;
  sections.forEach((s, k) => {
    const [x, w] = cols[k], la = !prop && k === U.section, joue = !prop && U.joue && k === U.jouee, attend = !prop && U.attente === k;
    const ne = prop ? douce((maintenant - prop.t0 - k * 0.07) / 0.25) : 1;
    if (joue) { c.fillStyle = GRIS.blanc; c.beginPath(); c.moveTo(x, Y.sections - 10); c.lineTo(x + 8, Y.sections - 5.5); c.lineTo(x, Y.sections - 1); c.fill(); }
    mot(x + (joue ? 13 : 0), Y.sections, s.nom, { z: 12.5, c: attend ? GRIS.ambre : la ? GRIS.blanc : survole(x, Y.sections - 18, w - 8, 26) ? GRIS.blanc : GRIS.clair, w: la || attend ? 700 : 500, o: ne });
    // sa longueur en mesures ; dans une colonne étroite sa largeur la dit déjà, et le compte de ce qui attend passe au-dessus
    if (w >= 84) mot(x + w - 12, Y.sections, attend ? tempsAvant(pos) : s.mesures, { a: "right", z: 10, c: attend ? GRIS.ambre : GRIS.mot, o: ne });
    else if (attend) mot(x + w - 12, Y.sections - 13, tempsAvant(pos), { a: "right", z: 10, c: GRIS.ambre });
    if (attend) { c.lineDashOffset = marche; trait(x, Y.sections + 9, x + w - 12, Y.sections + 9, GRIS.ambre, 1.8, 1, [7, 7]); c.lineDashOffset = 0; }
    else if (prop) trait(x, Y.sections + 9, x + (w - 12) * ne, Y.sections + 9, GRIS.clair, 1.2, 0.9, tirets);
    else corde("sec" + k, x, x + w - 12, Y.sections + 9, la ? GRIS.blanc : GRIS.fond, la ? 1.8 : 1);
    if (!prop) cible(x - 2, Y.sections - 20, w - 6, 34, { clic: () => choisir(U.bras, k) });
    // ce que chaque bras y joue
    M.bras.forEach((b, i) => {
      const y = Y.rang + i * Y.pasRang, l = s.joue[i], cx = x, cw = w - 12, pris = la && i === U.bras;
      if (!prop) cible(cx - 2, y - 20, w - 4, 34, { clic: () => choisir(i, k) });
      if (!l) { rond(cx + 6, y - 2, 1.3, { f: GRIS.fond }); return; }
      const meme = k > 0 && sections[k - 1].joue[i] === l, t = TEINTES[i], motif = b.motifs[l] || [];
      const vif = entendu(M, i) ? (la ? 1 : 0.55) : 0.22;
      trait(meme ? cx - 12 : cx, y + 6, cx + cw * ne, y + 6, t, pris ? 3 : 2, vif, tirets); // le même motif qu'à gauche : le trait continue
      const vus = new Set(motif.map((e) => Math.floor(e.p / 2)));
      const touche = joue && entendu(M, i) ? Math.floor((pos % PAS) / 2) : -1; // le trait que la lecture touche
      for (let n = 0; n < 16; n++) if (vus.has(n)) { const xx = cx + 3 + n * Math.min(9, (cw - 8) / 16), la2 = n === touche; if (xx < cx + cw * ne) trait(xx, y + 2, xx, y - (la2 ? 11 : 7), la2 ? GRIS.blanc : t, la2 ? 2 : 1.6, la2 ? 1 : vif * 0.9); }
    });
    if (joue) { const u = U.mode === "SONG" && U.attente === null ? pos / (s.mesures * 16) : (pos % PAS) / PAS; const xp = x + Math.min(1, u) * (w - 12); trait(xp, Y.sections + 14, xp, Y.rang + (M.bras.length - 1) * Y.pasRang + 12, GRIS.blanc, 1.2, 0.85); }
  });
  harmonie(sections, cols, pos, prop);
  const [xd, wd] = cols[cols.length - 1], xf = xd + wd + 6;
  if (prop) {
    const garder = () => { ecrire((m) => { m.sections = sections.map((x) => ({ nom: x.nom, mesures: x.mesures, suite: x.suite, joue: [...x.joue] })); }); U.propose = null; U.attente = null; U.section = seq = U.jouee = 2; mesuresFaites = 0; essuie = maintenant; dire("A SONG IN SIX SECTIONS · CMD Z TAKES IT BACK"); };
    [["KEEP", garder], ["BACK", () => { U.propose = null; }]].forEach(([m, f], i) => {
      const l = mot(xf + i * 52, Y.sections, m, { z: 11.5, c: i === 0 ? GRIS.blanc : GRIS.clair, w: i === 0 ? 700 : 500 });
      cible(xf + i * 52 - 6, Y.sections - 20, l + 12, 32, { clic: f });
    });
  } else {
    mot(xf, Y.sections + 3, "+", { z: 21, c: survole(xf - 6, Y.sections - 20, 26, 30) ? GRIS.blanc : GRIS.clair, w: 300 });
    cible(xf - 6, Y.sections - 20, 26, 32, { clic: dupliquer });
    const l = mot(xf + 28, Y.sections, "ARRANGE", { z: 10.5, c: survole(xf + 22, Y.sections - 20, 84, 30) ? GRIS.blanc : GRIS.clair });
    trait(xf + 28, Y.sections + 7, xf + 28 + l, Y.sections + 7, GRIS.clair, 1, 1, [2, 3]);
    cible(xf + 22, Y.sections - 20, l + 12, 32, { clic: () => { U.propose = arranger(M, U.section); U.propose.t0 = maintenant; dire("A PROPOSAL · KEEP IT OR GO BACK"); } });
  }
  if (prop) return;
  // le seul cadre : la case choisie. Et la loupe : deux traits qui l'ouvrent sur la grille
  const [sx, sw] = cols[U.section], yy = Y.rang + U.bras * Y.pasRang;
  const fx = vers("cx", sx - 7, 0.07), fw = vers("cw", sw, 0.07), fy = vers("cy", yy - 15, 0.07);
  pilule(fx, fy, fw, 30, { c: GRIS.blanc, w: 1.5, r: 5 });
  const yh = Y.acc - 30, yb = Y.rang + (M.bras.length - 1) * Y.pasRang + 18;
  c.strokeStyle = GRIS.blanc; c.lineWidth = 1; c.globalAlpha = 0.24; c.beginPath();
  c.moveTo(fx + 4, fy + 30); c.lineTo(fx + 4, yb); c.bezierCurveTo(fx + 4, yb + 30, X.grille, yh - 30, X.grille, yh);
  c.moveTo(fx + fw - 4, fy + 30); c.lineTo(fx + fw - 4, yb); c.bezierCurveTo(fx + fw - 4, yb + 30, X.grilleFin, yh - 30, X.grilleFin, yh);
  c.stroke(); c.globalAlpha = 1;
}
/** La ligne des accords, sous le nom des sections : chacune a les siens, ses degrés à la place où ils tombent. La même suite
 *  qu'à gauche : le trait continue, comme pour les motifs. On tire la ligne d'une section sur une autre pour qu'elle joue les
 *  mêmes. Ce qui suit les accords de la section choisie s'éclaire avec elle. */
function harmonie(sections, cols, pos, prop) {
  const M = U.M, y = Y.harm, avec = avecElles(), vers0 = U.tire ? sectionA(U.sx, U.sy) : -1;
  const aide = survole(X.bras + 16, y - 14, 220, 22);
  mot(X.bras + 22, y, "HARMONY", { z: 10.5, c: aide ? GRIS.clair : GRIS.mot });
  mot(X.ms, y, NOTES[TON] + " MAJOR", { z: 10.5, c: GRIS.clair });
  cible(X.bras + 16, y - 14, 220, 22, { clic: () => dire("PULL THE CHORDS OF A SECTION ONTO ANOTHER TO SHARE THEM") });
  sections.forEach((s, k) => {
    const [x, w] = cols[k], cw = w - 12, la = !prop && k === U.section, vise = U.tire && k === vers0 && k !== U.tire.de;
    const suite = M.suites[vise ? sections[U.tire.de].suite : s.suite], gauche = !vise && k > 0 && sections[k - 1].suite === s.suite;
    const pareille = !prop && s.suite === sections[U.section].suite, blanche = vise || la || (avec && pareille);
    const ne = prop ? douce((maintenant - prop.t0 - k * 0.07) / 0.25) : 1, ecart = Math.min(9, (cw - 8) / 16), lieu = (p) => x + 3 + p / 2 * ecart;
    const ici = !prop && !vise && U.joue && k === U.jouee ? accordAu(M, k, Math.floor(pos % PAS)) : null;
    if (vise || prop) trait(gauche ? x - 12 : x, y + 7, x + cw * ne, y + 7, blanche ? GRIS.blanc : GRIS.clair, 1.2, 0.9, [3, 4]);
    else corde("har" + k, gauche ? x - 12 : x, x + cw, y + 7, blanche ? GRIS.blanc : pareille ? GRIS.mot : GRIS.fond, blanche ? 1.4 : 1.1);
    // leurs noms, chacun là où il tombe ; dans une colonne trop étroite pour cela, à la suite : tous se lisent toujours
    const bout = (n) => (n + 1 < suite.length ? lieu(suite[n + 1].a) : x + cw + 6), aSaPlace = suite.every((a, n) => largeur(DEGRES[a.d], 11, 500, 0.3) + 1 <= bout(n) - lieu(a.a));
    let suivant = x;
    suite.forEach((a, n) => {
      const xa = lieu(a.a), vif = a === ici, nom = DEGRES[a.d], z = aSaPlace ? 11 : 9, e = aSaPlace ? 0.3 : 0, xn = aSaPlace ? xa - 1 : suivant;
      suivant += largeur(nom, z, 500, e) + 4;
      if (xa > x + cw * ne) return;
      trait(xa, y + 4, xa, y + 10, vif || blanche ? GRIS.blanc : pareille ? GRIS.mot : GRIS.fond, 1.1);
      if (aSaPlace || suivant <= x + cw + 8) mot(xn, y + 1, nom, { z, e, w: vif ? 700 : 500, c: vif || blanche ? GRIS.blanc : pareille || prop ? GRIS.clair : GRIS.mot });
    });
    if (!prop) cible(x - 2, y - 14, w - 6, 26, { curseur: "grab", clic: () => choisir(U.bras, k), glisser: () => { U.tire = { de: k }; }, lache: (mx, my) => deposer(k, mx, my) });
  });
  if (U.tire) { // ce qu'on tient, sous la souris
    const dits = M.suites[sections[U.tire.de].suite].map((a) => DEGRES[a.d]).join("  "), l = largeur(dits, 13, 700) + 22;
    pilule(U.sx + 12, U.sy - 30, l, 24, { f: "#000", c: GRIS.clair, w: 1.2, r: 6 });
    mot(U.sx + 23, U.sy - 13.5, dits, { z: 13, c: GRIS.blanc, w: 700 });
  }
}
/** La section de la carte sous ce point, ou −1. */
function sectionA(x, y) {
  if (y < Y.sections - 30 || y > Y.rang + U.M.bras.length * Y.pasRang) return -1;
  return colonnes(U.M.sections).findIndex(([a, w]) => x >= a - 6 && x < a + w - 6);
}
/** On lâche les accords d'une section sur une autre : elle joue les mêmes. */
function deposer(de, x, y) {
  const k = sectionA(x, y), M = U.M;
  U.tire = null;
  if (k < 0 || k === de) return;
  const [A, B] = [M.sections[de].nom, M.sections[k].nom];
  if (M.sections[k].suite === M.sections[de].suite) { dire(A + " AND " + B + " ALREADY SHARE THEIR CHORDS"); return; }
  ecrire((m) => prendreSuite(m, de, k));
  U.pop = null; pincer("har" + k, 1.6); if (k === U.section) essuie = maintenant;
  dire(B + " PLAYS THE CHORDS OF " + A);
}
/** Les temps avant que ce qui attend ne parte. */
const tempsAvant = (pos) => Math.max(1, 4 - Math.floor((pos % 16) / 4));

function editeur(pos) {
  const M = U.M, i = U.bras, b = M.bras[i], t = TEINTES[i], s = U.section, motif = motifDe(M, i, s), pc = (X.grilleFin - X.grille) / PAS;
  const joueIci = U.joue && U.jouee === s, p = pos % PAS, suite = suiteDe(M, s);
  // l'accord dont on montre les notes : celui qui passe ; à l'arrêt, celui sous la souris, ou celui qu'on retouche
  const sousLaSouris = survole(X.grille, Y.grille, X.grilleFin - X.grille - 1, Y.bas - Y.grille) ? Math.floor((U.sx - X.grille) / pc) : U.pop !== null && suite[U.pop] ? suite[U.pop].a : 0;
  const courant = accordAu(M, s, joueIci ? Math.floor(p) : sousLaSouris);
  // les accords de cette section, alignés sur la grille : chacun est une corde, et son bord se tire
  mot(X.grille - 14, Y.acc - 7, M.sections[s].nom, { a: "right", z: 10, c: GRIS.blanc, w: 700 }); mot(X.grille - 14, Y.acc + 5, "HARMONY", { a: "right", z: 8.5 });
  const ouvrir = (k) => { U.pop = U.pop === k ? null : k; U.avec = false; lisse.set("pop", 0); };
  const bords = suite.map((a, k) => [X.grille + vers("ax" + k, a.a, 0.05) * pc, X.grille + vers("af" + k, finAccord(suite, k), 0.05) * pc]); // ils glissent à leur place
  suite.forEach((a, k) => {
    const x1 = bords[k][0], x2 = bords[k][1] - 10, ici = joueIci && a === courant, ouvert = U.pop === k;
    const ecrit = CALME ? 1 : douce((maintenant - essuie - a.a * 0.012) / 0.2), col = ouvert || ici ? GRIS.blanc : GRIS.fond;
    mot(x1, Y.acc, nomAccord(a), { z: 21, c: ouvert || ici ? GRIS.blanc : survole(x1, Y.acc - 24, x2 - x1, 40) ? GRIS.clair : GRIS.mot, e: 1.5, brut: true, w: 400, o: ecrit });
    corde("acc" + k, x1, x1 + (x2 - x1) * ecrit, Y.acc + 11, col, ouvert || ici ? 1.8 : 1.1);
    cible(x1 - 4, Y.acc - 26, x2 - x1, 44, { clic: () => ouvrir(k) });
    if (k === 0) { trait(x1, Y.acc + 7, x1, Y.acc + 15, col, 1.2); return; }
    const tenu = survole(x1 - 9, Y.acc + 1, 18, 22); // son bord : une poignée, toujours là
    trait(x1, Y.acc + 5, x1, Y.acc + 17, tenu ? GRIS.blanc : GRIS.clair, 1.4, ecrit); rond(x1, Y.acc + 11, tenu ? 3.6 : 2.8, { f: tenu ? GRIS.blanc : GRIS.clair, o: ecrit });
    cible(x1 - 9, Y.acc + 1, 18, 22, { curseur: "ew-resize", clic: () => ouvrir(k), debut: () => a.a, glisser: (dx, dy, v0) => {
      const seule = memeSuite(U.M, s).length > 0 && !avecElles();
      if (!debutAccord(U.M, s, k, v0 + dx / pc, avecElles())) return;
      pincer("acc" + k, 0.9); pincer("acc" + (k - 1), 0.9); pincer("har" + s, seule ? 1.4 : 0.6);
      if (seule) dire(U.M.sections[s].nom + " HAS ITS OWN CHORDS NOW");
    } });
  });
  { const xp = X.grilleFin + 3, dessusPlus = survole(xp - 5, Y.acc - 24, 22, 28);
    mot(xp, Y.acc - 1, "+", { z: 21, w: 300, c: dessusPlus ? GRIS.blanc : GRIS.clair });
    cible(xp - 5, Y.acc - 24, 22, 28, { clic: () => toucherAccords((m) => accordDePlus(m, s, avecElles()), true) }); }
  // la ligne : où l'on est, et ce qu'on peut demander
  let x = X.grille;
  x += mot(x, Y.ligne, b.nom + "  ·  " + M.sections[s].nom, { z: 12, c: t, w: 700 }) + 30;
  [["IDEA", () => dire("IDEA · AS IN THE APP TODAY")], ["VARY", () => { ecrire((m) => varier(m, i, s)); essuie = maintenant; U.note = null; pincer("rang" + i, 1); }]].forEach(([m, f]) => {
    const l = mot(x, Y.ligne, m, { z: 11.5, c: survole(x - 6, Y.ligne - 18, 60, 26) ? GRIS.blanc : GRIS.clair });
    trait(x, Y.ligne + 6, x + l, Y.ligne + 6, GRIS.clair, 1, 0.8, [2, 3]);
    cible(x - 6, Y.ligne - 18, l + 12, 28, { clic: f });
    x += l + 26;
  });
  mot(x, Y.ligne, "1", { z: 11.5, c: GRIS.faible }); mot(x + 22, Y.ligne, "2", { z: 11.5, c: GRIS.blanc, w: 700 }); trait(x + 21, Y.ligne + 6, x + 31, Y.ligne + 6, t, 1.6); mot(x + 44, Y.ligne, "4     8", { z: 11.5, c: GRIS.faible }); mot(x + 100, Y.ligne, "BARS", { z: 9.5, c: GRIS.faible });
  const vide = motif.length === 0;
  mot(X.grilleFin, Y.ligne, "CLEAR", { a: "right", z: 10.5, c: vide ? GRIS.fond : survole(X.grilleFin - 56, Y.ligne - 18, 60, 26) ? GRIS.blanc : GRIS.clair });
  if (!vide) cible(X.grilleFin - 56, Y.ligne - 18, 60, 28, { clic: () => { ecrire((m) => { motifAEcrire(m, i, s).length = 0; }); U.note = null; } });

  const kit = b.sorte === "kit", bande = b.sorte === "accords" || b.sorte === "arpege", ib = kit ? -1 : M.bras.findIndex((x) => x.sorte === "kit");
  const dessous = ib >= 0 ? 30 : 0, h = Y.bas - Y.grille - dessous; // sous les notes, une bande : la batterie de la section, qui bat
  const lignes = kit ? FUTS.length : bande ? 1 : LIGNES, ph = h / lignes, hn = Math.min(15, ph - 1.5);
  for (let k = 0; k <= PAS; k += 4) trait(X.grille + k * pc, Y.grille, X.grille + k * pc, Y.bas, k % 16 ? GRIS.eteint : GRIS.fond);
  // en filigrane : la batterie de cette section, qui bat
  if (ib >= 0) {
    const oui = entendu(M, ib), yk = Y.bas - 9, ys = Y.bas - 21;
    trait(X.grille, Y.bas - dessous + 2, X.grilleFin, Y.bas - dessous + 2, GRIS.eteint);
    cible(X.grille - 60, Y.bas - dessous + 4, X.grilleFin - X.grille + 60, dessous - 4, { clic: () => choisir(ib, U.section) });
    mot(X.grille - 14, Y.bas - 11, M.bras[ib].nom, { a: "right", z: 8.5, c: oui ? TEINTES[ib] : GRIS.faible, o: 0.8 });
    for (const e of motifDe(M, ib, s)) if (e.f < 2) {
      const cle = ib + ":" + e.p + ":" + e.f, f = eclats.get(cle), vif = f && joueIci ? Math.max(0, 1 - (maintenant - f) / 0.25) : 0;
      rond(X.grille + e.p * pc + pc / 2, e.f === 0 ? yk : ys, (e.f === 0 ? 4 : 2.6) + vif * 2.5, { c: oui ? TEINTES[ib] : GRIS.faible, w: 1.3, o: 0.45 + vif * 0.55, f: vif > 0.1 ? TEINTES[ib] : null });
    }
  }
  const tonsDe = (a) => (a.q ? [0, 2, 4, 6] : [0, 2, 4]), tons = tonsDe(courant);
  // le sol de la grille : sous chaque accord, les lignes de ses notes. Il change avec la section.
  if (!kit && !bande) suite.forEach((a, k) => {
    const x1 = bords[k][0], x2 = bords[k][1] - 4, ici = a === courant && (joueIci || U.pop === k);
    for (let r = 0; r < lignes; r++) if (tonsDe(a).some((q) => (a.d + q) % 7 === (LIGNES - 1 - r) % 7)) trait(x1 + 2, Y.grille + r * ph + ph / 2, x2, Y.grille + r * ph + ph / 2, ici ? GRIS.fond : GRIS.eteint, 1);
  });
  const trouve = (pp, ligne) => motif.find((e) => (kit ? e.p === pp && e.f === ligne : e.p <= pp && pp < e.p + e.l && (bande || rangDe(M, b, e, s) === ligne)));
  const dessus = !prise && U.pop === null && survole(X.grille, Y.grille, X.grilleFin - X.grille - 1, h - 1), sp = dessus ? Math.floor((U.sx - X.grille) / pc) : -1, sr = dessus ? Math.floor((U.sy - Y.grille) / ph) : -1;
  for (let r = 0; r < lignes; r++) {
    const my = Y.grille + r * ph + ph / 2, rang = kit ? r : LIGNES - 1 - r;
    if (kit) mot(X.grille - 14, my + 4, FUTS[r], { a: "right", z: 11, c: r === sr ? GRIS.blanc : GRIS.clair });
    else if (!bande) {
      const tonique = rang % 7 === 0, dansAccord = tons.some((k) => (courant.d + k) % 7 === rang % 7);
      mot(X.grille - 14, my + 4, nomDe(BASES[b.sorte], rang), { a: "right", z: 9.5, c: tonique || r === sr ? GRIS.blanc : dansAccord ? GRIS.clair : GRIS.faible, e: 0.5, w: r === sr ? 700 : 500 });
      if (dansAccord) trait(X.grille - 8, my - 3, X.grille - 8, my + 3, TEINTES[0], 2, 0.8); // les notes de l'accord qui passe
    }
    if (!bande) {
      const frappee = cordes.get("g" + r);
      if (!kit && rang % 7 === 0) trait(X.grille, my, X.grilleFin, my, GRIS.eteint);
      if (frappee) corde("g" + r, X.grille, X.grilleFin, my, t, 1.2, 0.85 * Math.exp(-(maintenant - frappee.t0) / 0.42)); // la corde frappée s'éteint
      for (let k = 0; k < PAS; k++) if (k % 4) rond(X.grille + k * pc, my, 0.8, { f: GRIS.fond });
    }
  }
  // sous la souris : ce qu'un clic poserait, en pointillé
  if (dessus && !trouve(sp, kit ? sr : bande ? 0 : LIGNES - 1 - sr)) {
    const xg = X.grille + sp * pc, yg = Y.grille + sr * ph + ph / 2;
    if (kit) rond(xg + pc / 2, yg, 7.5, { c: t, w: 1.2, o: 0.55 });
    else if (bande) { const hh = (h - 30) * (0.35 + 84 / 160); pilule(xg + 2, Y.grille + h - 8 - hh, (b.sorte === "accords" ? 4 : 1) * pc - 4, hh, { c: t, w: 1.2, r: 7, o: 0.5, d: [3, 4] }); }
    else pilule(xg + 1.5, yg - hn / 2, 2 * pc - 3, hn, { c: t, w: 1.2, o: 0.6, d: [3, 3] });
  }
  // ce qui est écrit : chaque note se trace, puis s'allume quand la lecture la touche
  motif.forEach((e) => {
    const ligne = kit ? e.f : bande ? 0 : LIGNES - 1 - rangDe(M, b, e, s);
    if (ligne < 0 || ligne >= lignes) return;
    const cle = i + ":" + e.p + ":" + (kit ? e.f : bande ? 0 : rangDe(M, b, e, s));
    const ne = nes.get(i + ":" + e.p + ":" + (kit ? e.f : e.n === undefined ? 0 : e.n)), pousse = ne ? rebond((maintenant - ne) / 0.22) : 1;
    const ecrit = CALME ? 1 : douce((maintenant - essuie - e.p * 0.012) / 0.16);
    const f = eclats.get(cle), vif = f && joueIci ? Math.max(0, 1 - (maintenant - f) / 0.3) : 0, prise = U.note === e;
    const x = X.grille + e.p * pc, my = Y.grille + vers("ny" + i + ":" + s + ":" + e.p + ":" + (e.n || 0) + (kit ? e.f : ""), ligne * ph + ph / 2, 0.07);
    if (kit) { const R = (3 + e.v * 0.045) * pousse * ecrit; rond(x + pc / 2, my, R, { f: t, o: ecrit * Math.min(1, e.v / 135 + vif) }); rond(x + pc / 2, my, R + vif * 3.5, { c: prise ? GRIS.blanc : t, w: 1.6, o: ecrit }); }
    else if (bande) { const hh = (h - 30) * (0.35 + e.v / 160) * pousse * ecrit, yb = Y.grille + h - 8; pilule(x + 2, yb - hh, Math.max(8, e.l * pc - 4), hh, { c: prise ? GRIS.blanc : t, w: 1.6, r: 7, f: t, fo: 0.1 + vif * 0.5 }); if (b.sorte === "accords" && hh > 40) mot(x + 9, yb - hh + 16, nomAccord(accordAu(M, s, e.p)), { z: 10, c: t, brut: true, o: ecrit }); }
    else { const w = Math.max(14, e.l * pc - 3) * pousse * ecrit; pilule(x + 1.5, my - hn / 2, w, hn, { c: prise ? GRIS.blanc : t, w: prise ? 2 : 1.6, f: t, fo: Math.min(0.9, e.v / 260 + vif * 0.7) }); }
  });
  // la tête de lecture
  if (joueIci) trait(X.grille + p * pc, Y.grille - 6, X.grille + p * pc, Y.bas + 4, GRIS.blanc, 1.3, 0.95);
  // écrire : un clic pose ou ôte
  cible(X.grille, Y.grille, X.grilleFin - X.grille, h, { curseur: "crosshair", appui: (mx, my) => {
    const pp = Math.max(0, Math.min(PAS - 1, Math.floor((mx - X.grille) / pc))), r = Math.max(0, Math.min(lignes - 1, Math.floor((my - Y.grille) / ph))), ligne = kit ? r : bande ? 0 : LIGNES - 1 - r;
    const deja = trouve(pp, ligne);
    if (deja && U.note !== deja && !kit) { U.note = deja; pincer("g" + r, 0.5); return; }
    let pose = null;
    ecrire((m) => { pose = basculer(m, i, s, deja ? deja.p : pp, ligne); });
    U.note = pose;
    if (pose) { nes.set(i + ":" + pose.p + ":" + (kit ? pose.f : pose.n === undefined ? 0 : pose.n), maintenant); pincer("g" + r, 1); ecouter(i, pose); }
  } });
  // les réglages du pas choisi
  const e = U.note && motif.includes(U.note) ? U.note : null;
  [["STEP", e ? e.p + 1 : "—", null], ["VEL", e ? e.v : "—", "v"], ["LENGTH", e && e.l ? e.l : "—", "l"], ["CHANCE", e ? 100 : "—", null], ["WHEN", e ? "ALWAYS" : "—", null], ["ROLL", e ? "X1" : "—", null], ["NUDGE", e ? 0 : "—", null]].forEach(([nom, v, cle], k) => {
    const xx = X.grille + 44 + k * 98, vif = e && cle;
    mot(xx, Y.pasY + 12, nom, { a: "center", z: 10, c: vif ? GRIS.clair : GRIS.faible });
    if (String(v).length > 3) mot(xx, Y.pasY + 38, v, { a: "center", z: 12, c: e ? GRIS.clair : GRIS.fond, w: 700 });
    else nombre(xx, Y.pasY + 42, v, { a: "center", c: vif ? GRIS.blanc : e ? GRIS.mot : GRIS.fond });
    corde("pas" + k, xx - 34, xx + 34, Y.pasY + 52, GRIS.eteint, 1.4);
    if (vif) { const part = cle === "v" ? e.v / 127 : Math.min(1, e.l / 16); trait(xx - 34, Y.pasY + 52, xx - 34 + part * 68, Y.pasY + 52, t, 2); cible(xx - 40, Y.pasY, 80, 60, { curseur: "ew-resize", debut: () => e[cle], glisser: (dx, dy, v0) => { const nv = cle === "v" ? Math.max(1, Math.min(127, Math.round(v0 + dx / 2 - dy / 2))) : Math.max(1, Math.min(16, Math.round(v0 + dx / 14))); if (nv !== e[cle]) { e[cle] = nv; pincer("pas" + k, 0.7); } } }); }
  });
  ceQuOnJoue(b, i, t, accordAu(M, s, joueIci ? Math.floor(p) : U.pop !== null && suite[U.pop] ? suite[U.pop].a : 0), suite);
  mot(X.grilleFin, Y.touches + 4, "SPACE  PLAY     LETTERS  THE KEYS     " + lettres.KeyZ + " " + lettres.KeyX + "  OCTAVE     1–5  ARMS     ← →  SECTIONS     CMD D  COPY THE SECTION     CMD Z  UNDO", { a: "right", z: 9, c: GRIS.faible });
}

/** Ce qu'on joue en bas, comme dans l'app (bureau/bandes/jouer) : deux octaves d'un piano, les sept accords de la gamme, les
 *  fûts. Tenir joue, plus bas plus fort, glisser passe de l'une à l'autre ; les lettres du Mac partent de la même touche. Ce
 *  qu'on tient s'allume, et ce que la lecture joue y passe. Un point : une note de l'accord de la section. */
const TONS = [0, 2, 4, 5, 7, 9, 11], NOIRES = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]], BLANCHES = 15;
const departs = []; // le do où commencent les touches de chaque bras
const quoiJouer = (b) => (b.sorte === "kit" ? "futs" : b.sorte === "accords" && U.pop === null ? "degres" : "touches");
const notesDuDegre = (d, q) => (q ? [0, 2, 4, 6] : [0, 2, 4]).map((k) => midiDe(BASES.accords, d + k));
/** Le do d'où l'on voit le plus de notes de ce bras. Z et X le déplacent. */
function premiereTouche(i) {
  if (departs[i] !== undefined) return departs[i];
  const M = U.M, b = M.bras[i], notes = [];
  if (b.sorte === "accords" || b.sorte === "arpege") for (let d = 0; d < 7; d++) notes.push(...[0, 2, 4].map((k) => midiDe(BASES[b.sorte], d + k)));
  else if (b.sorte !== "kit") M.sections.forEach((_, s) => motifDe(M, i, s).forEach((e) => notes.push(midiDe(BASES[b.sorte], rangDe(M, b, e, s)))));
  const vues = (c0) => notes.filter((n) => n >= c0 && n <= c0 + 24).length;
  let mieux = 48;
  for (let c0 = 24; c0 <= 84; c0 += 12) if (vues(c0) > vues(mieux)) mieux = c0;
  return (departs[i] = mieux);
}
function ceQuOnJoue(b, i, t, accord, suite) {
  const x0 = X.grille - 60, l = X.grilleFin - x0, y0 = Y.bande, h = Y.bandeFin - Y.bande, m = y0 + h / 2, quoi = quoiJouer(b);
  const vif = (cle) => (tenues.has(cle) ? 1 : U.joue && allumees.has(cle) ? Math.max(0, 1 - (maintenant - allumees.get(cle)) / 0.28) * 0.75 : 0);
  if (quoi === "futs") {
    const w = l / FUTS.length;
    FUTS.forEach((nom, f) => {
      const x = x0 + f * w, v = vif("f" + f);
      rond(x + 24, m, 15 + v * 3, { c: v > 0.05 ? t : GRIS.mot, w: 1.4 }); rond(x + 24, m, 6.5, { c: v > 0.05 ? t : GRIS.fond, w: 1.4, f: v > 0.05 ? t : null, o: 0.4 + 0.6 * Math.max(v, 0.4) });
      mot(x + 50, m + 4, nom, { z: 12, c: v > 0.05 ? GRIS.blanc : GRIS.mot });
      cible(x, y0, w, h, { touche: "f" + f, tenir: (force) => tenir("f" + f, i, f, force) });
    });
    return;
  }
  if (quoi === "degres") {
    const w = l / 7;
    DEGRES.forEach((dd, d) => {
      const x = x0 + d * w, v = vif("d" + d), sien = accord.d === d;
      mot(x + w / 2 - 20, m + 2, dd, { a: "right", z: 10, c: v > 0.05 || sien ? GRIS.blanc : GRIS.faible, e: 0.5 });
      mot(x + w / 2 - 12, m + 5, nomAccord({ d, q: accord.q }), { z: 18, w: 400, brut: true, c: v > 0.05 || sien ? GRIS.blanc : GRIS.clair, e: 0.8 });
      corde("deg" + d, x + 10, x + w - 10, y0 + h - 10, v > 0.05 || (U.joue && sien) ? t : GRIS.fond, 1.2 + v);
      cible(x, y0, w, h, { touche: "d" + d, tenir: (force) => tenir("d" + d, i, notesDuDegre(d, accord.q), force) });
    });
    return;
  }
  const base = premiereTouche(i), w = l / BLANCHES, hn = h * 0.6, dans = (accord.q ? [0, 2, 4, 6] : [0, 2, 4]).map((k) => (TON + GAMME[(accord.d + k) % 7]) % 12);
  const plaque = (x, y, ww, hh, v) => { if (v > 0.02) pilule(x + 2, y + 2, ww - 4, hh - 4, { r: 3, c: t, w: 1.5, f: t, fo: 0.35, o: v }); };
  pilule(x0, y0, l, h, { c: GRIS.mot, w: 1.2, r: 4 });
  for (let k = 0; k < BLANCHES; k++) {
    const n = base + 12 * Math.floor(k / 7) + TONS[k % 7], x = x0 + k * w, plein = k % 7 === 0 || k % 7 === 3; // entre si et do, entre mi et fa, aucune noire
    if (k > 0) trait(x, y0 + (plein ? 2 : hn + 1), x, y0 + h - 2, GRIS.fond, 1);
    plaque(x, y0, w, h, vif(n));
    if (dans.includes(n % 12)) rond(x + w / 2, y0 + h - 9, 2.2, { f: t });
    if (k % 7 === 0) mot(x + 7, y0 + h - 7, "C" + (Math.floor(n / 12) - 2), { z: 8, c: GRIS.faible, e: 0.3 });
    cible(x, y0, w, h, { touche: n, tenir: (force) => tenir(n, i, [n], force) });
  }
  for (let o = 0; o < 2; o++) for (const [dt2, k] of NOIRES) {
    const n = base + 12 * o + dt2, ww = w * 0.6, x = x0 + (k + 7 * o) * w - ww / 2;
    pilule(x, y0, ww, hn, { c: GRIS.mot, w: 1.2, r: 3, f: "#000" });
    plaque(x, y0, ww, hn, vif(n));
    if (dans.includes(n % 12)) rond(x + ww / 2, y0 + hn - 8, 2.2, { f: t });
    cible(x, y0, ww, hn, { touche: n, tenir: (force) => tenir(n, i, [n], force) });
  }
}
/** Joue une touche de la bande tant qu'on la tient : un fût, une note, ou les notes d'un accord. */
function tenir(cle, i, quoi, force) {
  if (tenues.has(cle) || !Son.ouvrir()) return;
  accorderLeSon();
  const b = U.M.bras[i], t = Son.temps() + 0.005;
  if (b.sorte === "kit") { Son.coup(i, quoi, t, force, b.m); if (quoi === 0) dernierKick = maintenant; pincer("g" + quoi, force / 100); tenues.set(cle, () => {}); }
  else {
    const lacher = quoi.map((n) => Son.note(i, { accords: "nappe", arpege: "arpege", basse: "basse", melodie: "melodie" }[b.sorte], n, t, 12, force, b.m));
    tenues.set(cle, () => lacher.forEach((f) => f()));
    if (b.sorte === "basse" || b.sorte === "melodie") for (let r = 0; r < LIGNES; r++) if (midiDe(BASES[b.sorte], r) === quoi[0]) pincer("g" + (LIGNES - 1 - r), force / 110);
    if (b.sorte === "accords") pincer("deg" + String(cle).slice(1), 1);
  }
  niveaux[i] = Math.max(niveaux[i], force / 110);
  if (impulsions.length < 14) impulsions.push({ t0: maintenant, x: X.grilleFin - 12, c: TEINTES[i], v: 0.5 + force / 200 });
}
const lacherTouche = (cle) => { const f = tenues.get(cle); if (f) { f(); tenues.delete(cle); } };
const toutLacher = () => { [...tenues.keys()].forEach(lacherTouche); auClavier.clear(); };
// Les lettres du Mac, par leur place : celles de l'app (ecrans/morceau/clavierMac.ts). La première joue la première touche.
const LETTRES_MAC = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };
const RANGEE = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK"];
const auClavier = new Map(), lettres = { KeyZ: "Z", KeyX: "X" }; // ce que chaque touche du clavier tient ; les deux lettres de l'octave, selon le clavier
try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { for (const k of ["KeyZ", "KeyX"]) if (m.get(k)) lettres[k] = m.get(k).toUpperCase(); }).catch(() => {}); } catch (e) { /* le navigateur ne le dit pas */ }
/** Une lettre s'abaisse. Rend vrai si elle a joué. */
function lettreJoue(code) {
  const i = U.bras, b = U.M.bras[i], quoi = quoiJouer(b), base = quoi === "touches" ? premiereTouche(i) : 0;
  if (quoi === "touches" && (code === "KeyZ" || code === "KeyX")) { const v = base + (code === "KeyZ" ? -12 : 12); if (v >= 12 && v <= 96) departs[i] = v; return true; }
  const k = quoi === "touches" ? LETTRES_MAC[code] : RANGEE.indexOf(code);
  if (k === undefined || k < 0 || auClavier.has(code)) return auClavier.has(code);
  let cle, son;
  if (quoi === "futs") { if (k >= FUTS.length) return false; cle = "f" + k; son = k; }
  else if (quoi === "degres") { if (k >= 7) return false; const s = U.section, a = accordAu(U.M, s, U.joue && U.jouee === s ? Math.floor(position() % PAS) : 0); cle = "d" + k; son = notesDuDegre(k, a.q); }
  else { cle = base + k; son = [cle]; }
  tenir(cle, i, son, 100);
  auClavier.set(code, cle);
  return true;
}
function ecouter(i, e) {
  if (!Son.ouvrir()) return;
  accorderLeSon();
  const b = U.M.bras[i], t = Son.temps() + 0.01;
  if (b.sorte === "kit") Son.coup(i, e.f, t, e.v, b.m);
  else if (b.sorte === "basse" || b.sorte === "melodie") Son.note(i, b.sorte, midiDe(BASES[b.sorte], rangDe(U.M, b, e, U.section)), t, 0.22, e.v, b.m);
  else { const a = accordAu(U.M, U.section, e.p); (a.q ? [0, 2, 4, 6] : [0, 2, 4]).slice(0, b.sorte === "arpege" ? 1 : 4).forEach((k) => Son.note(i, b.sorte === "arpege" ? "arpege" : "nappe", midiDe(BASES[b.sorte], a.d + k), t, 0.3, e.v, b.m)); }
  niveaux[i] = Math.max(niveaux[i], e.v / 110);
}

function panneau() {
  const M = U.M, i = U.bras, b = M.bras[i], t = TEINTES[i], w = X.fin - X.pan, cx = X.pan + w / 2;
  // le dessin du haut : les siens (pupitre/ecrans), repris trait pour trait. Un bras qui écrit des notes : des oiseaux sur
  // les fils, un par note. Son son, dès qu'on touche une de ses quatre premières molettes, et pour les autres bras : l'iris.
  const z = w / 128, notes = b.sorte === "basse" || b.sorte === "melodie", touche = ["cutoff", "reso", "drive", "noise"].includes(U.molette);
  if (notes && !touche) oiseaux(X.pan, 74 - 22 * z, z);
  else iris(X.pan, 124 - 25 * z, z, [b.m.cutoff, b.m.reso, b.m.drive, b.m.noise].map((v) => v / 100), vers("niv" + i, niveaux[i], 0.05), U.joue ? Math.floor(absolu() / 2) % 16 : 0);
  // le nom du son, et ses voisins
  const yn = 226, liste = PRESETS[b.sorte], rangSon = Math.max(0, liste.findIndex((p) => p[0] === b.son));
  mot(cx, yn, b.son, { a: "center", z: 14, c: GRIS.blanc, w: 700 });
  [[-1, X.pan + 6], [1, X.fin - 6]].forEach(([sens, x]) => {
    c.strokeStyle = survole(x - 14, yn - 18, 28, 28) ? GRIS.blanc : GRIS.clair; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + sens * -3, yn - 11); c.lineTo(x + sens * 3, yn - 5); c.lineTo(x + sens * -3, yn + 1); c.stroke();
    cible(x - 22, yn - 23, 44, 36, { clic: () => { const p = liste[(rangSon + sens + liste.length) % liste.length]; ecrire(() => { const bb = U.M.bras[i]; bb.son = p[0]; bb.m.cutoff = p[1]; bb.m.reso = p[2]; bb.m.decay = p[3]; }); ["k0", "k1", "k5"].forEach((k) => pincer(k, 1)); } });
  });
  // ses huit molettes : huit cordes
  Object.keys(b.m).forEach((cle, k) => {
    const x = X.pan + 34 + (k % 4) * 68, y = 262 + Math.floor(k / 4) * 64, v = b.m[cle], dessus = survole(x - 32, y - 14, 64, 56) || U.molette === cle;
    mot(x, y, cle, { a: "center", z: 9.5, c: dessus ? GRIS.blanc : GRIS.mot });
    nombre(x, y + 30, v, { a: "center", z: 25, c: v === 0 ? GRIS.mot : GRIS.blanc });
    corde("k" + k, x - 27, x + 27, y + 40, GRIS.fond, 1.4);
    if (v > 0) trait(x - 27, y + 40, x - 27 + v / 100 * 54, y + 40, t, 2);
    trait(x - 27 + v / 100 * 54, y + 35, x - 27 + v / 100 * 54, y + 45, GRIS.blanc, 1.6);
    cible(x - 33, y - 16, 66, 62, { curseur: "ns-resize", survol: cle, debut: () => v, glisser: (dx, dy, v0) => { const nv = Math.max(0, Math.min(100, Math.round(v0 + dx / 2 - dy / 2))); if (nv !== b.m[cle]) { b.m[cle] = nv; pincer("k" + k, 0.7); U.molette = cle; } } });
  });
  mot(X.fin, 404, "THE WHOLE SOUND", { a: "right", z: 10, c: survole(X.fin - 150, 388, 150, 24) ? GRIS.blanc : GRIS.clair });
  cible(X.fin - 150, 388, 150, 26, { clic: () => dire("IN THE APP, THE WHOLE SOUND OPENS WHERE THE NOTES ARE") });
  [["SATUR", 0.3], ["WIDTH", 0.55]].forEach(([n, v], k) => { const y = 440 + k * 26; rond(X.pan + 7, y - 4, 5.5, { c: GRIS.blanc, w: 1.3 }); rond(X.pan + 7, y - 4, 2.2, { f: t }); mot(X.pan + 26, y, n, { z: 11, c: GRIS.clair }); trait(X.pan + 150, y - 4, X.fin, y - 4, GRIS.eteint); rond(X.pan + 150 + v * (w - 150), y - 4, 2.6, { f: GRIS.blanc }); });
  mot(X.pan, 500, "+   ADD AN EFFECT", { z: 10, c: GRIS.faible });
  forme(i, b, t, w);
  // ce qui sort : la crête de la sortie, et le plus haut qu'elle a atteint
  const vrai = Son.pret(), cr = vrai ? Son.sortie() : 0, db = cr > 0.001 ? 20 * Math.log10(cr) : -99;
  const tout = vers("sortie", vrai ? Math.max(0, Math.min(1, (db + 42) / 42)) : Math.min(1, Math.max(...niveaux) * 0.9), 0.05), yo = 828;
  sommet = Math.max(tout, sommet - dt * 0.22);
  mot(X.pan, yo - 16, "OUT", { z: 10, c: GRIS.clair });
  trait(X.pan, yo, X.fin, yo, GRIS.eteint, 2.4);
  if (tout > 0.01) trait(X.pan, yo, X.pan + tout * w, yo, GRIS.blanc, 2.4);
  if (sommet > 0.02) trait(X.pan + sommet * w, yo - 5, X.pan + sommet * w, yo + 5, sommet > 0.97 ? GRIS.rouge : GRIS.clair, 1.4);
  mot(X.fin, yo - 16, vrai && db > -60 ? (db > 0 ? "+" : "−") + Math.abs(db).toFixed(1) + " DB" : "— DB", { a: "right", z: 10, c: GRIS.mot, e: 0.5 });
  // le fil : de la grille au son, puis à la sortie. Le courant y passe à chaque note du bras choisi.
  c.strokeStyle = t; c.lineWidth = 1.2; c.globalAlpha = 0.45; c.beginPath(); c.moveTo(X.grilleFin - 10, Y.acc + 11); c.lineTo(X.fil - 8, Y.acc + 11); c.quadraticCurveTo(X.fil, Y.acc + 11, X.fil, Y.acc + 19); c.lineTo(X.fil, yo - 8); c.quadraticCurveTo(X.fil, yo, X.fil + 8, yo); c.lineTo(X.pan - 6, yo); c.stroke(); c.globalAlpha = 1;
}
// --- Ses dessins ------------------------------------------------------------------------------------------------------
// Deux dessins de l'app (mac/app/src/interface/pupitre/ecrans : oiseaux.js, iris.js), recopiés trait pour trait : leurs
// mesures sont les leurs, en points d'une dalle de 128 × 64 posée à (x0, y0), z unités par point ; leurs gris vont de 0 à 15.
const grisDe = (n) => { const v = Math.round(255 * Math.max(0, Math.min(15, n)) / 15); return `rgb(${v},${v},${v})`; };
const hasardDe = (a, b = 0) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };

/** LES NOTES : des oiseaux sur les fils du télégraphe. Seize pas entre les deux poteaux ; un fil est une note de la gamme.
 *  Un oiseau est une note : son pas, sa hauteur, sa taille (la force), son ombre sur le fil (la durée). Quand la lecture
 *  passe, il sautille, et elle court sur les fils comme un courant. */
function oiseaux(x0, y0, z) {
  const M = U.M, b = M.bras[U.bras], motif = motifDe(M, U.bras, U.section), FILS = 6, ECART = 6, HAUTF = 27, PASX = 7, G = 3, D = 124;
  const joueIci = U.joue && U.jouee === U.section, place = joueIci ? position() % PAS : -99;
  const mesure = joueIci ? Math.floor(place / 16) : U.note && motif.includes(U.note) ? Math.floor(U.note.p / 16) : 0, ici = joueIci ? place - 16 * mesure : -99;
  const px = (x) => x0 + x * z, py = (y) => y0 + y * z, xDe = (p) => 12 + p * PASX;
  const vues = motif.filter((e) => Math.floor(e.p / 16) === mesure).map((e) => ({ e, p: e.p % 16, d: rangDe(M, b, e, U.section), l: e.l, f: e.v / 127, x: xDe(e.p % 16), choisie: e === U.note, age: joueIci ? (place - e.p + PAS) % PAS : 99 }));
  // les six fils montrent les notes du motif ; si elles n'y tiennent pas, ceux qui entourent la choisie
  const ds = vues.map((q) => q.d), bas = ds.length ? Math.min(...ds) : 0, cime = ds.length ? Math.max(...ds) : 0, choisie = vues.find((q) => q.choisie), d0 = choisie ? choisie.d : bas;
  const base = cime - bas < FILS ? bas - Math.floor((FILS - 1 - (cime - bas)) / 2) : Math.min(d0, Math.max(d0 - FILS + 1, bas));
  const creux = (x, k) => { const u = Math.max(0, Math.min(1, (x - G) / (D - G))); return (6 + k) * u * (1 - u); };
  const yFil = (d, x) => HAUTF + (FILS - 1 - (d - base)) * ECART + creux(x, FILS - 1 - Math.floor(d - base));
  const fil = (d, a, f, n, ep = 1.1) => { c.strokeStyle = grisDe(n); c.lineWidth = ep; c.beginPath(); for (let x = a; x < f; x += 3) c.lineTo(px(x), py(yFil(d, x))); c.lineTo(px(f), py(yFil(d, f))); c.stroke(); };
  // les poteaux, les fils ; la lecture y passe comme un courant
  for (const x of [G, D]) { trait(px(x), py(HAUTF - 5), px(x), py(60), grisDe(7), 1.4); for (let k = 0; k < FILS; k++) trait(px(x - 1), py(HAUTF + k * ECART), px(x + 1), py(HAUTF + k * ECART), grisDe(11), 1.4); }
  const XL = ici >= 0 && ici < 16 ? xDe(ici) : -99;
  for (let k = 0; k < FILS; k++) {
    fil(base + k, G + 2, D - 2, 4);
    if (XL > 0) for (let x = Math.max(G + 2, XL - 5); x < Math.min(D - 2, XL + 5); x += 1) { const v = Math.max(0, 1 - Math.abs(x + 0.5 - XL) / 5); fil(base + k, x, x + 1, 4 + 8 * v * v, 1.1 + v * 0.5); }
  }
  // les quatre temps, et le pas choisi
  for (let k = 0; k < 16; k++) if (k % 4 === 0 || (choisie && choisie.p === k)) rond(px(xDe(k)), py(63), z * 0.5, { f: grisDe(choisie && choisie.p === k ? 15 : 6) });
  // les ombres sur les fils (les durées), puis les oiseaux : du plus haut au plus bas, la choisie en dernier
  const vu = (q) => q.d >= base && q.d <= base + FILS - 1;
  for (const q of vues) if (vu(q)) fil(q.d, q.x - 2, Math.min(D - 2, q.x + q.l * PASX - 4), q.choisie ? 15 : q.age < q.l ? 11 : 8, 1.5);
  for (const q of [...vues].sort((u, v) => (u.choisie ? 1 : 0) - (v.choisie ? 1 : 0) || v.d - u.d)) {
    const n = q.choisie ? 15 : q.age < 1.5 ? 12 : 8, y = yFil(q.d, q.x);
    if (!vu(q)) { const yy = q.d < base ? 61 : HAUTF - 6; trait(px(q.x - 1), py(yy), px(q.x + 1), py(yy), grisDe(n), 1.4); continue; }
    const saut = q.age < 1.2 ? (y <= HAUTF ? 1 : q.d - base > FILS - 1.6 ? 2 : 3) * Math.sin((q.age / 1.2) * Math.PI) : 0;
    oiseau(px(q.x), py(y - saut), q.f, n, saut > 0, z);
  }
  // la mesure qu'on voit, sur les deux du motif
  [1, 2].forEach((m, k) => mot(X.fin - 18 + k * 12, 70, m, { z: 9, c: k === mesure ? GRIS.blanc : GRIS.faible, w: k === mesure ? 700 : 500, e: 0 }));
}
/** Un oiseau, tourné vers la droite, les pattes en (x, y) : le dos se creuse vers la queue, la gorge est ronde, le bec court. */
function oiseau(x, y, f, n, saute, z) {
  const k = (f < 0.25 ? 0.56 : f < 0.5 ? 0.74 : f < 0.78 ? 0.88 : 1) * z, P = (a, d) => [x + a * k, y + d * k];
  c.strokeStyle = grisDe(n); c.lineWidth = 1.4; c.lineJoin = "round";
  if (!saute) for (const a of [0.2, 1.9]) { c.beginPath(); c.moveTo(...P(a, -1.4)); c.lineTo(...P(a, -0.1)); c.stroke(); }
  c.beginPath(); c.moveTo(...P(-5.4, -5.6));
  c.bezierCurveTo(...P(-3.4, -4.6), ...P(-1.4, -4.8), ...P(-0.1, -6.1)); c.bezierCurveTo(...P(0.2, -9), ...P(3.9, -9.1), ...P(4.2, -6.8));
  c.lineTo(...P(5.8, -6.2)); c.lineTo(...P(4.2, -5.6));
  c.bezierCurveTo(...P(4.7, -2.6), ...P(2.6, -1.1), ...P(0.6, -1.2)); c.bezierCurveTo(...P(-1.9, -1.4), ...P(-3.2, -3.2), ...P(-4.9, -4.6));
  c.closePath(); c.fillStyle = "#000"; c.fill(); c.stroke();
  if (k > 0.7 * z) { c.strokeStyle = grisDe(n * 0.7); c.beginPath(); c.moveTo(...P(-1.4, -4.4)); c.bezierCurveTo(...P(-0.4, -2.6), ...P(1.4, -2.5), ...P(2, -4)); c.stroke(); rond(...P(2.5, -7), z * 0.42, { f: grisDe(n) }); }
}
/** UN SON : un iris, celui d'un objectif. La coupure l'ouvre ; la résonance fait sonner son bord, en anneaux ; le mordant
 *  courbe ses lames ; le bruit y met de la poussière. Il respire à chaque note. */
function iris(x0, y0, z, w, souffle, graine) {
  const C = [64, 25], R = 25, LAMES = 7, px = (p) => [x0 + p[0] * z, y0 + p[1] * z];
  const sur = (r, t) => [C[0] + Math.sin(t * 2 * Math.PI) * r, C[1] - Math.cos(t * 2 * Math.PI) * r];
  const coupure = Math.max(0, Math.min(1, w[0] + (0.05 + 0.13 * w[0]) * souffle)), q = 2 + (R * 0.86 - 2) * coupure, t0 = 0.012 + coupure * 0.1, S = (k, e = 0) => sur(q - e, k / LAMES + t0);
  rond(...px(C), R * z, { c: grisDe(9), w: 1.4 });
  for (let k = 0; k < LAMES; k++) { // une lame : son bord suit un côté de l'ouverture, puis file jusqu'à la bague
    const a = S(k), f = S(k + 1), l = Math.hypot(f[0] - a[0], f[1] - a[1]), u = [(f[0] - a[0]) / l, (f[1] - a[1]) / l], h = [-u[1], u[0]], pts = [];
    for (let s = 0; s < 3 * R; s += 1) { const e = s * (s - l) * w[2] * 0.6 / R, p = [a[0] + u[0] * s + h[0] * e, a[1] + u[1] * s + h[1] * e]; if (s > l * 0.6 && Math.hypot(p[0] - C[0], p[1] - C[1]) > R) break; pts.push(px(p)); }
    if (pts.length < 2) continue;
    const g = c.createLinearGradient(...pts[0], ...pts[pts.length - 1]); g.addColorStop(0, grisDe(15)); g.addColorStop(1, grisDe(6));
    c.strokeStyle = g; c.lineWidth = 1.4; c.lineJoin = "round"; c.beginPath(); pts.forEach((p, n) => (n ? c.lineTo(...p) : c.moveTo(...p))); c.stroke();
  }
  const m = w[1] * 4; // la résonance : le bord se répète vers le dedans, de moins en moins
  for (let j = 1; j <= Math.ceil(m); j++) {
    const g = 12 * Math.pow(0.64, j - 1) * Math.max(0, Math.min(1, m - j + 1)); if (q - j * 3 < 1.2 || g < 3.4) break;
    c.strokeStyle = grisDe(g); c.lineWidth = 1.2; c.beginPath(); for (let k = 0; k <= LAMES; k++) { const p = px(S(k, j * 3)); if (k) c.lineTo(...p); else c.moveTo(...p); } c.stroke();
  }
  const N = Math.round(w[3] * 48); // le bruit : des grains bien répartis
  for (let n = 0; n < N; n++) { const p = px(sur(Math.sqrt((n + 0.3 + 0.6 * hasardDe(n + graine, 7)) / N) * (q - 2), n * 0.618 + 0.12 * hasardDe(n + graine, 3))); rond(...p, z * 0.45, { f: grisDe(7 + 8 * hasardDe(n, 9)) }); }
}

/** La forme du son du bras choisi : son onde, d'un seul trait, et ce que son filtre laisse passer. Tout y est vrai :
 *  c'est le son qu'on entend, regardé avant son volume. */
const ondeT = new Float32Array(2048), spectreT = new Float32Array(1024);
let sommet = 0;
function forme(i, b, t, w) {
  const x1 = X.pan, x2 = X.fin, yw = 566, hw = 27, kit = b.sorte === "kit";
  const vrai = Son.pret() && Son.onde(i, ondeT);
  let crete = 0;
  if (vrai) for (let k = 0; k < 2048; k += 2) { const a = Math.abs(ondeT[k]); if (a > crete) crete = a; }
  mot(x1, 532, "WAVE", { z: 10, c: GRIS.clair });
  const g = vers("gv", crete > 0.004 ? 1 / Math.max(0.1, crete) : 0, 0.1);
  if (crete > 0.004 && g > 0.02) {
    let d = 0; // on part d'un passage par zéro qui monte : l'onde tient en place au lieu de défiler
    for (let k = 1; k < 1000; k++) if (ondeT[k - 1] < 0 && ondeT[k] >= 0) { d = k; break; }
    c.strokeStyle = entendu(U.M, i) ? t : GRIS.faible; c.lineWidth = 1.6; c.lineJoin = "round"; c.beginPath();
    for (let k = 0; k <= 300; k++) { const x = x1 + k / 300 * w, y = yw - Math.max(-1, Math.min(1, ondeT[d + k * 3] * g)) * hw; if (k) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  } else corde("onde", x1, x2, yw, GRIS.faible, 1.3);
  // ce que le filtre laisse passer, sur ce qui sonne
  const y0 = 642, h = 92, fmin = 40, fmax = 16000, lf = Math.log(fmax / fmin);
  const fc = 70 * Math.pow(2, b.m.cutoff / 100 * 7.2), Q = 0.7 + b.m.reso / 100 * 13;
  mot(x1, 626, kit ? "SPECTRUM" : "FILTER", { z: 10, c: GRIS.clair });
  if (!kit) mot(x2, 626, fc >= 1000 ? (fc / 1000).toFixed(1) + " KHZ" : Math.round(fc) + " HZ", { a: "right", z: 10, c: GRIS.blanc, e: 0.5 });
  trait(x1, y0 + h, x2, y0 + h, GRIS.eteint);
  [[100, "100"], [1000, "1K"], [10000, "10K"]].forEach(([f, n]) => { const x = x1 + Math.log(f / fmin) / lf * w; trait(x, y0 + h, x, y0 + h + 4, GRIS.fond); mot(x, y0 + h + 15, n, { a: "center", z: 7.5, c: GRIS.faible, e: 0.5 }); });
  if (vrai && Son.spectre(i, spectreT)) {
    const parCase = Son.frequence() / 2048;
    for (let k = 0; k < 56; k++) {
      const f = fmin * Math.exp(lf * k / 55), v = Math.max(0, Math.min(1, (spectreT[Math.min(1023, Math.max(1, Math.round(f / parCase)))] + 96) / 72));
      if (v > 0.03) trait(x1 + k / 55 * w, y0 + h - 1, x1 + k / 55 * w, y0 + h - 1 - v * (h - 4), t, 1.8, 0.45);
    }
  }
  if (kit) return;
  c.strokeStyle = GRIS.blanc; c.lineWidth = 1.5; c.lineJoin = "round"; c.beginPath();
  for (let k = 0; k <= 90; k++) {
    const r = fmin * Math.exp(lf * k / 90) / fc, gain = 1 / Math.sqrt((1 - r * r) * (1 - r * r) + (r / Q) * (r / Q));
    const d = Math.max(-40, Math.min(24, 20 * Math.log10(gain))), y = y0 + h * 0.36 - d * (d > 0 ? h * 0.36 / 24 : h * 0.64 / 40);
    if (k) c.lineTo(x1 + k / 90 * w, y); else c.moveTo(x1, y);
  }
  c.stroke();
}
/** Un point sur le fil, à u de 0 à 1. */
function surLeFil(u, depart) {
  const A = [depart, Y.acc + 11], B = [X.fil, Y.acc + 11], C = [X.fil, 828], D = [X.pan - 6, 828];
  const l1 = B[0] - A[0], l2 = C[1] - B[1], l3 = D[0] - C[0], d = u * (l1 + l2 + l3);
  if (d < l1) return [A[0] + d, A[1]];
  if (d < l1 + l2) return [B[0], B[1] + d - l1];
  return [C[0] + d - l1 - l2, C[1]];
}
function courant() {
  for (let k = impulsions.length - 1; k >= 0; k--) {
    const im = impulsions[k], u = (maintenant - im.t0) / 0.55;
    if (u >= 1) { impulsions.splice(k, 1); continue; }
    for (let q = 0; q < 6; q++) { const [x, y] = surLeFil(Math.max(0, douce(u) - q * 0.012), im.x); rond(x, y, 2.6 - q * 0.35, { f: im.c, o: (1 - u) * (1 - q / 7) * im.v }); }
  }
}
/** Ce qu'on retouche vaut aussi pour les sections qui jouent les mêmes accords : seulement si on l'a demandé, panneau ouvert. */
const avecElles = () => U.pop !== null && U.avec;
/** Retouche les accords de la section, d'un seul « défaire ». « fn » rend le rang de l'accord à ouvrir ensuite (−1 : refusé). */
function toucherAccords(fn, ouvre) {
  const s = U.section, seule = memeSuite(U.M, s).length > 0 && !avecElles(), avant = JSON.stringify(U.M);
  const rang = fn(U.M);
  if (rang === -1 || rang === false) { dire("ONE BEAT IS THE SHORTEST CHORD"); return; }
  if (avant === JSON.stringify(U.M)) return;
  histoire.push(avant); if (histoire.length > 80) histoire.shift(); apres = [];
  if (ouvre) { U.avec = avecElles(); U.pop = rang; lisse.set("pop", 0); }
  pincer("acc" + Math.max(0, U.pop === null ? 0 : U.pop), 1.3); pincer("har" + s, seule ? 1.5 : 0.8);
  if (seule) dire(U.M.sections[s].nom + " HAS ITS OWN CHORDS NOW");
  ecouterAccord();
}
/** Un accord qu'on retouche, sous lui : son degré, sa sorte, le couper ou l'ôter, et pour quelles sections. */
function popover() {
  if (U.pop === null) return;
  const M = U.M, s = U.section, suite = suiteDe(M, s), a = suite[U.pop];
  if (!a) { U.pop = null; return; }
  const pc = (X.grilleFin - X.grille) / PAS, w = 346, h = 118, x = Math.min(X.grille + a.a * pc - 8, X.grilleFin - w), y = Y.acc + 24;
  const e = vers("pop", 1, 0.06), P = 2 * (w + h), autres = memeSuite(M, s);
  c.fillStyle = "#0b0b0d"; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill();
  c.strokeStyle = GRIS.clair; c.lineWidth = 1.2; c.setLineDash([P * e, P]); c.beginPath(); c.roundRect(x, y, w, h, 8); c.stroke(); c.setLineDash([]); // son contour se trace
  cible(x, y, w, h, { clic: () => {} });
  DEGRES.forEach((dd, k) => {
    const xx = x + 31 + k * 47, la = a.d === k;
    mot(xx, y + 30, dd, { a: "center", z: 13, c: la ? GRIS.blanc : survole(xx - 20, y + 8, 40, 32) ? GRIS.blanc : GRIS.clair, o: e, e: 0.5, w: la ? 700 : 500 });
    mot(xx, y + 43, NOTES[(TON + GAMME[k]) % 12], { a: "center", z: 8, c: GRIS.faible, o: e });
    if (la) trait(xx - 10, y + 48, xx + 10, y + 48, TEINTES[0], 1.8, e);
    cible(xx - 22, y + 8, 44, 42, { clic: () => (la ? ecouterAccord() : toucherAccords((m) => { suiteAEcrire(m, s, U.avec)[U.pop].d = k; })) });
  });
  // un mot de la rangée : souligné quand il est vrai, pâle quand il ne peut rien
  const dit = (xx, yy, n, la, peut, clic, droite) => {
    const l = largeur(n, 10.5), x0 = droite ? xx - l : xx, dessus = peut && survole(x0 - 6, yy - 15, l + 12, 24);
    mot(x0, yy, n, { z: 10.5, c: la || dessus ? GRIS.blanc : peut ? GRIS.clair : GRIS.fond, w: la ? 700 : 500, o: e });
    if (la) trait(x0, yy + 6, x0 + l, yy + 6, TEINTES[0], 1.8, e);
    if (peut) cible(x0 - 6, yy - 15, l + 12, 24, { clic });
    return l;
  };
  let xg = x + 18;
  [["TRIAD", 0], ["7TH", 1]].forEach(([n, q]) => { xg += dit(xg, y + 72, n, a.q === q, true, () => (a.q === q ? ecouterAccord() : toucherAccords((m) => { suiteAEcrire(m, s, U.avec)[U.pop].q = q; }))) + 22; });
  const lr = dit(x + w - 18, y + 72, "REMOVE", false, suite.length > 1, oterCetAccord, true);
  dit(x + w - 18 - lr - 24, y + 72, "SPLIT", false, finAccord(suite, U.pop) - a.a >= 2 * TEMPS, () => toucherAccords((m) => couperAccord(m, s, U.pop, U.avec), true), true);
  // pour qui : cette section seule, ou toutes celles qui jouent les mêmes accords ; la carte les éclaire
  trait(x + 18, y + 85, x + w - 18, y + 85, GRIS.eteint, 1, e);
  const noms = autres.map((k) => M.sections[k].nom).join(" · ");
  xg = x + 18 + dit(x + 18, y + 104, "ONLY IN " + M.sections[s].nom, !U.avec || !autres.length, autres.length > 0, () => { U.avec = false; }) + 22;
  if (autres.length) dit(xg, y + 104, "ALSO IN " + (noms.length > 15 ? autres.length + " OTHERS" : noms), U.avec, true, () => { U.avec = true; pincer("har" + s, 0.8); autres.forEach((k) => pincer("har" + k, 0.8)); });
}
function oterCetAccord() {
  const k = U.pop;
  if (k === null || suiteDe(U.M, U.section).length < 2) return;
  toucherAccords((m) => { oterAccord(m, U.section, k, U.avec); });
  U.pop = Math.max(0, k - 1); lisse.set("pop", 0);
}
function ecouterAccord() {
  if (U.pop === null || U.joue || !Son.ouvrir()) return;
  accorderLeSon();
  const a = suiteDe(U.M, U.section)[U.pop], b = U.M.bras[0], t = Son.temps() + 0.01;
  if (!a) return;
  (a.q ? [0, 2, 4, 6] : [0, 2, 4]).forEach((k) => Son.note(0, "nappe", midiDe(BASES.accords, a.d + k), t, 0.5, 80, b.m));
  niveaux[0] = 0.8;
}

// --- Les gestes ---------------------------------------------------------------------------------------------------------
function choisir(i, s) {
  const brasChange = i !== U.bras, secChange = s !== U.section;
  if (brasChange) { toutLacher(); allumees.clear(); }
  U.bras = i; U.note = null; U.pop = null; U.molette = null;
  if (secChange) { U.section = s; if (U.joue) U.attente = s === seq ? null : s; else U.jouee = seq = s; }
  if (brasChange || secChange) { essuie = maintenant; pincer("rang" + i, 1); }
}
function dupliquer() {
  if (U.M.sections.length >= SECTIONS_MAX) return dire("SIXTEEN SECTIONS AT MOST");
  let n = 0; ecrire((m) => { n = dupliquerSection(m, U.section); }); choisir(U.bras, n); pincer("sec" + n, 1.4); dire("COPIED · TOUCH ITS NOTES OR ITS CHORDS, THEY BECOME ITS OWN");
}

function image(ms, seule) {
  const t = ms / 1000;
  dt = Math.min(0.05, t - maintenant || 0.016); maintenant = t;
  const pos = position(), son = Son.temps();
  // ce qui vient d'être joué : l'écran y répond
  while (fileVue.length && fileVue[0].t <= son) {
    const v = fileVue.shift();
    if (v.faire) { v.faire(); continue; }
    const { e, p } = v, b = U.M.bras[e.i];
    if (b.sorte === "kit" && e.fut === 0) dernierKick = maintenant;
    niveaux[e.i] = Math.max(niveaux[e.i], Math.min(1, e.v / 100 * Math.pow(10, b.vol / 40)));
    eclats.set(e.i + ":" + p + ":" + e.ligne, maintenant);
    if (e.i === U.bras) { if (b.sorte === "kit") allumees.set("f" + e.fut, maintenant); else { e.notes.forEach((n) => allumees.set(n, maintenant)); if (b.sorte === "accords") allumees.set("d" + accordAu(U.M, Math.min(U.jouee, U.M.sections.length - 1), p).d, maintenant); } }
    if (e.i === U.bras && U.jouee === U.section) {
      const pc = (X.grilleFin - X.grille) / PAS;
      if (b.sorte === "kit") pincer("g" + e.ligne, e.v / 100);
      else if (b.sorte === "basse" || b.sorte === "melodie") pincer("g" + (LIGNES - 1 - e.ligne), e.v / 110);
      if (impulsions.length < 14) impulsions.push({ t0: maintenant, x: X.grille + p * pc, c: TEINTES[e.i], v: 0.5 + e.v / 200 });
    }
  }
  for (let k = 0; k < 8; k++) niveaux[k] *= Math.exp(-dt / 0.16);
  if (Son.pret()) U.M.bras.forEach((b, i) => { if (entendu(U.M, i)) niveaux[i] = Math.max(niveaux[i], Math.min(1, Son.niveau(i) * Math.pow(10, b.vol / 40) * 1.5)); }); // la queue d'une note tenue
  accorderLeSon();
  if (eclats.size > 400) eclats.clear();

  c.setTransform(toile.width / LARG, 0, 0, toile.height / HAUT, 0, 0);
  c.fillStyle = "#000"; c.fillRect(0, 0, LARG, HAUT);
  cibles = [];
  barre(pos); bras(); carte(pos); pieuvre(); editeur(pos); panneau(); courant(); popover();
  if (U.dit && maintenant - U.ditA < 2.6) { const o = Math.min(1, (2.6 - (maintenant - U.ditA)) / 0.4); mot(X.bras + 22, Y.sections - 34, U.dit, { z: 10.5, c: GRIS.blanc, o }); }
  if (!seule) requestAnimationFrame(image);
}

// la souris
let prise = null;
const lieu = (ev) => { const r = toile.getBoundingClientRect(); return [(ev.clientX - r.left) * LARG / r.width, (ev.clientY - r.top) * HAUT / r.height]; };
const sous = (x, y) => { for (let k = cibles.length - 1; k >= 0; k--) if (dedans(cibles[k], x, y)) return cibles[k]; return null; };
toile.addEventListener("pointermove", (ev) => {
  const [x, y] = lieu(ev);
  U.sx = x; U.sy = y; U.dernier = U.bouge = maintenant;
  if (prise && prise.touche !== undefined) { // on glisse d'une touche à l'autre
    const z = sous(x, y), cle = z && z.tenir ? z.touche : null;
    if (cle !== prise.touche) { lacherTouche(prise.touche); prise.touche = cle; if (cle !== null) z.tenir(force(z, y)); }
    return;
  }
  if (prise) {
    const dx = x - prise.x, dy = y - prise.y;
    if (prise.z.lache && Math.hypot(dx, dy) < 6) return; // ce qu'on tire d'une place à une autre ne part pas au premier frisson
    if (prise.z.curseur === "grab") toile.style.cursor = "grabbing";
    if (prise.z.glisser) prise.z.glisser(dx, dy, prise.v0);
    return;
  }
  const z = sous(x, y);
  toile.style.cursor = z ? z.curseur || "pointer" : "default";
  U.molette = z && z.survol ? z.survol : null;
});
toile.addEventListener("pointerdown", (ev) => {
  const [x, y] = lieu(ev), z = sous(x, y);
  U.sx = x; U.sy = y; U.dernier = U.bouge = maintenant; toile.focus(); // un doigt ne bouge pas avant de toucher
  if (U.pop !== null && !(z && y > Y.acc - 30 && y < Y.acc + 144)) U.pop = null;
  if (!z) return;
  if (z.tenir) { z.tenir(force(z, y)); prise = { z, x, y, touche: z.touche }; try { toile.setPointerCapture(ev.pointerId); } catch (e) { /* sans capture, le geste finit au bord */ } return; }
  if (z.appui) z.appui(x, y);
  prise = { z, x, y, v0: z.debut ? z.debut() : 0, avant: z.glisser ? JSON.stringify(U.M) : null };
  try { toile.setPointerCapture(ev.pointerId); } catch (e) { /* sans capture, le geste finit au bord */ }
});
/** Plus bas sur la touche, plus fort. */
const force = (z, y) => Math.round(62 + 58 * Math.max(0, Math.min(1, (y - z.y) / z.h)));
const lacher = (ev) => {
  if (!prise) return;
  if (prise.touche !== undefined) { if (prise.touche !== null) lacherTouche(prise.touche); prise = null; return; }
  const [x, y] = lieu(ev), z = prise.z;
  if (prise.avant !== null && prise.avant !== JSON.stringify(U.M)) { histoire.push(prise.avant); apres = []; } // un réglage tiré se défait d'un coup
  if (Math.hypot(x - prise.x, y - prise.y) < 6) { if (z.clic) z.clic(); }
  else if (z.lache) z.lache(x, y);
  prise = null; U.tire = null;
};
toile.addEventListener("pointerup", lacher);
toile.addEventListener("pointercancel", () => { toutLacher(); prise = null; U.tire = null; });
window.addEventListener("blur", toutLacher);
window.addEventListener("keyup", (ev) => {
  if (ev.key === "Meta") return toutLacher(); // macOS ne dit pas qu'une touche se lève tant que ⌘ est tenue
  const cle = auClavier.get(ev.code);
  if (cle !== undefined) { lacherTouche(cle); auClavier.delete(ev.code); }
});
toile.addEventListener("pointerleave", () => { if (!prise) U.molette = null; });
window.addEventListener("keydown", (ev) => {
  if (ev.target && /INPUT|TEXTAREA/.test(ev.target.tagName)) return;
  const k = ev.key, n = U.M.sections.length, chiffre = /^Digit([1-8])$/.exec(ev.code || ""); // les chiffres par leur touche : sans majuscule sur un clavier français
  U.dernier = maintenant;
  if (ev.metaKey || ev.ctrlKey) {
    if (k === "z" || k === "Z") { defaire(ev.shiftKey ? 1 : -1); ev.preventDefault(); }
    else if (k === "d") { dupliquer(); ev.preventDefault(); }
    return;
  }
  if (k === " ") { if (!ev.repeat) U.joue ? arreter() : jouer(); ev.preventDefault(); }
  else if (chiffre && U.M.bras[+chiffre[1] - 1]) choisir(+chiffre[1] - 1, U.section);
  else if (k === "ArrowRight") { choisir(U.bras, (U.section + 1) % n); ev.preventDefault(); }
  else if (k === "ArrowLeft") { choisir(U.bras, (U.section + n - 1) % n); ev.preventDefault(); }
  else if (k === "ArrowDown") { choisir((U.bras + 1) % U.M.bras.length, U.section); ev.preventDefault(); }
  else if (k === "ArrowUp") { choisir((U.bras + U.M.bras.length - 1) % U.M.bras.length, U.section); ev.preventDefault(); }
  else if (k === "Escape") { U.pop = null; U.propose = null; U.note = null; U.tire = null; }
  else if ((k === "Backspace" || k === "Delete") && U.pop !== null) { oterCetAccord(); ev.preventDefault(); }
  else if ((k === "Backspace" || k === "Delete") && U.note) { const e = U.note; ecrire((m) => { const mo = motifAEcrire(m, U.bras, U.section), q = mo.findIndex((x) => x.p === e.p && x.n === e.n && x.f === e.f); if (q >= 0) mo.splice(q, 1); }); U.note = null; ev.preventDefault(); }
  else if (!ev.altKey && lettreJoue(ev.code)) ev.preventDefault();
});

function tailler() {
  const r = toile.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  toile.width = Math.round(r.width * d); toile.height = Math.round(r.width * HAUT / LARG * d);
}
window.addEventListener("resize", tailler);
tailler();
U.sx = 700; U.sy = 500;
const partir = () => requestAnimationFrame((ms) => { maintenant = ms / 1000; debut = maintenant; essuie = maintenant + 0.7; U.dernier = maintenant; requestAnimationFrame(image); });
const demarrer = (d) => {
  reprendre(d);
  if (chaud && chaud.snapshot) chaud.snapshot(garde);
  if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('500 12px Jura'), new Promise((ok) => setTimeout(ok, 1500))]).then(partir, partir);
  else partir();
};
if (chaud && chaud.ready) chaud.ready(demarrer); else demarrer((chaud && chaud.data) || {});
