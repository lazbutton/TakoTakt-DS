// Le morceau de démonstration, le même pour tous les écrans. Le temps `t` est en secondes ; `pas(t)` en doubles croches,
// seize par mesure. Rien n'y est au hasard : au même `t`, la même image.
import { borne } from './toile.js';

export const TEMPO = 140;
export const TONALITE = 'F# MINOR';
export const pas = (t, tempo = TEMPO) => (t * tempo) / 15;
export const secondes = (p, tempo = TEMPO) => (p * 15) / tempo;
const mod = (a, b) => ((a % b) + b) % b;

/** Les huit scènes : leur nom, leurs mesures, l'énergie de la batterie, qui y joue (dans l'ordre de PISTES). */
export const SCENES = [
  { nom: 'INTRO', mesures: 8, energie: -30, jouent: [1, 0, 1, 0, 0] }, { nom: 'VERSE', mesures: 16, energie: -10, jouent: [1, 1, 1, 0, 1] },
  { nom: 'BUILD', mesures: 8, energie: 10, jouent: [1, 1, 1, 0, 1] }, { nom: 'DROP', mesures: 16, energie: 20, jouent: [1, 1, 1, 1, 1] },
  { nom: 'BREAK', mesures: 8, energie: -40, jouent: [1, 0, 0, 1, 0] }, { nom: 'RISE', mesures: 8, energie: 15, jouent: [1, 0, 1, 1, 1] },
  { nom: 'PEAK', mesures: 16, energie: 35, jouent: [1, 1, 1, 1, 1] }, { nom: 'OUTRO', mesures: 8, energie: -20, jouent: [1, 0, 0, 0, 1] },
];
/** Les pistes, dans l'ordre de l'app : leur nom, leur son. L'app en a huit au plus. */
export const PISTES = [{ nom: 'CHORDS', son: 'AMBRE' }, { nom: 'BASS', son: 'ACID' }, { nom: 'ARP', son: 'GOMME' }, { nom: 'MELODY', son: 'SIFFLEUR' }, { nom: 'DRUMS', son: 'TEK', kit: true }];
export const FUTS = ['KICK', 'SNARE', 'HAT', 'OPEN', 'CLAP', 'TOM', 'PERC', 'RIDE'];
/** Seize pas par fût : une force de 1 à 9. */
export const RYTHME = ['9...9...9...9...', '....9.......9...', '..7...7...7...7.', '..........7.....', '............8...', '..............67', '...6..5....6....', '5...5...5...5...'];
/** Ce que jouent les instruments en une mesure : p le pas, n la note (60 : C3), l la durée en pas, f la force (0 à 1). */
export const NOTES = {
  CHORDS: [{ p: 0, n: 66, l: 6, f: 0.9 }, { p: 6, n: 69, l: 4, f: 0.7 }, { p: 10, n: 73, l: 6, f: 0.8 }],
  BASS: [{ p: 0, n: 42, l: 2, f: 1 }, { p: 3, n: 42, l: 1, f: 0.6 }, { p: 6, n: 45, l: 2, f: 0.8 }, { p: 8, n: 42, l: 2, f: 1 }, { p: 11, n: 49, l: 1, f: 0.7 }, { p: 14, n: 40, l: 2, f: 0.9 }],
  ARP: [66, 69, 73, 78, 73, 69, 66, 73].map((n, i) => ({ p: i * 2, n, l: 1, f: i % 2 ? 0.6 : 0.9 })),
  MELODY: [{ p: 0, n: 78, l: 3, f: 0.9 }, { p: 4, n: 76, l: 2, f: 0.7 }, { p: 7, n: 73, l: 3, f: 0.8 }, { p: 12, n: 69, l: 4, f: 1 }],
};
/** Le motif de la piste choisie, tel que la tablette le montre : `pas` sa longueur, `d` ce que dure un pas (en doubles croches), `de` et `vus` ce qu'on en
 *  voit ; `bas`, `haut` son étendue ; `notes` : [le pas depuis `de`, la hauteur, la durée en pas, la force]. Un kit : `lignes`, ses fûts, et la hauteur est une ligne. */
export const MOTIF = { nom: 'BASS', kit: false, pas: 16, d: 1, de: 0, vus: 16, bas: 40, haut: 49, lignes: [], notes: NOTES.BASS.map((q) => [q.p, q.n, q.l, q.f]) };
/** Les accords, un par mesure. */
export const ACCORDS = [{ nom: 'F#m7', fond: 'F#', sorte: 'm7', notes: [66, 69, 73, 76] }, { nom: 'Dmaj7', fond: 'D', sorte: 'maj7', notes: [62, 66, 69, 73] }, { nom: 'A', fond: 'A', sorte: 'maj', notes: [57, 61, 64] }, { nom: 'E', fond: 'E', sorte: 'maj', notes: [64, 68, 71] }];
const TOUCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** 60 → C3. */
export const nomDeNote = (n) => TOUCHES[mod(n, 12)] + (Math.floor(n / 12) - 2);

/** Le dernier coup d'un fût : son âge en pas, sa force (0 à 1). */
export function frappe(f, t) { const p = pas(t); let r = { age: 99, force: 0 }; [...RYTHME[f]].forEach((c, s) => { if (c === '.') return; const age = mod(p - s, 16); if (age < r.age) r = { age, force: +c / 9 }; }); return r; }
/** Le prochain : dans combien de pas, et sa force. */
export function prochaine(f, t) { const p = pas(t); let r = { dans: 99, force: 0 }; [...RYTHME[f]].forEach((c, s) => { if (c === '.') return; const dans = mod(s - p, 16); if (dans < r.dans) r = { dans, force: +c / 9 }; }); return r; }
/** La dernière note d'une piste (son nom, ou sa place) : son âge en pas, la note, sa force, et si elle est encore tenue ; par sa place, une batterie rend son dernier coup. */
export function note(piste, t) {
  if (typeof piste === 'number') { const P = PISTES[piste]; if (P?.kit) return FUTS.reduce((r, _, f) => { const c = frappe(f, t); return c.age < r.age ? { age: c.age, n: f, f: c.force, l: 1, tenue: c.age < 1 } : r; }, { age: 99, n: 0, f: 0, l: 0, tenue: false }); piste = P?.nom; }
  const p = pas(t); let r = { age: 99, n: 60, f: 0, l: 0, tenue: false }; for (const q of NOTES[piste] ?? []) { const age = mod(p - q.p, 16); if (age < r.age) r = { age, n: q.n, f: q.f, l: q.l, tenue: age < q.l }; } return r; }
/** Le niveau d'une piste (son rang dans PISTES), de 0 à 1 : celui du vu-mètre que l'app envoie. */
export function niveau(i, t) {
  const P = PISTES[i]; if (!P) return 0;
  if (P.kit) return borne(Math.max(...FUTS.map((_, f) => { const c = frappe(f, t); return c.force * Math.exp(-c.age * [0.55, 0.7, 1.6, 0.8, 0.9, 0.9, 1.2, 1][f]) * [1, 0.8, 0.4, 0.45, 0.7, 0.6, 0.4, 0.35][f]; })));
  const q = note(P.nom, t); return borne(q.f * (q.tenue ? 1 - 0.3 * (q.age / q.l) : 0.7 * Math.exp(-(q.age - q.l) * 0.8)) * (0.94 + 0.06 * Math.sin(t * 61 + i)));
}
