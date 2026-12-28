// Ce que les dessins lisent du morceau, sous les noms de celui de démonstration sur lequel ils sont nés. Ici, c'est le vrai :
// la page l'écrit par `lire` à chaque image. Le temps `t` d'un dessin est en secondes à 140 ; `pas(t)`, sa place en doubles croches.
import { borne } from './toile.js';

export const TEMPO = 140, TONALITE = 'F# MINOR';
export const pas = (t, tempo = TEMPO) => (t * tempo) / 15, secondes = (p, tempo = TEMPO) => (p * 15) / tempo;
const mod = (a, b) => ((a % b) + b) % b, TOUCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** 60 → C3. */
export const nomDeNote = (n) => TOUCHES[mod(n, 12)] + (Math.floor(n / 12) - 2);
export const FUTS = ['KICK', 'SNARE', 'HAT', 'OPEN', 'CLAP', 'TOM', 'PERC', 'RIDE'];
export let SCENES = ['INTRO', 'VERSE', 'BUILD', 'DROP', 'BREAK', 'RISE', 'PEAK', 'OUTRO'].map((nom) => ({ nom, mesures: 8, energie: 0, jouent: [1, 1, 1, 1, 1] }));
export let PISTES = [{ nom: 'CHORDS', son: 'AMBRE' }, { nom: 'BASS', son: 'ACID' }, { nom: 'ARP', son: 'GOMME' }, { nom: 'MELODY', son: 'SIFFLEUR' }, { nom: 'DRUMS', son: 'TEK', kit: true }];
export let RYTHME = ['9...9...9...9...', '....9.......9...', '..7...7...7...7.', '..........7.....', '............8...', '..............67', '...6..5....6....', '5...5...5...5...'];
const RIEN = [{ p: 0, n: 66, l: 0, f: 0 }];
export let NOTES = { CHORDS: [{ p: 0, n: 66, l: 6, f: 0.9 }, { p: 6, n: 69, l: 4, f: 0.7 }, { p: 10, n: 73, l: 6, f: 0.8 }], BASS: [{ p: 0, n: 42, l: 2, f: 1 }, { p: 6, n: 45, l: 2, f: 0.8 }], ARP: [66, 69, 73, 78, 73, 69, 66, 73].map((n, i) => ({ p: i * 2, n, l: 1, f: 0.8 })), MELODY: [{ p: 0, n: 78, l: 3, f: 0.9 }, { p: 4, n: 76, l: 2, f: 0.7 }, { p: 7, n: 73, l: 3, f: 0.8 }, { p: 12, n: 69, l: 4, f: 1 }] };
export let ACCORDS = [{ nom: 'F#m7', fond: 'F#', sorte: 'm7', notes: [66, 69, 73, 76] }];

let bat = false, niveaux = [], seule = -1; const mains = new Map();
/** Où en est le morceau : ce que jouent les pistes dans la mesure en cours, les fûts, les niveaux. */
export function lire(m) { if (m.notes) NOTES = m.notes; if (m.rythme) RYTHME = m.rythme; bat = m.bat ?? bat; niveaux = m.niveaux ?? niveaux; }
/** Le dessin qui vient ne parle que d'une piste. −1 : de tout le morceau. */
export const pour = (i) => { seule = i; };
/** Un coup donné à la main. */
export const taper = (f, force) => mains.set(f, { quand: performance.now(), force });

export function note(piste, t) { const l = NOTES[seule >= 0 ? PISTES[seule].nom : piste] ?? RIEN, p = pas(t); let r = { age: 99, n: 60, f: 0, l: 0, tenue: false }; if (!bat) return r; for (const q of l) { const age = mod(p - q.p, 16); if (age < r.age) r = { age, n: q.n, f: q.f, l: q.l, tenue: age < q.l }; } return r; }
export function frappe(f, t) {
  let r = { age: 99, force: 0 }; const m = mains.get(f); if (m) { const age = ((performance.now() - m.quand) / 1000) * (TEMPO / 15); if (age < 12) r = { age, force: m.force }; } if (!bat) return r;
  const p = pas(t); [...RYTHME[f]].forEach((c, s) => { if (c === '.') return; const age = mod(p - s, 16); if (age < r.age) r = { age, force: +c / 9 }; }); return r;
}
export function prochaine(f, t) { const r = { dans: 99, force: 0 }; if (!bat) return r; const p = pas(t); [...RYTHME[f]].forEach((c, s) => { if (c === '.') return; const dans = mod(s - p, 16); if (dans < r.dans) { r.dans = dans; r.force = +c / 9; } }); return r; }
export const niveau = (i, t) => borne((niveaux[seule >= 0 ? seule : i] ?? 0) * 2.6) * (0.94 + 0.06 * Math.sin(t * 61 + i));
