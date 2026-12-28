// Le morceau, sur le Mac (parti de celui de l'iPhone) : huit bras, chacun d'un type, quatre variations (A à D) par bras, une suite d'accords pour tous, des scènes. Ici, ce
// qu'il est, ce qu'on en fait, ce qu'on défait, et ce que le moteur en reçoit. Rien de l'écran.
import { SONS } from './sons.js';

export const mod = (a, b) => ((a % b) + b) % b, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), copie = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nomDeNote = (n) => NOTES[mod(n, 12)] + (Math.floor(n / 12) - 2);
export const GAMMES = { MINOR: [0, 2, 3, 5, 7, 8, 10], MAJOR: [0, 2, 4, 5, 7, 9, 11], DORIAN: [0, 2, 3, 5, 7, 9, 10], PHRYGIAN: [0, 1, 3, 5, 7, 8, 10], LYDIAN: [0, 2, 4, 6, 7, 9, 11], 'MIXOLYD.': [0, 2, 4, 5, 7, 9, 10], 'HARM. MIN.': [0, 2, 3, 5, 7, 8, 11] };
export const TYPES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS', 'LOOP'], FUTS = ['KICK', 'SNARE', 'HAT', 'OPEN', 'CLAP', 'TOM', 'PERC', 'RIDE'], LETTRES = ['A', 'B', 'C', 'D'];
export const KITS = ['TEK', '808', '909', 'BETON', 'FORGE', 'ACID', 'DUST', 'GLASS'];
/** Les sons de chaque type : leur nom à l'écran, et celui du préréglage de la DS. */
export const FAMILLES = {
  CHORDS: [['SOFT STAB', 'Stab doux'], ['WIDE STAB', 'Stab large'], ['WARM PAD', 'Pad chaud'], ['STRINGS', 'Cordes'], ['MIST', 'Brume'], ['SUPER SAW', 'Super scie'], ['CHOIR', 'Chœur'], ['PULSE PAD', 'Pad pulsé'], ['E. PIANO', 'Piano élec.'], ['ORGAN', 'Orgue'], ['FIFTHS', 'Stab quinte'], ['DAWN', 'Aube']],
  BASS: [['ACID', 'Basse acide'], ['ROUND', 'Basse ronde'], ['SUB', 'Sub'], ['REESE', 'Reese'], ['FM BASS', 'Basse FM'], ['BOOM', 'Basse boom'], ['WOBBLE', 'Wobble'], ['UPRIGHT', 'Contrebasse'], ['SYNC BASS', 'Basse sync'], ['LONG BASS', 'Basse tenue']],
  ARP: [['PLUCK', 'Pluck'], ['KALIMBA', 'Kalimba'], ['MARIMBA', 'Marimba'], ['VIBES', 'Vibraphone'], ['HARPSI', 'Clavecin'], ['HARP', 'Harpe'], ['GLASS', 'Verre'], ['FM BELL', 'Cloche FM'], ['8 BIT', '8 bits']],
  MELODY: [['FLUTE', 'Flûte'], ['SQUARE', 'Lead carré'], ['SINGER', 'Lead chant'], ['SYNC LEAD', 'Sync lead'], ['FM LEAD', 'Lead FM'], ['BRASS', 'Cuivres'], ['THEREMIN', 'Thérémine'], ['VIOLIN', 'Violon'], ['CLARINET', 'Clarinette'], ['VOICE', 'Voix']],
};
/** Toute la banque, par famille ; un type de piste ouvre d'abord la sienne, mais tout son va partout. */
export const BANQUE = [
  ['CHORDS', [['SOFT STAB', 'Stab doux'], ['WIDE STAB', 'Stab large'], ['FIFTHS', 'Stab quinte'], ['WARM PAD', 'Pad chaud'], ['STRINGS', 'Cordes'], ['MIST', 'Brume'], ['SUPER SAW', 'Super scie'], ['FM PAD', 'Pad FM'], ['CHOIR', 'Chœur'], ['PWM PAD', 'Pad PWM'], ['DAWN', 'Aube'], ['OCTAVE PAD', 'Pad octave'], ['WIDE PAD', 'Pad large'], ['PULSE PAD', 'Pad pulsé']]],
  ['BASS', [['ACID', 'Basse acide'], ['ROUND', 'Basse ronde'], ['SUB', 'Sub'], ['REESE', 'Reese'], ['FM BASS', 'Basse FM'], ['BOOM', 'Basse boom'], ['WOBBLE', 'Wobble'], ['UPRIGHT', 'Contrebasse'], ['SYNC BASS', 'Basse sync'], ['LONG BASS', 'Basse tenue'], ['SLIDE SUB', 'Sub glissé']]],
  ['KEYS', [['PLUCK', 'Pluck'], ['FM PIANO', 'Piano FM'], ['E. PIANO', 'Piano élec.'], ['HARPSI', 'Clavecin'], ['CLAVI', 'Clavinet'], ['ORGAN', 'Orgue'], ['ACCORDION', 'Accordéon'], ['HARP', 'Harpe']]],
  ['LEADS', [['FLUTE', 'Flûte'], ['SQUARE', 'Lead carré'], ['SINGER', 'Lead chant'], ['SYNC LEAD', 'Sync lead'], ['FM LEAD', 'Lead FM'], ['BRASS', 'Cuivres'], ['THEREMIN', 'Thérémine'], ['VIOLIN', 'Violon'], ['CLARINET', 'Clarinette'], ['VOICE', 'Voix'], ['8 BIT', '8 bits']]],
  ['BELLS', [['KALIMBA', 'Kalimba'], ['MARIMBA', 'Marimba'], ['VIBES', 'Vibraphone'], ['GLASS', 'Verre'], ['BELL', 'Cloche'], ['FM BELL', 'Cloche FM'], ['METAL', 'Métal'], ['GONG', 'Gong'], ['BOWL', 'Bol']]],
  ['ODD', [['BOOM TOM', 'Tom'], ['CONGA', 'Conga'], ['CLAVE', 'Clave'], ['COWBELL', 'Cloche vache'], ['LASER', 'Laser'], ['WIND', 'Souffle'], ['WAVES', 'Vagues'], ['ROBOT', 'Robot'], ['BIRD', 'Oiseau']]],
];
export const TOUS = BANQUE.flatMap(([f, L]) => L.map(([nom, de]) => ({ nom, de, f }))), DE = Object.fromEntries(TOUS.map((x) => [x.nom, x.de]));
/** Les vingt et une sortes d'accord, quand on sort de la gamme : leur nom, leurs demi-tons. */
export const SORTES = [['MAJ', [0, 4, 7]], ['MIN', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['MAJ7', [0, 4, 7, 11]], ['MIN7', [0, 3, 7, 10]], ['M7B5', [0, 3, 6, 10]], ['DIM', [0, 3, 6]], ['DIM7', [0, 3, 6, 9]], ['AUG', [0, 4, 8]], ['SUS2', [0, 2, 7]], ['SUS4', [0, 5, 7]], ['7SUS4', [0, 5, 7, 10]], ['6', [0, 4, 7, 9]], ['MIN6', [0, 3, 7, 9]], ['ADD9', [0, 4, 7, 14]], ['MADD9', [0, 3, 7, 14]], ['9', [0, 4, 10, 14]], ['MAJ9', [0, 4, 11, 14]], ['MIN9', [0, 3, 10, 14]], ['MMAJ7', [0, 3, 7, 11]], ['5', [0, 7, 12]]];
/** Les accords d'une suite : le degré de la gamme (0 à 6), sa couleur, son renversement, sa durée en doubles croches. */
export const COULEURS = ['TRIAD', '7TH', '9TH', 'SUS', 'POWER'], ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const P = (q) => Object.fromEntries(q.map(([j, v = 100, l = 1, plus = {}]) => [j, { v, l, c: 100, r: 1, ...plus }])), coups = (s) => Object.fromEntries([...s].flatMap((c, j) => (c === '.' ? [] : [[j, { v: Math.round((+c / 9) * 127), c: 100, r: 1 }]])));
export const clipNeuf = () => ({ n: 16, pas: {}, futs: {} });
const clip = (o) => ({ ...clipNeuf(), ...o });
const nomEn = (type, i = 0) => ({ nom: FAMILLES[type][i][0], p: [...SONS[FAMILLES[type][i][1]]], ...enPlus() });
/** Ce qu'un son a de plus que celui de la DS : un oscillateur à tables, un second filtre, trois LFO calés, et qui fait bouger quoi. */
export function enPlus() { return { o3: { niv: 0, t: 0, pos: 30, warp: 0, am: 30, semi: 0, fin: 0 }, f2: { on: 0, v: [2, 200, 20, 0] }, lfos: [null, { f: 0, r: 5, ph: 0 }, { f: 1, r: 3, ph: 0 }, { f: 5, r: 7, ph: 0 }], liens: [] }; }
/** Un son de la banque, par son nom. */
export const deLaBanque = (nom) => ({ nom, p: [...SONS[DE[nom]]], ...enPlus() });
export const PLACES = [[66, 81, 66, 104, 4], [64, 34, 46, 92, 4], [84, 52, 34, 66, 4], [74, 88, 62, 62, 0], [70, 44, 26, 84, 1], [92, 58, 50, 84, 0], [72, 40, 60, 60, 2], [66, 84, 44, 40, 3]], MODELES = [[4, 4, 4, 0, 1, 0, 2, 3], [1, 0, 0, 0, 1, 1, 2, 3], [0, 0, 0, 0, 1, 0, 2, 3], [3, 3, 1, 1, 1, 3, 2, 3], [4, 3, 4, 1, 1, 4, 2, 3], [5, 4, 1, 1, 1, 5, 2, 3], [2, 2, 2, 2, 1, 2, 2, 2], [5, 2, 3, 3, 2, 5, 2, 3]];
/** Un fût neuf, dans un kit : accord, déclin, timbre, niveau, modèle ; puis ce qu'on lui fait. */
export const futNeuf = (f, k) => { const [a, d, t, v] = PLACES[f]; return { kit: k, a, d, t, v, mo: MODELES[k][f], drive: 0, bruit: 0, snap: 0, large: 0, espace: 0, pan: 0 }; };
export const futs = (s) => (s.futs ??= Array.from({ length: 8 }, (_, f) => futNeuf(f, s.kit)));
export const sonNeuf = (type) => (type === 'DRUMS' ? { nom: 'TEK', kit: 0 } : type === 'LOOP' ? { nom: 'EMPTY', forme: null } : nomEn(type));
const FORCE = { CHORDS: 0.95, BASS: 0.55, ARP: 1.15, MELODY: 1.25, DRUMS: 1.05, LOOP: 0.9 };
export function pisteNeuve(type, nom, o = {}) { return { nom, type, sons: { [type]: sonNeuf(type) }, vol: 80, pan: 0, large: 100, echo: 0, reverbe: 0, bas: 0, duck: 0, coupe: false, humain: 0, vitesse: 2, swing: null, energie: 0, relance: 0, fx: [], clips: [clipNeuf(), clipNeuf(), clipNeuf(), clipNeuf()], oct: 0, ordre: 0, etendue: 2, vite: 0, strum: 0, ...o }; }

function depart() {
  const p = (type, nom, son, clips, o = {}) => { const q = pisteNeuve(type, nom, o); q.sons[type] = type === 'DRUMS' ? { nom: KITS[son], kit: son } : nomEn(type, FAMILLES[type].findIndex((f) => f[0] === son)); clips.forEach((c, i) => { q.clips[i] = clip(c); }); return q; };
  return {
    nom: 'OCTOPUS', tempo: 124, swing: 52, retours: { echo: [363, 45, 10], reverbe: [4, 70, 2.6], ve: 80, vr: 80 }, maitre: { eq: [0, 0, 0, 0], colle: 20, large: 100, gain: 2, plafond: -1, vol: 100 }, depart: 1, tonique: 6, gamme: 'MINOR', accords: [{ d: 0, q: '7TH', inv: 0, l: 16 }, { d: 5, q: 'TRIAD', inv: 0, l: 16 }, { d: 2, q: '9TH', inv: 0, l: 16 }, { d: 4, q: '7TH', inv: 0, l: 16 }],
    pistes: [
      p('DRUMS', 'KIT', 0, [{ futs: { 0: coups('9...9...9...9...'), 1: coups('....8.......8...'), 2: coups('..7...7...7...7.'), 7: coups('4.3.4.3.4.3.4.3.') } }, { futs: { 0: coups('9...9...9...9.7.'), 1: coups('....8.......8..5'), 2: coups('5.7.5.7.5.7.5.77'), 3: coups('..........6.....') } }, { futs: { 2: coups('..6...6...6...6.'), 7: coups('5...5...5...5...') } }], { vol: 84, reverbe: 4 }),
      p('BASS', 'BASS', 'ACID', [{ pas: P([[0, 118, 2], [3, 80, 1], [4, 92, 1, { deg: 2 }], [6, 104, 2], [8, 118, 2], [11, 88, 1, { deg: 1 }], [12, 96, 1, { deg: 3 }], [14, 110, 2]]) }, { pas: P([[0, 118, 1], [2, 84, 1], [3, 96, 1, { deg: 3 }], [6, 104, 1], [8, 118, 1], [10, 84, 1], [11, 96, 1, { deg: 3 }], [13, 92, 1, { deg: 2 }], [14, 110, 1]]) }, { pas: P([[0, 110, 14]]) }], { vol: 78, duck: 30, fx: [{ nom: 'herisson', v: [1, 12, 10, 35] }] }),
      p('CHORDS', 'STAB', 'SOFT STAB', [{ pas: P([[0, 112, 3], [3, 80, 2], [6, 98, 3], [10, 104, 4]]) }, { pas: P([[2, 100, 1], [5, 84, 1], [8, 104, 2], [11, 90, 1], [14, 98, 2]]) }], { vol: 76, pan: -0.15, echo: 22, reverbe: 30, fx: [{ nom: 'poissons', v: [2, 0.6, 40, 30] }] }),
      p('CHORDS', 'PAD', 'WARM PAD', [{ pas: P([[0, 90, 16]]) }, { n: 32, pas: P([[0, 96, 32]]) }], { vol: 62, large: 140, reverbe: 40, duck: 45, fx: [{ nom: 'poissons', v: [2, 0.5, 60, 50] }] }),
      p('ARP', 'ARP', 'KALIMBA', [{ pas: P([0, 2, 4, 6, 8, 10, 12, 14].map((j) => [j, j % 4 ? 78 : 104, 1.5])) }, { pas: P([0, 3, 6, 8, 11, 14].map((j) => [j, j % 8 ? 82 : 108, 2])) }], { vol: 70, etendue: 2, ordre: 2, pan: 0.25, echo: 40, reverbe: 18, fx: [] }),
      p('MELODY', 'LEAD', 'FLUTE', [{ n: 32, pas: P([[0, 108, 3, { n: 4 }], [3, 88, 1, { n: 5 }], [4, 104, 4, { n: 7 }], [9, 96, 2, { n: 6 }], [12, 100, 4, { n: 4 }], [16, 108, 3, { n: 2 }], [19, 88, 1, { n: 3 }], [20, 104, 4, { n: 4 }], [26, 92, 2, { n: 1 }], [28, 100, 4, { n: 0 }]]) }, { pas: P([[0, 108, 2, { n: 7 }], [3, 92, 2, { n: 6 }], [6, 100, 2, { n: 4 }], [10, 96, 3, { n: 5 }]]) }], { vol: 72, echo: 34, reverbe: 28, fx: [{ nom: 'toupie', v: [0, 1.2, 0, 30] }] }),
      p('DRUMS', 'PERC', 6, [{ futs: { 6: coups('...6..5....6..4.'), 5: coups('..............67') } }, { futs: { 6: coups('6..6..6.6..6..6.'), 4: coups('............7...') } }], { vol: 96, pan: 0.2, reverbe: 16 }),
      null,
    ],
    scenes: [['INTRO', 8, 25, [2, -1, -1, 0, 0, -1, -1, 0]], ['VERSE', 16, 50, [0, 2, 0, 0, -1, -1, 0, 0]], ['BREAK', 8, 30, [-1, -1, -1, 1, 0, 0, -1, 0]], ['DROP', 16, 100, [1, 0, 1, -1, 0, -1, 1, 0]], ['PEAK', 16, 100, [1, 1, 1, 0, 1, 1, 1, 0]], ['OUTRO', 8, 20, [2, 2, -1, 0, -1, -1, -1, 0]]].map(([nom, mesures, energie, clips]) => ({ nom, mesures, energie, clips })),
    joue: [0, 0, 0, 0, 0, 0, 0, 0],        // la variation que chaque bras joue ; −1 : il se tait
  };
}
let traduire = () => undefined; export const poserTraduction = (f) => { traduire = f; };
export let M = depart();
export const remettre = (x) => { M = completer(x); };
/** Un morceau gardé d'une version d'avant : ce qui lui manque prend sa valeur de départ. */
export function completer(x) { const D = depart(); for (const k of ['retours', 'maitre', 'depart', 'swing']) x[k] ??= copie(D[k]); for (const q of x.pistes) if (q) { for (const [k, v] of Object.entries(pisteNeuve(q.type, q.nom))) if (q[k] === undefined) q[k] = v; q.fx = q.fx.filter(Boolean); for (const s of Object.values(q.sons)) if (s.p) for (const [k, v] of Object.entries(enPlus())) s[k] ??= v; else void 0; } return x; }
/** Quatre départs, chacun avec ses sons, et un morceau vide. */
export const DEPARTS = [['TEKNO', 170, 0, 'crushed kick'], ['TECHNO', 132, 4, 'metal kit'], ['HOUSE', 124, 2, 'crisp kit'], ['AMBIENT', 90, 7, 'soft kit'], ['EMPTY', 120, 0, '']];
export function partir(k) {
  const [nom, tempo, kit] = DEPARTS[k]; if (nom === 'EMPTY') { vide(); M.tempo = 120; return; } const D = depart(), sonDe = (i, n) => { D.pistes[i].sons[D.pistes[i].type] = deLaBanque(n); }; Object.assign(D, { nom: `NEW ${nom}`, tempo, tonique: [9, 4, 2, 0][k], gamme: ['MINOR', 'PHRYGIAN', 'DORIAN', 'LYDIAN'][k] }); D.pistes[0].sons.DRUMS = { nom: KITS[kit], kit };
  if (nom === 'TEKNO') { sonDe(1, 'ACID'); sonDe(2, 'FIFTHS'); sonDe(4, 'PLUCK'); sonDe(5, 'SYNC LEAD'); D.accords = [{ d: 0, q: 'POWER', inv: 0, l: 32 }, { d: 5, q: 'POWER', inv: 0, l: 32 }]; } else if (nom === 'TECHNO') { sonDe(1, 'REESE'); sonDe(2, 'WIDE STAB'); sonDe(3, 'MIST'); sonDe(4, 'METAL'); D.accords = [{ d: 0, q: 'TRIAD', inv: 0, l: 48 }, { d: 1, q: 'TRIAD', inv: 0, l: 16 }]; } else if (nom === 'HOUSE') { sonDe(1, 'ROUND'); sonDe(2, 'E. PIANO'); sonDe(3, 'STRINGS'); sonDe(4, 'VIBES'); sonDe(5, 'BRASS'); } else { sonDe(1, 'SUB'); sonDe(2, 'VIBES'); sonDe(3, 'DAWN'); sonDe(4, 'HARP'); sonDe(5, 'VOICE'); D.pistes[0].vol = 50; D.pistes[3].vol = 86; for (const q of D.pistes) if (q) q.reverbe = Math.min(90, q.reverbe + 30); }
  M = D;
}
/** Un morceau neuf : un kit, quatre temps, et sept bras libres. */
export function vide() { const q = pisteNeuve('DRUMS', 'KIT'); q.vol = 84; q.clips[0].futs = { 0: coups('9...9...9...9...') }; M = { ...depart(), nom: 'UNTITLED', pistes: [q, ...Array(7).fill(null)], joue: [0, ...Array(7).fill(-1)] }; for (const s of M.scenes) s.clips = [0, ...Array(7).fill(-1)]; }
export const nb = () => M.pistes.filter(Boolean).length;
export const son = (q) => (q.sons[q.type] ??= sonNeuf(q.type));

// --- Défaire ---------------------------------------------------------------------------------------------------------
const passe = [], avenir = []; let geste = null;
/** Avant de changer quelque chose. Le même geste continu (`cle`) ne se garde qu'une fois. */
export function garder(cle = null) { if (cle && cle === geste) return; geste = cle; passe.push(JSON.stringify(M)); if (passe.length > 120) passe.shift(); avenir.length = 0; }
export const finGeste = () => { geste = null; };
export const peutDefaire = () => passe.length > 0, peutRefaire = () => avenir.length > 0;
export function defaire() { if (!passe.length) return false; avenir.push(JSON.stringify(M)); M = JSON.parse(passe.pop()); return true; }
export function refaire() { if (!avenir.length) return false; passe.push(JSON.stringify(M)); M = JSON.parse(avenir.pop()); return true; }

// --- L'harmonie ------------------------------------------------------------------------------------------------------
/** Le degré `d` de la gamme, en demi-tons depuis la tonique, octaves comprises. */
export const degre = (d) => { const G = GAMMES[M.gamme]; return G[mod(d, 7)] + 12 * Math.floor(d / 7); };
/** Les notes d'un accord, en demi-tons depuis la tonique, sa fondamentale d'abord. */
export function composer(a) { if (a.libre) return SORTES[a.libre[1]][1].map((x) => mod(a.libre[0] - M.tonique, 12) + x); const D = { TRIAD: [0, 2, 4], '7TH': [0, 2, 4, 6], '9TH': [0, 2, 4, 8], SUS: [0, 3, 4], POWER: [0, 4, 7] }[a.q]; return D.map((x) => degre(a.d + x)); }
export function nomAccord(a) {
  if (a.libre) { const n = SORTES[a.libre[1]][0]; return NOTES[mod(a.libre[0], 12)] + ({ MAJ: '', MIN: 'm', MIN7: 'm7', MIN6: 'm6', MADD9: 'mADD9', MIN9: 'm9', M7B5: 'm7B5', MMAJ7: 'mMAJ7' }[n] ?? n); }
  const N = composer(a), i = N.map((x) => mod(x - N[0], 12)), fond = NOTES[mod(M.tonique + N[0], 12)], tierce = a.q === 'SUS' || a.q === 'POWER' ? 0 : i[1], dim = tierce === 3 && i[2] === 6;
  return fond + (a.q === 'SUS' ? 'SUS' : a.q === 'POWER' ? '5' : dim ? 'DIM' : tierce === 3 ? 'm' : '') + (a.q === '7TH' ? (i[3] === 11 ? 'MAJ7' : '7') : a.q === '9TH' ? '9' : '');
}
export const longueur = () => M.accords.reduce((s, a) => s + a.l, 0);
/** L'accord qui sonne au pas `p` : son rang, et ce qui en reste. */
export function accordAu(p) { let q = mod(p, longueur()); for (let i = 0; i < M.accords.length; i++) { if (q < M.accords[i].l) return { rang: i, fait: q, reste: M.accords[i].l - q }; q -= M.accords[i].l; } return { rang: 0, fait: 0, reste: M.accords[0].l }; }
/** Un accord plaqué : chaque note au plus près du milieu du clavier, pour que l'un mène à l'autre. */
export const plaque = (a, oct = 0) => { const bas = 57 + 12 * oct; return composer(a).map((x, k) => bas + 12 * (a.oct ?? 0) + mod(M.tonique + x - bas, 12) + (k < a.inv ? 12 : 0)).sort((x, y) => x - y).map((x, k, L) => (a.ecart && k % 2 && k < L.length ? x + 12 * a.ecart : x)).sort((x, y) => x - y); };
export const basse = (a, deg = 0, oct = 0) => { const N = composer(a), f = 31 + mod(M.tonique + N[0] - 31, 12); return f + [0, N[1] - N[0], (N[2] ?? N[1]) - N[0], 12][deg] + 12 * oct; };
/** Une note de la mélodie : le degré `n` de la gamme, le 0 près du do du milieu. */
export const melodie = (n, oct = 0) => 60 + M.tonique + degre(n) + 12 * oct - (M.tonique > 6 ? 12 : 0);
/** Ce qui suit souvent un accord, et tient les notes de la mélodie : trois degrés, le plus probable d'abord. */
const ENSUITE = [[3, 5, 4], [4, 6, 3], [5, 3, 6], [4, 0, 6], [0, 5, 3], [3, 2, 4], [0, 2, 5]];
export const ensuite = (a) => ENSUITE[a.d ?? 0] ?? ENSUITE[0];

// --- Ce que joue un bras ---------------------------------------------------------------------------------------------
/** Combien de doubles croches dure un pas : 1/8, 1/8 T, 1/16, 1/32. */
export const VITESSES = ['1/8', '1/8 T', '1/16', '1/32'], DUREES = [2, 4 / 3, 1, 0.5];
export const pasDe = (q) => DUREES[q?.vitesse ?? 2];
const hacher = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Où tombe un pas, en doubles croches : sa vitesse, le swing (celui de la piste, sinon celui du morceau), et la main qui tremble. */
const placer = (q, j, k = 0) => Math.max(0, (j + (j % 2 ? ((q.swing ?? M.swing) - 50) / 25 : 0)) * pasDe(q) + (q.humain ? (hacher(j + 1, k) - 0.5) * (q.humain / 100) * 0.7 : 0)), forcer = (q, f, j, k = 0) => (q.humain ? borne(f * (1 + (hacher(j + 9, k + 3) - 0.5) * (q.humain / 100) * 0.8), 0.05, 1) : f);
/** L'énergie d'un rythme : à gauche, les coups faibles s'en vont ; à droite, des coups fantômes et des roulements arrivent. */
export function animer(q, C) {
  const E = q.energie ?? 0; if (!E) return C.futs; const F = copie(C.futs), n = C.n;
  if (E < 0) { const s = -E / 50; for (const [f, L] of Object.entries(F)) for (const [j, x] of Object.entries(L)) { const appui = (+j % 16 === 0 ? 0.5 : +j % 4 === 0 ? 0.3 : 0) + (+f === 0 ? 0.25 : 0); if (x.v / 127 * 0.6 + appui < s * 1.02) delete L[j]; } }
  else { const s = E / 50; for (const [f, v] of [[2, 46], [1, 34], [6, 40]]) { const L = (F[f] ??= {}); if (!Object.keys(L).length && f === 6) continue; for (let j = 0; j < n; j++) if (!L[j] && j % 4 !== 0 && hacher(j + 1, f * 7) < s * (f === 2 ? 0.7 : 0.28)) L[j] = { v: v + Math.round(hacher(j, f) * 24), c: 100, r: 1, plus: 1 }; } for (const [j, x] of Object.entries(F[2] ?? {})) if (hacher(+j, 31) < s * 0.25) x.r = 2; }
  return F;
}
/** Le temps, en pas de seize, après lequel tout revient au même. */
const commun = (a, L) => { for (let k = 1; k <= 48; k++) { const x = a * k / L; if (Math.abs(x - Math.round(x)) < 1e-6) return a * k; } return a * Math.max(1, Math.round(L / a)); };
/** Les notes d'un arpège, dans l'ordre, sur `etendue` octaves. */
function arpege(q, a) { const N = plaque(a, q.oct), T = Array.from({ length: q.etendue }, (_, o) => N.map((n) => n + 12 * o)).flat(); return q.ordre === 0 ? T : q.ordre === 1 ? T.reverse() : [...T, ...T.slice(1, -1).reverse()]; }
/** Une variation, écrite en notes : son cycle, et ce qui y tombe. */
export function compiler(q, k) {
  const C = q.clips[k], ev = [], son_ = son(q); if (!C) return { c: 16, ev };
  const D = pasDe(q); if (q.type === 'DRUMS') { const c = C.n * D; for (const [f, L] of Object.entries(animer(q, C))) for (const [j, x] of Object.entries(L)) if (+j < C.n) ev.push({ p: mod(placer(q, +j, +f) + ((x.dec ?? 0) / 50) * D, c), fut: +f, f: forcer(q, x.v / 127, +j, +f), c: x.c, r: x.r, w: D }); return { c, ev: ev.sort((a, b) => a.p - b.p) }; }
  const tour = C.n * D, c = q.type === 'LOOP' || q.type === 'MELODY' ? tour : Math.min(512, commun(tour, longueur())); let pris = 0;
  for (let b = 0; b < c - 1e-6; b += tour) for (const [j, x] of Object.entries(C.pas).sort((a, d) => a[0] - d[0])) {
    if (+j >= C.n) continue; const p = mod(b + placer(q, +j) + ((x.dec ?? 0) / 50) * D, c), e = { p, f: forcer(q, x.v / 127, +j), l: Math.max(0.2, (x.l - 0.08) * D), c: x.c, r: x.r, w: x.l * D, v: x.verr, vx: traduire(q, x) }, A = M.accords[accordAu(b + +j * D + 1e-6).rang];
    if (q.type === 'LOOP') ev.push({ ...e, s: x.s ?? +j % 16, ton: x.ton ?? 0, sens: x.sens ?? 0 });
    else if (q.type === 'MELODY') ev.push({ ...e, n: [melodie(x.n ?? 0, q.oct)] });
    else if (q.type === 'BASS') ev.push({ ...e, n: [basse(A, x.deg ?? 0, q.oct)] });
    else if (q.type === 'ARP') { const T = arpege(q, A), m = 2 ** q.vite / D, k_ = Math.max(1, Math.round(x.l * D * m)); for (let i = 0; i < k_; i++) ev.push({ ...e, p: mod(p + i / m, c), l: Math.max(0.2, Math.min(x.l * D, 1 / m) * 1.4), n: [q.ordre === 3 ? T[Math.floor(mod(Math.sin((pris + 1) * 12.9898) * 43758.5453, 1) * T.length)] : T[mod(pris, T.length)]], ...(i ? { v: undefined, vx: undefined } : {}) }), pris++; }
    else { const N = plaque(A, q.oct); if (q.strum) N.forEach((n, i) => ev.push({ ...e, p: mod(p + (i * q.strum) / 200, c), n: [n] })); else ev.push({ ...e, n: N }); }
  }
  void son_; return { c, ev: ev.sort((a, b) => a.p - b.p) };
}
export const FORCES = FORCE;
/** Tout ce que le moteur doit savoir d'un bras. */
export function pourLeSon(i, seul = -1, essai = null) {
  const q = M.pistes[i]; if (!q) return { piste: i, type: null, clip: -1, effets: [null, null] }; const s = son(q);
  return { piste: i, type: q.type, volume: FORCE[q.type] * (q.vol / 80) ** 2, entend: seul >= 0 ? +(seul === i) : +!q.coupe, pan: q.pan, large: q.large, echo: q.echo, reverbe: q.reverbe, bas: q.bas, duck: q.duck, relance: q.relance, clips: q.clips.map((_, k) => compiler(essai && essai.i === i && essai.k === k ? { ...q, clips: q.clips.map((c, z) => (z === k ? essai.clip : c)) } : q, k)), clip: M.joue[i], effets: Array.from({ length: 8 }, (_, z) => q.fx[z] ?? null).map((f) => (f && !f.off && f.v.at(-1) !== null ? { nom: f.nom, v: f.v } : null)), liens: lier(q), ...(q.type === 'DRUMS' ? { futs: futs(s) } : s.p ? { patch: s.p, o3: s.o3.niv ? s.o3 : null, f2: s.f2.on ? s.f2.v : null, lfos: [{ f: [1, 2, 3, 5, 0][s.p[24]], hz: hzLfo(s.p[25]), ph: 0 }, ...s.lfos.slice(1)] } : { lfos: LFOS }) };
}
const LFOS = [{ f: 0, hz: 5, ph: 0 }, { f: 0, r: 5, ph: 0 }, { f: 1, r: 3, ph: 0 }, { f: 5, r: 7, ph: 0 }];
export const hzLfo = (v) => 0.05 * 400 ** (v / 127);
/** Le mixage de tout le morceau : les deux retours, et ce qui sort en dernier. */
export const mixage = () => ({ retours: { ...M.retours, ve: (M.retours.ve / 80) ** 2, vr: (M.retours.vr / 80) ** 2 }, maitre: { ...M.maitre, vol: (M.maitre.vol / 100) ** 2 }, depart: M.depart });
let lier = () => []; export const poserLiens = (f) => { lier = f; };

// --- Ce qu'on fait d'un bras -----------------------------------------------------------------------------------------
/** Changer de type : les pas restent, avec leur force et leur durée. Le son d'un type qu'on retrouve est celui qu'on y avait laissé. */
export function changerType(i, type) {
  const q = M.pistes[i]; if (q.type === type) return; const avant = q.type; q.type = type; son(q);
  for (const C of q.clips) {
    if (type === 'DRUMS' && !Object.keys(C.futs).length) for (const [j, x] of Object.entries(C.pas)) ((C.futs[j % 8 === 0 ? 0 : j % 4 === 2 ? 2 : 6] ??= {})[j] = { v: x.v, c: x.c, r: x.r });
    if (avant === 'DRUMS' && !Object.keys(C.pas).length) for (const f of [6, 5, 1, 0, 4]) if (Object.keys(C.futs[f] ?? {}).length) { for (const [j, x] of Object.entries(C.futs[f])) C.pas[j] = { v: x.v, l: 1, c: x.c, r: x.r }; break; }
    if (type === 'MELODY') for (const [j, x] of Object.entries(C.pas)) x.n ??= [0, 2, 4, 2, 5, 4, 7, 4][(+j >> 1) % 8];
  }
}
const COURTS = { CHORDS: 'KEYS', BASS: 'BASS', ARP: 'ARP', MELODY: 'LEAD', DRUMS: 'KIT', LOOP: 'LOOP' };
export function nomLibre(type) { const pris = M.pistes.filter(Boolean).map((q) => q.nom), n = COURTS[type]; if (!pris.includes(n)) return n; for (let k = 2; k < 9; k++) if (!pris.includes(`${n.slice(0, 3)}${k}`)) return `${n.slice(0, 3)}${k}`; return n; }
/** Un bras de plus, avec de quoi l'entendre tout de suite. */
export function ajouter(type, i = M.pistes.indexOf(null)) {
  if (i < 0) return -1; const q = pisteNeuve(type, nomLibre(type)), C = q.clips[0]; if (type === 'DRUMS') C.futs = { 0: coups('9.......9.......'), 2: coups('..6...6...6...6.') }; else if (type === 'LOOP') C.pas = P(Array.from({ length: 16 }, (_, j) => [j, 110, 1, { s: j }])); else C.pas = P(type === 'ARP' ? [0, 2, 4, 6, 8, 10, 12, 14].map((j) => [j, 96, 1]) : type === 'BASS' ? [[0, 110, 2], [6, 96, 2], [10, 100, 2]] : type === 'MELODY' ? [[0, 108, 2, { n: 4 }], [4, 96, 2, { n: 2 }], [8, 100, 4, { n: 0 }]] : [[0, 100, 4], [8, 92, 4]]);
  M.pistes[i] = q; M.joue[i] = 0; return i;
}

// --- Elle propose ----------------------------------------------------------------------------------------------------
const hasard = (g) => { let x = (g * 2654435761) >>> 0; return () => { x = (Math.imul(x ^ (x >>> 15), 2246822519) + 3266489917) >>> 0; return ((x ^ (x >>> 13)) >>> 0) / 4294967296; }; };
/** Une autre version de cette variation : elle garde les temps forts, déplace et ajoute autour. */
export function varier(q, C, graine) {
  const h = hasard(graine + 3), N = copie(C), n = C.n;
  if (q.type === 'DRUMS') { for (const f of [2, 6, 3, 1, 5]) { const L = (N.futs[f] ??= {}); for (let k = 0; k < (f === 2 ? 3 : 1); k++) { const j = Math.floor(h() * n); if (f === 1 && j % 4 === 0) continue; if (L[j] && j % 4) delete L[j]; else L[j] ??= { v: 50 + Math.floor(h() * 60), c: 100, r: h() < 0.15 ? 2 : 1 }; } if (!Object.keys(L).length) delete N.futs[f]; } return N; }
  const J = Object.keys(N.pas).map(Number); for (const j of J) if (j % 8 && h() < 0.35) { const x = N.pas[j], z = borne(j + (h() < 0.5 ? -1 : 1), 0, n - 1); if (!N.pas[z]) { delete N.pas[j]; N.pas[z] = x; } }
  for (let k = 0; k < Math.max(1, n / 16); k++) { const j = [3, 6, 7, 10, 11, 14, 15, 2][Math.floor(h() * 8)] + 16 * Math.floor(h() * (n / 16)); N.pas[j] ??= { v: 70 + Math.floor(h() * 40), l: 1 + Math.floor(h() * 2), c: 100, r: 1, ...(q.type === 'BASS' ? { deg: Math.floor(h() * 4) } : q.type === 'LOOP' ? { s: Math.floor(h() * 16) } : {}) }; }
  if (q.type === 'MELODY') for (const x of Object.values(N.pas)) { x.n ??= 0; if (h() < 0.4) x.n = borne(x.n + [-2, -1, 1, 2][Math.floor(h() * 4)], -2, 9); } if (q.type === 'LOOP') for (const x of Object.values(N.pas)) if (h() < 0.25) x.s = Math.floor(h() * 16);
  return N;
}
