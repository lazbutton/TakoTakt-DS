// Ce que les dessins lisent du morceau : le vrai, écrit par `lire` à chaque image. Le temps `t` d'un dessin est en secondes à 140 ;
// `pas(t)`, sa place en doubles croches : le tempo du morceau n'y change donc rien.
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod = (a, b) => ((a % b) + b) % b, T = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const TEMPO = 140, TONALITE = 'F# MINOR', pas = (t, tempo = TEMPO) => (t * tempo) / 15, secondes = (p, tempo = TEMPO) => (p * 15) / tempo;
export const nomDeNote = (n) => T[mod(n, 12)] + (Math.floor(n / 12) - 2), FUTS = ['KICK', 'SNARE', 'HAT', 'OPEN', 'CLAP', 'TOM', 'PERC', 'RIDE'];
const VIDE = '................', RIEN = [{ p: 0, n: 66, l: 0, f: 0 }];
// au chargement, certains dessins regardent déjà le morceau : il leur en faut un
export let SCENES = ['INTRO', 'VERSE', 'BUILD', 'DROP', 'BREAK', 'RISE', 'PEAK', 'OUTRO'].map((nom) => ({ nom, mesures: 8, energie: 0, jouent: Array(8).fill(1) })), PISTES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS'].map((nom) => ({ nom, son: '', kit: nom === 'DRUMS' }));
export let NOTES = { CHORDS: [{ p: 0, n: 66, l: 6, f: 0.9 }, { p: 6, n: 69, l: 4, f: 0.7 }, { p: 10, n: 73, l: 6, f: 0.8 }], BASS: [{ p: 0, n: 42, l: 2, f: 1 }, { p: 6, n: 45, l: 2, f: 0.8 }], ARP: [66, 69, 73, 78, 73, 69, 66, 73].map((n, i) => ({ p: i * 2, n, l: 1, f: 0.8 })), MELODY: [{ p: 0, n: 78, l: 3, f: 0.9 }, { p: 4, n: 76, l: 2, f: 0.7 }, { p: 7, n: 73, l: 3, f: 0.8 }, { p: 12, n: 69, l: 4, f: 1 }] }, RYTHME = ['9...9...9...9...', '....9.......9...', '..7...7...7...7.', '..........7.....', '............8...', '..............67', '...6..5....6....', '5...5...5...5...'], ACCORDS = [{ nom: 'F#m7', fond: 'F#', sorte: 'm7', notes: [66, 69, 73, 76] }];
let bat = false, niveaux = [], seule = -1; const mains = new Map();
export function lire(m) { SCENES = m.scenes ?? SCENES; PISTES = m.pistes ?? PISTES; NOTES = m.notes ?? NOTES; RYTHME = m.rythme ?? RYTHME; bat = m.bat ?? bat; niveaux = m.niveaux ?? niveaux; }
/** Le dessin qui vient ne parle que d'une piste. −1 : de tout le morceau. */
export const pour = (i) => { seule = i; };
export const taper = (f, force) => mains.set(f, { quand: performance.now(), force });
export function note(piste, t) { const i = seule >= 0 ? seule : piste, l = NOTES[typeof i === 'number' ? PISTES[i]?.nom : i] ?? RIEN, p = pas(t); let r = { age: 99, n: 60, f: 0, l: 0, tenue: false }; if (!bat) return r; for (const q of l) { const age = mod(p - q.p, 16); if (age < r.age) r = { age, n: q.n, f: q.f, l: q.l, tenue: age < q.l }; } return r; }
export function frappe(f, t) {
  let r = { age: 99, force: 0 }; const m = mains.get(f); if (m) { const age = ((performance.now() - m.quand) / 1000) * (TEMPO / 15); if (age < 12) r = { age, force: m.force }; } if (!bat) return r;
  const p = pas(t); [...(RYTHME[f] ?? VIDE)].forEach((c, s) => { if (c === '.') return; const age = mod(p - s, 16); if (age < r.age) r = { age, force: +c / 9 }; }); return r;
}
export function prochaine(f, t) { const r = { dans: 99, force: 0 }; if (!bat) return r; const p = pas(t); [...(RYTHME[f] ?? VIDE)].forEach((c, s) => { if (c === '.') return; const dans = mod(s - p, 16); if (dans < r.dans) { r.dans = dans; r.force = +c / 9; } }); return r; }
export const niveau = (i, t) => borne((niveaux[seule >= 0 ? seule : i] ?? 0) * 2.6) * (0.94 + 0.06 * Math.sin(t * 61 + (+i || 0)));
