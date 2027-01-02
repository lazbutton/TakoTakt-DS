// Le morceau de la maquette, et ce qu'on en fait. Le même modèle que l'Atelier, en petit : des bras, des motifs nommés par
// une lettre, des sections qui disent quelle lettre joue chaque bras.
// Une chose de plus que l'Atelier d'aujourd'hui, où une seule suite d'accords vaut pour tout le morceau : ici les suites ont
// une lettre elles aussi, et chaque section dit laquelle elle joue (« suite »). Tous les bras suivent celle de la section.
// Les lettres se rangent toutes seules : écrire dans une section dont le motif, ou la suite, sert ailleurs en fait un neuf.
"use strict";

const GAMME = [0, 2, 4, 5, 7, 9, 11];
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PAS = 32; // un motif : deux mesures de doubles croches
const TON = 11; // si majeur
const LIGNES = 15; // les lignes d'une grille de notes : deux octaves de la gamme
const FUTS = ["KICK", "SNARE", "HAT", "OPEN"];
const TRIADES = ["", "m", "m", "", "", "m", "DIM"], SEPTIEMES = ["MAJ7", "m7", "m7", "MAJ7", "7", "m7", "m7B5"];
const DEGRES = ["I", "II", "III", "IV", "V", "VI", "VII"];
const BASES = { accords: 59, arpege: 71, basse: 35, melodie: 59 }; // le si de départ de chaque sorte

const molettes = (cutoff, reso, drive, noise, vibrato, decay, width, space) => ({ cutoff, reso, drive, noise, vibrato, decay, width, space });
const pas = (liste, l, v) => liste.map((p) => ({ p, l, v }));

function morceauNeuf() {
  return {
    tempo: 124,
    // un accord : son degré (d), s'il a sa septième (q), le pas où il commence (a)
    suites: {
      A: [{ d: 0, q: 1, a: 0 }, { d: 5, q: 1, a: 16 }, { d: 3, q: 0, a: 24 }],
      B: [{ d: 3, q: 1, a: 0 }, { d: 2, q: 1, a: 16 }],
      C: [{ d: 5, q: 1, a: 0 }, { d: 3, q: 1, a: 8 }, { d: 0, q: 0, a: 16 }, { d: 4, q: 0, a: 24 }],
    },
    bras: [
      { nom: "CHORDS", son: "FLUTE", sorte: "accords", vol: -10, muet: false, seul: false, m: molettes(52, 8, 0, 0, 12, 62, 50, 26),
        motifs: { A: pas([0, 6, 12, 16, 22, 28], 4, 82), B: pas([0, 8, 16, 24], 7, 90) } },
      { nom: "BASS", son: "REESE", sorte: "basse", vol: -7, muet: false, seul: false, m: molettes(38, 42, 28, 0, 0, 40, 0, 0),
        motifs: {
          A: [[0, 2, 0], [3, 1, 0], [6, 2, 7], [10, 1, 4], [12, 2, 0], [16, 2, 0], [19, 1, 0], [22, 2, 7], [26, 1, 4], [28, 3, 2]].map(([p, l, n]) => ({ p, l, v: 100, n })),
          B: [[0, 1, 0], [2, 1, 7], [4, 1, 0], [6, 1, 7], [8, 1, 0], [11, 1, 4], [14, 2, 7], [16, 1, 0], [18, 1, 7], [20, 1, 0], [22, 1, 7], [24, 1, 0], [27, 1, 4], [30, 2, 2]].map(([p, l, n]) => ({ p, l, v: 100, n })),
        } },
      { nom: "ARP", son: "CHOEUR", sorte: "arpege", vol: -15, muet: false, seul: false, m: molettes(58, 24, 0, 0, 0, 30, 60, 42),
        motifs: { A: pas([...Array(16).keys()].map((k) => k * 2), 1, 76), B: pas([...Array(32).keys()], 1, 70) } },
      { nom: "MELODY", son: "CAISSE", sorte: "melodie", vol: -11, muet: false, seul: false, m: molettes(64, 12, 0, 0, 18, 46, 30, 38),
        motifs: {
          A: [[0, 3, 9], [4, 2, 8], [8, 4, 11], [14, 2, 9], [16, 3, 7], [20, 2, 8], [24, 6, 4]].map(([p, l, n]) => ({ p, l, v: 92, n })),
          B: [[0, 2, 11], [3, 1, 9], [6, 2, 12], [10, 2, 11], [14, 2, 9], [16, 2, 8], [19, 1, 9], [22, 2, 7], [26, 4, 8]].map(([p, l, n]) => ({ p, l, v: 96, n })),
        } },
      { nom: "DRUMS", son: "ROUND · BRIGHT · 808", sorte: "kit", vol: -5, muet: false, seul: false, m: molettes(50, 0, 10, 0, 0, 50, 0, 6),
        motifs: {
          A: [...[0, 4, 8, 12, 16, 20, 24, 28].map((p) => ({ p, f: 0, v: 100 })), ...[4, 12, 20, 28].map((p) => ({ p, f: 1, v: 96 })), ...[2, 6, 10, 14, 18, 22, 26, 30].map((p) => ({ p, f: 2, v: 78 })), { p: 14, f: 3, v: 70 }],
          B: [...[0, 4, 8, 12, 16, 20, 24, 28, 11, 27].map((p) => ({ p, f: 0, v: p % 4 ? 70 : 100 })), ...[4, 12, 20, 28, 29, 30, 31].map((p) => ({ p, f: 1, v: p > 28 ? 60 + (p - 28) * 12 : 100 })), ...[...Array(32).keys()].map((p) => ({ p, f: 2, v: p % 2 ? 42 : 82 })), { p: 14, f: 3, v: 74 }, { p: 30, f: 3, v: 74 }],
        } },
    ],
    sections: [
      { nom: "INTRO", mesures: 8, suite: "A", joue: ["A", null, "A", null, null] },
      { nom: "VERSE", mesures: 16, suite: "A", joue: ["A", "A", "A", null, "A"] },
      { nom: "BREAK", mesures: 8, suite: "B", joue: ["B", null, null, "A", null] },
      { nom: "DROP", mesures: 16, suite: "C", joue: ["A", "B", "B", "B", "B"] },
    ],
  };
}

