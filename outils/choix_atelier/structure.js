// L'écran où l'on compose, en entier (1200 × 680), redessiné selon les choix de structure (STRUCTURE de choix.js).
// Le moment montré : la basse est choisie, dans le couplet ; on retouche le deuxième accord. « Aujourd'hui » est le même
// dessin sans aucun choix : COMPO tel qu'il est dans app/src/interface/bureau/ (lieux/compo/lieu.ts donne ses parts).
//
// Il rend sa hauteur et ses zones : une question n'en montre que la sienne, par le viewBox.
"use strict";

APERCUS.ecran = (d, on, W) => {
  const bleu = T[1];
  let H = 680; // il s'allonge quand ce qu'on a choisi ne laisserait plus de place à la grille
  const carte = on("fo-carte"), onglets = on("fo-onglets");
  const forme = on("c-console") ? "console" : on("c-cartes") ? "cartes" : "auj";
  const gd = on("d-petit") ? "petit" : on("d-phrase") ? "phrase" : on("d-bascule") ? "bascule" : "auj";
  const droite = on("dr-surplace") ? "surplace" : on("dr-pile") ? "pile" : "auj";
  const SECTIONS = [["INTRO", 8], ["VERSE", 16], ["BREAK", 8], ["DROP", 16]];
  // les accords par section : la suite de chacune (ses degrés, et le pas où ils commencent). INTRO et VERSE jouent la même
  const ac = on("ac-section"), SUITES = "AABC", HARMONIE = { A: [["I", 0], ["I", 16], ["III", 24]], B: [["IV", 0], ["VI", 16]], C: [["VI", 0], ["IV", 8], ["I", 16], ["V", 24]] };
  const pourQui = (x, y) => { const l = lg("ONLY IN VERSE", 9); d.t(x, y, "ONLY IN VERSE", { z: 9, c: G.blanc, w: 700 }); d.l(x, y + 6, x + l, y + 6, { c: bleu, w: 1.5 }); d.t(x + l + 18, y, "ALSO IN INTRO", { z: 9, c: G.clair }); };
  const CASES = ["AAAA", ".A.B", "AA.A", "..AB", ".A.B"];
  const BRAS = [["CHORDS", "FLUTE", 0.7, "−6.0"], ["BASS", "FROM REESE", 0.55, "−9.5"], ["ARP", "FROM CHOEUR", 0.8, "−12.0"], ["MELODY", "FROM CAISSE", 0.2, "−14.5"], ["DRUMS", "ROUND · BRIGHT · 808", 0.9, "−4.0"]];
  const zones = {};
  const touche = (x, y, s) => { if (!on("cl-commandes")) return 0; const l = lg(s, 8, 0.4) + 7; d.r(x, y - 10, l, 13, { c: G.mot, rx: 3 }); d.t(x + l / 2, y, s, { a: "middle", z: 8, c: G.clair, e: 0.4 }); return l + 5; };

  // --- la barre ------------------------------------------------------------------------------------------------------
  const yb = 28;
  d.t(24, yb, "DEPART", { c: G.blanc, z: 13, w: 700 });
  d.p(`M94,${yb - 8} l4.5,4.5 l4.5,-4.5`, { c: G.blanc, w: 1.4 });
  if (on("vi-palette")) {
    d.r(150, yb - 12, 42, 16, { c: G.mot, rx: 3 });
    d.t(171, yb, "CMD K", { a: "middle", z: 8, c: G.clair, e: 0.4 });
    d.t(202, yb, "TYPE WHAT YOU WANT", { z: 9, c: G.faible });
    d.l(202, yb + 6, 350, yb + 6, { c: G.fond });
  }
  const lieux = on("li-trois") ? ["COMPOSE", "MIX", "LIVE"] : on("li-deux") ? ["COMPOSE", "LIVE"] : ["COMPO", "SOUND", "MIX", "LIVE"];
  let xl = 470;
  lieux.forEach((n, i) => {
    d.t(xl, yb, n, { c: i === 0 ? G.blanc : G.mot, z: 12, w: i === 0 ? 700 : 500 });
    if (i === 0) d.o(xl + lg(n, 12) / 2, yb + 10, 1.5, { f: G.blanc, c: "none" });
    xl += lg(n, 12) + 30;
  });
  let xr = W - 24;
  d.p(`M${xr - 12},${yb - 12} L${xr},${yb - 4.5} L${xr - 12},${yb + 3} Z`, { c: G.blanc, w: 1.5 });
  xr -= 30;
  if (on("la-section")) {
    d.t(xr, yb, "SONG", { a: "end", z: 10, c: G.mot });
    xr -= lg("SONG", 10) + 12;
    d.t(xr, yb, "LOOP", { a: "end", z: 10, c: G.blanc, w: 700 });
    d.l(xr - lg("LOOP", 10), yb + 6, xr, yb + 6, { c: G.blanc, w: 1.4 });
    xr -= lg("LOOP", 10) + 22;
  }
  d.t(xr, yb, "2.3", { a: "end", z: 10, c: G.mot });
  xr -= 34;
  d.t(xr, yb, "124 BPM", { a: "end", z: 11, c: G.blanc });
  xr -= lg("124 BPM", 11) + 22;
  d.t(xr, yb, "REC", { a: "end", z: 11, c: G.mot });
  d.o(xr - lg("REC", 11) - 8, yb - 4, 5, { c: G.mot, w: 1.4 });
  xr -= 66;
  d.p(`M${xr},${yb - 8} h-9 a4.6,4.6 0 0 0 0,9.2 h6 M${xr - 4},${yb - 12} l4,4 l-4,4`, { c: G.faible, w: 1.3 });
  xr -= 28;
  d.p(`M${xr - 13},${yb - 8} h9 a4.6,4.6 0 0 1 0,9.2 h-6 M${xr - 9},${yb - 12} l-4,4 l4,4`, { c: G.blanc, w: 1.3 });
  xr -= 30;
  d.p(`M${xr - 10},${yb + 3} v-14 l10,4 l-10,4`, { c: G.mot, w: 1.3 });
  zones.barre = [0, 0, W, 50];

  // --- un bras : son nom, son son, et ce qui le règle ----------------------------------------------------------------
  const ligneBras = (x, y, w, i, avecMotif) => {
    const [nom, son, niv, vol] = BRAS[i], t = T[i], choisi = i === 1, m = MOTIFS[i];
    signe(d, i, x + 10, y - 4, t);
    d.t(x + 28, y, nom, { z: 12, c: choisi ? G.blanc : G.clair, w: choisi ? 700 : 500 });
    const part = (parseFloat(vol.replace("−", "-")) + 60) / 66;
    if (forme === "auj") {
      d.t(x + 28, y + 11, son.slice(0, 10), { z: 7.5, c: choisi ? G.clair : G.mot });
      if (avecMotif) for (let k = 0; k < 16; k++) { const xb = x + w - 124 + k * 4.4; d.l(xb, y + 2, xb, y + 2 - (m[k] === "1" ? 9 : 1.4), { c: t, w: 1.4, o: m[k] === "1" ? 1 : 0.5 }); }
      if (avecMotif) d.t(x + w - 42, y, "A", { z: 9, c: G.mot });
      d.o(x + w - 14, y - 4, 5.4, { c: G.blanc, w: 1.3 });
      d.o(x + w - 14, y - 4, 2.3, { f: t, c: "none" });
      d.l(x + 28, y + 18, x + w - 2, y + 18, { c: G.eteint });
      d.l(x + 28, y + 18, x + 28 + part * (w - 60), y + 18, { c: t, w: 1.5, o: choisi ? 1 : 0.6 }); // ce trait est son volume : on tire le bras de côté
      return;
    }
    const haut = forme === "cartes";
    d.t(x + 28, y + 11, son, { z: 7.5, c: choisi ? G.clair : G.mot });
    const xm = x + w - (haut ? 150 : 156);
    d.t(xm, y, "M", { z: 9.5, c: i === 3 ? G.blanc : G.mot, w: i === 3 ? 700 : 500 });
    d.t(xm + 16, y, "S", { z: 9.5, c: G.mot });
    const xa = xm + 36, xb = x + w - 48, xk = xa + part * (xb - xa), yf = haut ? y + 12 : y - 4;
    d.l(xa, yf, xb, yf, { c: G.fond, w: 1.4 });
    d.l(xk, yf - 6, xk, yf + 6, { c: G.blanc, w: 2 });
    animer(d.l(xa, yf + 7, xa + niv * (xb - xa), yf + 7, { c: t, w: 2 }), "x2", `${xa + niv * (xb - xa)};${xa + niv * 0.55 * (xb - xa)};${xa + niv * (xb - xa)}`, TEMPS);
    d.t(x + w - 2, y, vol, { a: "end", z: 8.5, c: G.clair, e: 0.3 });
    d.t(x + w - 2, y + 10, "DB", { a: "end", z: 6.5, c: G.faible });
    if (haut && avecMotif) for (let k = 0; k < 16; k++) { const xp = x + 28 + k * 5.2; d.l(xp, y + 30, xp, y + 30 - (m[k] === "1" ? 9 : 1.4), { c: t, w: 1.5, o: m[k] === "1" ? 1 : 0.5 }); }
    d.l(x + 28, y + (haut ? 34 : 20), x + w - 2, y + (haut ? 34 : 20), { c: G.eteint });
  };
  const pasDeBras = forme === "cartes" ? 48 : forme === "console" ? 36 : 34;

  // --- le panneau de droite --------------------------------------------------------------------------------------------
  const PX = 924, PW = 260;
  const accord = (y, court) => {
    d.t(PX, y, "CHORD 2", { z: 9, c: G.mot });
    d.t(PX + 62, y + 1, "Bm7", { z: 15, c: G.blanc, e: 0.6 });
    ["I", "II", "III", "IV", "V", "VI", "VII"].forEach((s, k) => { const x = PX + 8 + k * 36; d.t(x, y + 26, s, { a: "middle", z: 10, c: k === 0 ? G.blanc : G.clair, e: 0.3 }); if (k === 0) d.l(x - 8, y + 32, x + 8, y + 32, { c: bleu, w: 1.5 }); });
    ["TRIAD", "7TH", "9TH", "SUS", "POWER"].forEach((s, k) => { const x = PX + k * 52; d.t(x, y + 50, s, { z: 9, c: k === 1 ? G.blanc : G.mot, w: k === 1 ? 700 : 500 }); if (k === 1) d.l(x, y + 56, x + lg(s, 9), y + 56, { c: bleu, w: 1.5 }); });
    if (ac) { pourQui(PX, y + 76); y += 26; }
    if (court) return y + 66;
    [["BEATS", "4"], ["INVERT", "0"], ["SPREAD", "CLOSE"], ["OCTAVE", "0"]].forEach(([n, v], k) => { const x = PX + 30 + k * 66; d.t(x, y + 82, n, { a: "middle", z: 8 }); if (v.length > 2) d.t(x, y + 101, v, { a: "middle", z: 10, c: G.blanc, w: 700 }); else d.n(x, y + 104, v, { a: "middle", z: 20 }); d.l(x - 24, y + 111, x + 24, y + 111, { c: G.eteint, w: 1.3 }); });
    d.t(PX, y + 136, "LINK      EARLIER      LATER      REMOVE", { z: 8.5, c: G.clair });
    d.t(PX + PW, y + 136, "DONE", { a: "end", z: 9, c: G.blanc, w: 700 });
    return y + 150;
  };
  const leSon = (y, avecDessin) => {
    if (avecDessin) {
      const cx = PX + PW / 2, cy = y + 58;
      if (gd === "petit") { // le dessin de ce qu'on touche : ici, la note
        for (let k = 0; k < 4; k++) d.p(`M${PX + 20},${y + 24 + k * 18} Q${cx},${y + 28 + k * 18} ${PX + PW - 20},${y + 24 + k * 18}`, { c: G.faible, w: 1 });
        d.l(PX + 20, y + 14, PX + 20, y + 88, { c: G.clair, w: 1.2 }); d.l(PX + PW - 20, y + 14, PX + PW - 20, y + 88, { c: G.clair, w: 1.2 });
        oiseau(d, cx + 30, y + 43, 1.6, G.blanc); oiseau(d, cx - 60, y + 79, 1.3);
        d.t(PX, y + 108, "STEP 11  ·  G#4  ·  VEL 100", { z: 8.5, c: G.clair });
      } else {
        d.o(cx, cy, 48, { c: G.clair, w: 1.2 });
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; d.l(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48, cx + Math.cos(a + 1.9) * 19, cy + Math.sin(a + 1.9) * 19, { c: G.clair, w: 1 }); }
        d.t(PX, y + 26, "CUTOFF", { z: 10, c: G.blanc }); d.n(PX, y + 52, "50", { z: 24 });
        d.t(PX + PW, y + 26, "NOISE", { a: "end", z: 10 }); d.n(PX + PW, y + 52, "0", { a: "end", z: 24, c: G.mot });
      }
      y += 124;
    }
    d.p(`M${PX + 4},${y - 8} l-5,5 l5,5`, { c: G.clair, w: 1.3 }); d.p(`M${PX + PW - 4},${y - 8} l5,5 l-5,5`, { c: G.clair, w: 1.3 });
    d.t(PX + PW / 2, y, "REESE", { a: "middle", z: 12, c: G.blanc, w: 700 });
    d.p(`M${PX + PW / 2 + 30},${y - 7} l4,4 l4,-4`, { c: G.blanc, w: 1.3 });
    [["CUTOFF", "50"], ["RESO", "0"], ["DRIVE", "0"], ["NOISE", "0"], ["VIBRATO", "0"], ["DECAY", "50"], ["WIDTH", "50"], ["SPACE", "0"]].forEach(([n, v], k) => {
      const x = PX + 32 + (k % 4) * 65, yy = y + 30 + Math.floor(k / 4) * 52;
      d.t(x, yy, n, { a: "middle", z: 8 });
      d.n(x, yy + 24, v, { a: "middle", z: 21 });
      d.l(x - 24, yy + 31, x + 24, yy + 31, { c: G.eteint, w: 1.3 });
      if (v !== "0") { d.l(x - 24, yy + 31, x, yy + 31, { c: bleu, w: 1.6 }); d.l(x, yy + 27, x, yy + 35, { c: G.blanc, w: 1.4 }); }
    });
    y += 138;
    const tout = on("li-trois") || on("li-deux");
    d.t(PX + PW, y, tout ? "THE WHOLE SOUND" : "ALL SETTINGS", { a: "end", z: 9, c: G.clair });
    if (tout) d.p(`M${PX + PW - lg("THE WHOLE SOUND", 9) - 16},${y - 8} h7 v7 M${PX + PW - lg("THE WHOLE SOUND", 9) - 9},${y - 8} l-7,7`, { c: G.clair, w: 1.1 });
    [["SATUR", 0.3], ["WIDTH", 0.55]].forEach(([n, v], k) => { const yy = y + 26 + k * 22; d.o(PX + 6, yy - 4, 5, { c: G.blanc, w: 1.2 }); d.o(PX + 6, yy - 4, 2, { f: bleu, c: "none" }); d.t(PX + 24, yy, n, { z: 10, c: G.blanc }); d.l(PX + 150, yy - 4, PX + PW, yy - 4, { c: G.eteint }); d.o(PX + 150 + v * 110, yy - 4, 2.4, { f: G.blanc, c: "none" }); });
    d.t(PX, y + 74, "+   ADD AN EFFECT", { z: 9.5 });
    return y + 84;
  };
  if (droite === "auj") accord(76, false); // aujourd'hui : l'accord qu'on retouche prend la place du son
  else if (droite === "pile") leSon(accord(76, true) + 24, false);
  else leSon(70, true);
  zones.droite = [PX - 16, 50, PW + 32, droite === "auj" ? (ac ? 276 : 250) : 430];

  // --- à gauche : les bras, et avec eux la carte du morceau si elle est là ------------------------------------------
  let yEd, xEd, wEd; // où commence l'éditeur
  const carteDuMorceau = (x0, x1, y0, ys) => {
    const total = SECTIONS.reduce((a, s) => a + s[1], 0), lw = (x1 - x0 - 110) / total, xsec = [];
    let xs = x0;
    SECTIONS.forEach(([nom, mes], k) => {
      const w = mes * lw, ici = k === 1, joue = on("la-section") && ici;
      xsec.push([xs, w]);
      if (joue) d.p(`M${xs},${y0 - 9} l8,4.5 l-8,4.5 Z`, { f: G.blanc, c: "none" });
      d.t(xs + (joue ? 13 : 0), y0, nom, { z: 11.5, c: ici ? G.blanc : G.clair, w: ici ? 700 : 500 });
      d.t(xs + w - 12, y0, String(mes), { a: "end", z: 8.5, c: G.mot });
      d.l(xs, y0 + 8, xs + w - 12, y0 + 8, { c: ici ? G.blanc : G.fond, w: ici ? 1.6 : 1 });
      xs += w;
    });
    d.t(xs + 2, y0 + 2, "+", { z: 17, c: G.blanc, w: 300 });
    if (on("vi-dupliquer")) touche(xs + 22, y0, "CMD D");
    if (on("vi-arranger")) { d.t(xs + 22, y0 + (on("vi-dupliquer") ? 18 : 0), "ARRANGE", { z: 9, c: G.blanc }); d.l(xs + 22, y0 + (on("vi-dupliquer") ? 24 : 6), xs + 22 + lg("ARRANGE", 9), y0 + (on("vi-dupliquer") ? 24 : 6), { c: G.clair, d: "1.5 2" }); }
    if (ac) xsec.forEach(([cx, cw], k) => { // leurs accords, sous leur nom : la même suite qu'à gauche, le trait continue
      const ici = k === 1, yh = y0 + 25;
      d.l(k > 0 && SUITES[k] === SUITES[k - 1] ? cx - 12 : cx, yh + 5, cx + cw - 12, yh + 5, { c: ici ? G.blanc : G.mot, w: ici ? 1.4 : 1 });
      HARMONIE[SUITES[k]].forEach(([s, a]) => { const xa = cx + a / 32 * (cw - 12) + 0.5; d.l(xa, yh + 2, xa, yh + 8, { c: ici ? G.blanc : G.mot }); d.t(xa, yh, s, { z: 9, c: ici ? G.blanc : G.clair, e: 0.2 }); });
    });
    ys.forEach((y, i) => [...CASES[i]].forEach((c, k) => {
      const [cx, cw] = xsec[k], ici = k === 1, pris = ici && i === 1;
      if (c === ".") { d.o(cx + 6, y - 3, 1.1, { f: G.fond, c: "none" }); return; }
      const suite = on("mo-seules") && k > 0 && CASES[i][k - 1] === c; // le même motif qu'à gauche : le trait continue
      d.l(suite ? cx - 12 : cx, y, cx + cw - 12, y, { c: T[i], w: pris ? 3 : 2, o: ici ? 1 : 0.6 });
      for (let n = 0; n < 8; n++) if (MOTIFS[i][(n * 2 + (c === "B" ? 3 : 0)) % 16] === "1") d.l(cx + 4 + n * Math.min(9, (cw - 24) / 8), y - 4, cx + 4 + n * Math.min(9, (cw - 24) / 8), y - 11, { c: T[i], w: 1.5, o: ici ? 0.95 : 0.45 });
      if (!on("mo-seules")) d.t(cx + cw - 16, y - 5, c, { a: "end", z: 8, c: ici ? G.blanc : G.mot });
      if (pris) d.r(cx - 6, y - 17, cw - 2, 25, { c: G.blanc, rx: 4, w: 1.3 });
    }));
    const [cx, cw] = xsec[1], xp = cx + cw * 0.16;
    d.l(xp, y0 + 12, xp, ys[ys.length - 1] + 8, { c: G.blanc, w: 1.1, o: 0.8 });
  };
  if (carte) {
    const x0 = 16, wc = 286, y0 = 74, pas = forme === "cartes" ? 44 : 29;
    pieuvre(d, x0 + 12, y0 - 10, 6.5, { w: 1.1 });
    d.t(x0 + 28, y0, "5 TRACKS", { z: 8.5, c: G.mot });
    if (ac) d.t(x0 + 28, y0 + 25, "HARMONY", { z: 8.5, c: G.mot });
    const ys = BRAS.map((_, i) => y0 + (ac ? 54 : 30) + i * pas);
    ys.forEach((y, i) => ligneBras(x0, y, wc, i, false));
    carteDuMorceau(x0 + wc + 22, 900, y0, ys);
    const yFin = ys[ys.length - 1] + (forme === "cartes" ? 40 : 26);
    d.t(x0 + 28, yFin + 12, "+   ADD A TRACK", { z: 9 });
    d.l(x0, yFin + 24, 900, yFin + 24, { c: G.fond });           // la séparation, qu'on tire
    d.l(440, yFin + 24, 476, yFin + 24, { c: G.clair, w: 3 });
    zones.haut = [6, 50, 906, yFin - 20];
    zones.bras = [6, 50, wc + 24, yFin - 20];
    yEd = yFin + 34; xEd = 16; wEd = 884;
  } else {
    const x0 = 16, wc = 260;
    const pos = [[44, 112], [92, 128], [142, 112], [196, 128], [244, 112]];
    pos.forEach(([x, y], i) => { const c = i === 1 ? G.blanc : G.faible; d.p(`M146,${86} C146,${y - 28} ${x},88 ${x},${y - 12}`, { c, w: i === 1 ? 1.5 : 1.1 }); d.l(x - 15, y - 12, x + 15, y - 12, { c: i === 1 ? G.blanc : G.mot, w: 1.7 }); d.t(x, y, BRAS[i][0], { a: "middle", z: 8, c: i === 1 ? G.blanc : G.mot }); });
    pieuvre(d, 146, 68, 12);
    const ys = BRAS.map((_, i) => 168 + i * pasDeBras);
    ys.forEach((y, i) => ligneBras(x0, y, wc, i, true));
    const yFin = ys[ys.length - 1] + pasDeBras;
    d.t(x0 + 28, yFin, "+   ADD A TRACK", { z: 9 });
    d.t(x0, H - 22, forme === "auj" ? "TYPE     NAME     SOLO     COPY     REMOVE" : "TYPE     NAME     COPY     REMOVE", { z: 8.5, c: G.clair });
    zones.bras = [6, 50, wc + 24, yFin - 30];
    yEd = 58; xEd = 300; wEd = 600;
    if (onglets) {
      let xs = xEd;
      SECTIONS.forEach(([nom, mes], k) => { const ici = k === 1, joue = on("la-section") && ici; if (joue) d.p(`M${xs},${yEd + 6} l8,4.5 l-8,4.5 Z`, { f: G.blanc, c: "none" }); const xn = xs + (joue ? 13 : 0); d.t(xn, yEd + 15, nom, { z: 10.5, c: ici ? G.blanc : G.clair, w: ici ? 700 : 500 }); d.t(xn + lg(nom, 10.5) + 6, yEd + 15, String(mes), { z: 8.5, c: G.mot }); if (ici) d.l(xn, yEd + 22, xn + lg(nom, 10.5), yEd + 22, { c: G.blanc, w: 1.6 }); xs = xn + lg(nom, 10.5) + 44; });
      d.t(xs, yEd + 17, "+", { z: 17, c: G.blanc, w: 300 });
      if (on("vi-arranger")) d.t(xs + 22, yEd + 15, "ARRANGE", { z: 9, c: G.blanc });
      zones.haut = [xEd - 10, 50, wEd + 20, 84];
      yEd += 34;
    } else zones.haut = [xEd - 10, 50, wEd + 20, 46];
  }

  // --- l'éditeur : la suite d'accords, le dessin, la ligne, la grille, les réglages du pas, ce qu'on joue ------------
  const replie = on("ba-repli"), hB = replie ? 16 : 52, hauteurDessin = gd === "auj" ? 106 : gd === "phrase" ? 50 : 0;
  H = Math.max(H, yEd + 42 + hauteurDessin + 28 + (on("au-lignes") ? 62 : 0) + (on("au-deux") ? 84 : 0) + 118 + 68 + hB + 14); // 118 : la grille, au moins
  const x0 = xEd + 52, gw = wEd - 60, cols = 32, pc = gw / cols, aligne = carte || onglets;
  const yS = yEd + 20;
  const ACC = [["BMAJ7", 0, 16], ["Bm7", 16, 24], ["D", 24, 32]];
  let xAcc = 0;
  ACC.forEach(([nom, a, b], k) => {
    const xa = aligne ? x0 + a * pc : xEd + [0, 250, 390][k], xb2 = aligne ? x0 + b * pc - 6 : xEd + [236, 376, 500][k], ici = k === 1;
    if (ici) xAcc = xa;
    d.t(xa, yS, nom, { z: 15, c: ici ? G.blanc : k === 0 ? G.clair : G.faible, e: 0.8 });
    d.l(xa, yS + 8, xb2, yS + 8, { c: ici ? G.blanc : G.fond, w: ici ? 1.6 : 1 });
    if (aligne) d.l(xa, yS + 5, xa, yS + 11, { c: ici ? G.blanc : G.fond });
  });
  if (ac) { // à qui sont ces accords
    if (aligne) { d.t(xEd, yS - 5, "VERSE", { z: 9, c: G.blanc, w: 700 }); d.t(xEd, yS + 6, "HARMONY", { z: 7, c: G.mot, e: 0.3 }); }
    else d.t(xEd + wEd - 40, yS, "VERSE", { a: "end", z: 9, c: G.blanc, w: 700 });
  }
  d.t(xEd + wEd - 2, yS - 6, "B", { a: "end", z: 10, c: G.blanc, w: 700 });
  d.t(xEd + wEd - 2, yS + 5, "MAJOR", { a: "end", z: 7 });
  let y = yS + 22;
  if (gd === "auj") { // le grand dessin : 42 % de la hauteur, un pas à la fois
    const hD = Math.min(carte ? 102 : 176, (H - yEd) * 0.34), cx = xEd + wEd / 2;
    [["STEP", "11", -170], ["LENGTH", "4", 96], ["VEL", "100", 178]].forEach(([n, v, dx]) => { d.t(cx + dx, y + 16, n, { a: "middle", z: 10 }); d.n(cx + dx, y + 46, v, { a: "middle", z: 26 }); });
    d.n(cx - 50, y + 50, "G#2", { a: "middle", z: 44 });
    const yf = y + 70, n = Math.max(2, Math.floor((hD - 76) / 15));
    for (let k = 0; k < n; k++) d.p(`M${cx - 180},${yf + k * 15} Q${cx},${yf + k * 15 + 5} ${cx + 180},${yf + k * 15}`, { c: G.faible, w: 1 });
    d.l(cx - 180, yf - 8, cx - 180, yf + (n - 1) * 15 + 8, { c: G.clair, w: 1.3 }); d.l(cx + 180, yf - 8, cx + 180, yf + (n - 1) * 15 + 8, { c: G.clair, w: 1.3 });
    oiseau(d, cx + 40, yf, 1.5, G.blanc); if (n > 1) oiseau(d, cx - 120, yf + 15, 1.5);
    y += hD + 4;
  } else if (gd === "phrase") {
    for (let k = 0; k < 3; k++) d.p(`M${x0},${y + 14 + k * 13} Q${x0 + gw / 2},${y + 18 + k * 13} ${x0 + gw},${y + 14 + k * 13}`, { c: G.faible, w: 1 });
    [2, 5, 9, 13, 18, 22, 27, 30].forEach((c, k) => oiseau(d, x0 + c * pc, y + 14 + (k % 3) * 13, 0.7, c === 18 ? G.blanc : G.mot));
    y += 50;
  }
  // la ligne
  const yL = y + 14;
  let x = xEd;
  if (aligne) { d.t(x, yL, "BASS  ·  VERSE", { z: 10, c: G.blanc, w: 700 }); x += lg("BASS  ·  VERSE", 10) + 26; }
  if (!on("mo-seules")) { d.t(x, yL, "A", { z: 11, c: G.blanc, w: 700 }); d.l(x - 1, yL + 6, x + 9, yL + 6, { c: bleu, w: 1.6 }); d.t(x + 26, yL, "B     C     D", { z: 11, c: G.faible }); x += 118; }
  x += touche(x, yL, "I");
  d.t(x, yL, "IDEA", { z: 10, c: G.clair }); d.l(x, yL + 6, x + lg("IDEA", 10), yL + 6, { c: G.clair, d: "1.5 2" });
  x += lg("IDEA", 10) + 20;
  if (on("vi-varier")) { x += touche(x, yL, "V"); d.t(x, yL, "VARY", { z: 10, c: G.blanc }); x += lg("VARY", 10) + 20; }
  d.t(x, yL, "1", { z: 10, c: G.mot }); d.t(x + 18, yL, "2", { z: 10, c: G.blanc, w: 700 }); d.l(x + 17, yL + 6, x + 26, yL + 6, { c: bleu, w: 1.6 }); d.t(x + 36, yL, "4     8", { z: 10, c: G.mot });
  x += 92;
  d.t(x, yL, "PATTERN", { z: 10, c: G.clair }); x += lg("PATTERN", 10) + 20;
  d.t(x, yL, "SELECT", { z: 10, c: G.clair });
  d.p(`M${xEd + wEd - 14},${yL - 9} h10 l-1.2,11 h-7.6 Z M${xEd + wEd - 16},${yL - 9} h14`, { c: G.mot, w: 1.1 });
  // ce qu'on joue en bas, puis les réglages du pas, puis la grille prend ce qui reste
  const yB = H - 14 - hB;
  const yR = yB - 58, yG = yL + 14;
  let hG = yR - 10 - yG, yG0 = yG;
  if (on("au-lignes")) { // les autres bras, en lignes fines au-dessus
    [0, 2, 3, 4].forEach((i, k) => { const yy = yG + 7 + k * 14; d.t(xEd, yy + 3, BRAS[i][0], { z: 7, c: G.mot }); for (let c = 0; c < cols; c++) if (MOTIFS[i][c % 16] === "1") d.l(x0 + c * pc + 1, yy, x0 + c * pc + pc - 2, yy, { c: T[i], w: 2.4, o: 0.75 }); });
    yG0 = yG + 62; hG -= 62;
  }
  let hDeux = 0;
  if (on("au-deux")) { hDeux = Math.min(76, hG * 0.36); hG -= hDeux + 8; }
  const lignes = Math.max(3, Math.floor(hG / 21)), ph = hG / lignes;
  const NOMS = ["C#3", "B2", "A#2", "G#2", "F#2", "E2", "D#2", "C#2", "B1", "A#1", "G#1", "F#1", "E1", "D#1", "C#1", "B0"];
  for (let c = 0; c <= cols; c += 4) d.l(x0 + c * pc, yG0, x0 + c * pc, yG0 + hG, { c: c % 16 ? G.eteint : G.fond });
  for (let r = 0; r < lignes; r++) {
    const my = yG0 + r * ph + ph / 2;
    d.t(xEd, my + 3, NOMS[r] || "", { z: 8, c: NOMS[r] === "B1" || NOMS[r] === "B2" ? G.blanc : G.faible });
    for (let c = 0; c < cols; c++) if (c % 4) d.o(x0 + c * pc, my, 0.7, { f: G.fond, c: "none" });
  }
  if (on("au-fantome")) { // le kick et les accords, en filigrane
    for (let c = 0; c < cols; c += 4) { d.o(x0 + c * pc + pc / 2, yG0 + hG - 9, 4.2, { c: T[4], w: 1.2, o: 0.55 }); d.o(x0 + c * pc + pc / 2, yG0 + hG - 9, 1.5, { f: T[4], c: "none", o: 0.55 }); }
    for (let c = 2; c < cols; c += 4) d.o(x0 + c * pc + pc / 2, yG0 + hG - 24, 2.4, { f: T[4], c: "none", o: 0.4 });
    d.t(x0 + gw, yG0 + 10, "BEHIND : DRUMS", { a: "end", z: 7.5, c: T[4] });
  }
  [[3, 0, 3], [1, 4, 2], [3, 8, 2], [5, 11, 3], [2, 16, 2], [3, 20, 3], [6, 24, 2], [4, 28, 3]].forEach(([r, c, l], k) => {
    const rr = r % lignes, hh = Math.min(ph - 4, 13), pris = k === 2;
    d.r(x0 + c * pc + 1, yG0 + rr * ph + (ph - hh) / 2, l * pc - 2, hh, { c: pris ? G.blanc : bleu, rx: hh / 2, w: pris ? 1.7 : 1.3 });
  });
  d.l(x0 + 5.2 * pc, yG0, x0 + 5.2 * pc, yG0 + hG, { c: G.blanc, w: 1.1 });
  if (on("au-deux")) { // un second bras épinglé dessous
    const yy = yG0 + hG + 10;
    d.l(xEd, yy - 5, xEd + wEd, yy - 5, { c: G.fond });
    ["KICK", "SNARE", "HAT"].forEach((n, k) => { const my = yy + 10 + k * (hDeux - 12) / 3; d.t(xEd, my + 3, n, { z: 8, c: G.clair }); for (let c = 0; c < cols; c++) { const oui = k === 0 ? c % 4 === 0 : k === 1 ? c % 8 === 4 : c % 4 === 2; if (oui) { d.o(x0 + c * pc, my, 3.6, { c: T[4], w: 1.2 }); d.o(x0 + c * pc, my, 1.3, { f: T[4], c: "none" }); } else d.o(x0 + c * pc, my, 0.7, { f: G.fond, c: "none" }); } });
  }
  [["VEL", "100"], ["LENGTH", "2"], ["CHANCE", "100"], ["WHEN", "ALWAYS"], ["ROLL", "X1"], ["NUDGE", "0"], ["GLIDE", "OFF"]].forEach(([n, v], k) => {
    const xx = xEd + 34 + k * 76;
    d.t(xx, yR + 12, n, { a: "middle", z: 9 });
    if (v.length > 3) d.t(xx, yR + 33, v, { a: "middle", z: 10, c: G.blanc, w: 700 }); else d.n(xx, yR + 36, v, { a: "middle", z: 22 });
    d.l(xx - 28, yR + 44, xx + 28, yR + 44, { c: G.eteint, w: 1.3 });
  });
  if (replie) { d.l(xEd, yB + 8, xEd + wEd, yB + 8, { c: G.fond }); d.t(xEd, yB + 4, "KEYS", { z: 8, c: G.clair }); d.p(`M${xEd + 36},${yB + 3} l4,-4 l4,4`, { c: G.clair, w: 1.1 }); }
  else {
    d.r(xEd, yB, wEd, hB, { c: G.fond, rx: 3 });
    const n = 15, kw = wEd / n;
    for (let k = 1; k < n; k++) d.l(xEd + k * kw, yB + hB * 0.55, xEd + k * kw, yB + hB, { c: G.fond });
    for (let k = 0; k < n; k++) if (![2, 6, 9, 13].includes(k % 14)) d.r(xEd + (k + 0.68) * kw, yB, kw * 0.64, hB * 0.55, { c: G.fond, f: "#000", rx: 2 });
  }
  zones.editeur = [xEd - 10, yEd - 8, wEd + 20, yB + hB - yEd + 16];
  zones.ecrire = [xEd - 10, yEd - 8, Math.min(wEd + 20, 624), yR + 54 - yEd];   // la même largeur partout : deux dessins côte à côte se comparent
  zones.grille = [xEd - 10, yL - 20, wEd + 20, yR - yL + 14];
  zones.bas = [xEd - 10, yR - 70, wEd + 20, H - yR + 66];
  // l'accord qu'on retouche s'ouvre sur place : dessiné en dernier, par-dessus
  if (droite === "surplace") {
    const px = Math.min(xAcc, xEd + wEd - 300), py = yS + 14;
    d.r(px - 8, py, 300, ac ? 88 : 64, { f: "#0d0d10", c: G.fond, rx: 6 });
    if (ac) pourQui(px + 4, py + 74);
    ["I", "II", "III", "IV", "V", "VI", "VII"].forEach((s, k) => { const xx = px + 12 + k * 38; d.t(xx, py + 22, s, { a: "middle", z: 10.5, c: k === 0 ? G.blanc : G.clair, e: 0.3 }); if (k === 0) d.l(xx - 8, py + 28, xx + 8, py + 28, { c: bleu, w: 1.5 }); });
    ["TRIAD", "7TH", "9TH", "SUS", "POWER"].forEach((s, k) => { const xx = px + 4 + k * 56; d.t(xx, py + 48, s, { z: 9, c: k === 1 ? G.blanc : G.mot, w: k === 1 ? 700 : 500 }); if (k === 1) d.l(xx, py + 54, xx + lg(s, 9), py + 54, { c: bleu, w: 1.5 }); });
  }
  const sousLaRegle = droite === "surplace" ? (ac ? 110 : 86) : 18; // la carte s'il y en a une, la règle, l'accord ouvert
  zones.accords = carte ? [6, 50, 906, yS + sousLaRegle - 50] : [xEd - 10, 50, wEd + 20, yS + sousLaRegle - 50];
  zones.tout = [0, 0, W, H];
  return { H, zones };
};