// --- Lire ------------------------------------------------------------------------------------------------------------
/** La suite d'accords d'une section, et celui qui y passe à ce pas. */
const suiteDe = (M, s) => M.suites[M.sections[s].suite];
const accordAu = (M, s, p) => { const suite = suiteDe(M, s); let c = suite[0]; for (const a of suite) if (a.a <= p) c = a; return c; };
/** Les autres sections qui jouent la même suite. */
const memeSuite = (M, s) => M.sections.map((_, k) => k).filter((k) => k !== s && M.sections[k].suite === M.sections[s].suite);
const nomAccord = (a) => NOTES[(TON + GAMME[a.d]) % 12] + (a.q ? SEPTIEMES[a.d] : TRIADES[a.d]);
/** D'un rang dans la gamme (0 : la tonique la plus basse de la grille) à une note MIDI. */
const midiDe = (base, s) => base + 12 * Math.floor(s / 7) + GAMME[((s % 7) + 7) % 7];
const nomDe = (base, s) => { const m = midiDe(base, s); return NOTES[m % 12] + (Math.floor(m / 12) - 2); };
/** Le rang d'une note sur la grille : celle d'une basse suit la fondamentale de l'accord qui passe dans cette section. */
const rangDe = (M, bras, e, s) => (bras.sorte === "basse" ? accordAu(M, s, e.p).d + e.n : e.n);
const motifDe = (M, i, s) => { const l = M.sections[s].joue[i]; return l ? M.bras[i].motifs[l] || [] : []; };
const entendu = (M, i) => { const b = M.bras[i]; return !b.muet && (!M.bras.some((x) => x.seul) || b.seul); };

/** Ce qui part à ce pas de cette section : ce que le son joue et ce que l'écran allume. */
function aCePas(M, s, p) {
  const sortie = [], a = accordAu(M, s, p), tons = a.q ? [0, 2, 4, 6] : [0, 2, 4];
  M.bras.forEach((b, i) => {
    if (!entendu(M, i)) return;
    for (const e of motifDe(M, i, s)) {
      if (e.p !== p) continue;
      if (b.sorte === "kit") sortie.push({ i, fut: e.f, v: e.v, ligne: e.f });
      else if (b.sorte === "accords") sortie.push({ i, notes: tons.map((k) => midiDe(BASES.accords, a.d + k)), l: e.l, v: e.v, ligne: 0 });
      else if (b.sorte === "arpege") { const k = Math.floor((p - a.a) / 1) % (tons.length * 2); sortie.push({ i, notes: [midiDe(BASES.arpege, a.d + tons[k % tons.length] + (k >= tons.length ? 7 : 0))], l: e.l, v: e.v, ligne: 0 }); }
      else { const r = rangDe(M, b, e, s); sortie.push({ i, notes: [midiDe(BASES[b.sorte], r)], l: e.l, v: e.v, ligne: r }); }
    }
  });
  return sortie;
}

// --- Écrire ----------------------------------------------------------------------------------------------------------
const LETTRES = "ABCDEFGH", SECTIONS_MAX = 16; // huit variations par bras, seize sections : les bornes de l'app
const SUITES = "ABCDEFGHIJKLMNOP"; // assez pour que chacune des seize sections ait la sienne
/** Le motif où écrire : celui de cette section seule. S'il sert ailleurs, ou s'il manque, un neuf prend sa place. */
function motifAEcrire(M, i, s) {
  const b = M.bras[i], l = M.sections[s].joue[i];
  const ailleurs = l && M.sections.some((x, k) => k !== s && x.joue[i] === l);
  if (l && !ailleurs) return b.motifs[l];
  const neuve = [...LETTRES].find((x) => !b.motifs[x] || !M.sections.some((sec) => sec.joue[i] === x)) || l || "A";
  b.motifs[neuve] = l ? JSON.parse(JSON.stringify(b.motifs[l])) : [];
  M.sections[s].joue[i] = neuve;
  return b.motifs[neuve];
}
/** La suite d'accords où écrire. « avec » : celle que d'autres sections jouent aussi, qui changent donc avec elle ; sinon
 *  celle de cette section seule : si elle sert ailleurs, une neuve prend sa place, et les autres ne bougent pas. */
function suiteAEcrire(M, s, avec) {
  const l = M.sections[s].suite;
  if (avec || !memeSuite(M, s).length) return M.suites[l];
  const neuve = [...SUITES].find((x) => !M.suites[x] || !M.sections.some((sec) => sec.suite === x)) || l;
  if (neuve !== l) M.suites[neuve] = JSON.parse(JSON.stringify(M.suites[l]));
  M.sections[s].suite = neuve;
  return M.suites[neuve];
}
const TEMPS = 4; // un accord dure au moins un temps, et commence sur un temps
const finAccord = (suite, k) => (k + 1 < suite.length ? suite[k + 1].a : PAS);
/** Coupe un accord en deux, au temps le plus proche de son milieu : le second est celui qui vient bien après. Rend son rang, ou −1. */
function couperAccord(M, s, k, avec) {
  const vu = suiteDe(M, s), l = finAccord(vu, k) - vu[k].a;
  if (l < 2 * TEMPS) return -1;
  const suite = suiteAEcrire(M, s, avec), a = suite[k];
  suite.splice(k + 1, 0, { d: [4, 4, 5, 4, 0, 3, 0][a.d], q: a.q, a: a.a + Math.round(l / 2 / TEMPS) * TEMPS });
  return k + 1;
}
/** Un accord de plus : le dernier se coupe en deux ; s'il est trop court, le plus long. */
function accordDePlus(M, s, avec) {
  const suite = suiteDe(M, s), long = (k) => finAccord(suite, k) - suite[k].a;
  let k = suite.length - 1;
  if (long(k) < 2 * TEMPS) k = suite.reduce((m, _, j) => (long(j) > long(m) ? j : m), 0);
  return couperAccord(M, s, k, avec);
}
/** Ôte un accord : celui d'avant dure jusqu'au suivant ; le premier laisse sa place au deuxième. Il en reste toujours un. */
function oterAccord(M, s, k, avec) {
  if (suiteDe(M, s).length < 2) return false;
  const suite = suiteAEcrire(M, s, avec);
  suite.splice(k, 1);
  suite[0].a = 0;
  return true;
}
/** Fait commencer un accord plus tôt ou plus tard, au temps, sans passer ses voisins. Rend vrai s'il a bougé. */
function debutAccord(M, s, k, pas, avec) {
  const suite = suiteDe(M, s), v = Math.max(suite[k - 1].a + TEMPS, Math.min(finAccord(suite, k) - TEMPS, Math.round(pas / TEMPS) * TEMPS));
  if (v === suite[k].a) return false;
  suiteAEcrire(M, s, avec)[k].a = v;
  return true;
}
/** Une section prend les accords d'une autre : elles jouent la même suite, jusqu'à ce qu'on y retouche. */
function prendreSuite(M, de, vers) { M.sections[vers].suite = M.sections[de].suite; }
/** Pose ou ôte une note, un pas ou une frappe. Rend ce qui vient d'être posé, ou null. */
function basculer(M, i, s, p, ligne) {
  const b = M.bras[i], motif = motifAEcrire(M, i, s);
  const pareil = (e) => (b.sorte === "kit" ? e.p === p && e.f === ligne : b.sorte === "basse" || b.sorte === "melodie" ? e.p <= p && p < e.p + e.l && rangDe(M, b, e, s) === ligne : e.p === p);
  const k = motif.findIndex(pareil);
  if (k >= 0) { motif.splice(k, 1); return null; }
  const e = b.sorte === "kit" ? { p, f: ligne, v: 100 } : b.sorte === "basse" ? { p, l: 2, v: 100, n: ligne - accordAu(M, s, p).d } : b.sorte === "melodie" ? { p, l: 2, v: 100, n: ligne } : { p, l: b.sorte === "accords" ? 4 : 1, v: 84 };
  motif.push(e);
  motif.sort((x, y) => x.p - y.p);
  return e;
}
function dupliquerSection(M, s) {
  const x = M.sections[s], dejaLa = new Set(M.sections.map((k) => k.nom));
  let nom = x.nom.replace(/ \d+$/, ""), n = 2;
  while (dejaLa.has(nom + " " + n)) n++;
  M.sections.splice(s + 1, 0, { nom: nom + " " + n, mesures: x.mesures, suite: x.suite, joue: [...x.joue] });
  return s + 1;
}
let graine = 7;
const hasard = () => { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; };
/** Une variation du motif d'un bras dans cette section : assez proche pour qu'on le reconnaisse. */
function varier(M, i, s) {
  const b = M.bras[i], motif = motifAEcrire(M, i, s);
  if (b.sorte === "kit") {
    for (let k = motif.length - 1; k >= 0; k--) if (motif[k].f === 2 && hasard() < 0.25) motif.splice(k, 1);
    for (let p = 24; p < PAS; p++) if (hasard() < 0.45 && !motif.some((e) => e.p === p && e.f === 1)) motif.push({ p, f: 1, v: 50 + Math.round((p - 24) * 6) });
    const p = [6, 10, 14, 22][Math.floor(hasard() * 4)];
    if (!motif.some((e) => e.p === p && e.f === 0)) motif.push({ p, f: 0, v: 72 });
  } else if (b.sorte === "basse" || b.sorte === "melodie") {
    motif.forEach((e) => { const r = hasard(); if (r < 0.22) e.n = Math.max(0, Math.min(b.sorte === "basse" ? 8 : LIGNES - 1, e.n + [2, -1, 1, 7, -2][Math.floor(hasard() * 5)])); else if (r < 0.34) e.p = Math.max(0, Math.min(PAS - e.l, e.p + (hasard() < 0.5 ? 1 : -1))); });
    if (motif.length > 4 && hasard() < 0.6) motif.splice(Math.floor(hasard() * motif.length), 1);
  } else {
    for (let k = motif.length - 1; k >= 0; k--) if (hasard() < 0.2) motif.splice(k, 1);
    for (let p = 0; p < PAS; p += 2) if (hasard() < 0.14 && !motif.some((e) => e.p === p)) motif.push({ p, l: b.sorte === "accords" ? 3 : 1, v: 70 });
  }
  motif.sort((x, y) => x.p - y.p);
}
/** Un morceau proposé à partir d'une section : qui entre, qui se tait. En pointillé tant qu'on ne l'a pas gardé. Le BREAK
 *  prend une autre suite d'accords du morceau, s'il y en a une : rien n'est inventé. */
function arranger(M, s) {
  const suite = M.sections[s].suite, autre = (M.sections.find((x) => x.suite !== suite) || M.sections[s]).suite;
  const j = M.sections[s].joue, de = (...oui) => j.map((l, i) => (oui.includes(M.bras[i].sorte) ? l || "A" : null));
  return [
    { nom: "INTRO", mesures: 8, suite, joue: de("accords", "arpege") },
    { nom: "BUILD", mesures: 8, suite, joue: de("accords", "arpege", "basse", "melodie") },
    { nom: "DROP", mesures: 16, suite, joue: j.map((l) => l || "A") },
    { nom: "BREAK", mesures: 8, suite: autre, joue: de("accords", "melodie") },
    { nom: "DROP 2", mesures: 16, suite, joue: j.map((l) => l || "A") },
    { nom: "OUTRO", mesures: 8, suite, joue: de("accords", "arpege", "kit") },
  ];
}
