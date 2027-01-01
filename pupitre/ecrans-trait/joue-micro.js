// UN MOMENT, quand on passe à une piste de voix : la pieuvre chante. Petite sur une grande scène, devant un micro à pied ;
// sur les longues notes elle renverse la tête, ouvre les bras, ferme les yeux, et sa voix part en vagues.
import { arc, borne, lisse, mel } from './toile.js';
import { NOTES, pas } from './musique.js';
import { debout, enseigne, fiche, suivre } from './joue-piano.js';

export const FICHE = fiche('VOICE', 'la pieuvre au micro', 'VOICE', 'CHOEUR', NOTES.MELODY, 13.8, 1.2);

export function dessiner(T, { piste, son, notes }, t) {
  const S = suivre(notes, t), elan = S.tenue ? borne(S.ici.l / 4) * lisse(Math.min(S.ici.age * 1.2, (S.ici.l - S.ici.age) * 1.5)) : 0, b = Math.sin((pas(t) / 4) * Math.PI);
  const C = { x: 33 - 3 * elan, y: 45, r: 10, rot: -0.055 * elan + 0.02 * b * (1 - elan) }, X = 58;
  // le micro, son pied, la scène
  T.trait([[X, 28], [X, 61]], 9); T.trait([[X - 6, 62], [X + 6, 62]], 9); T.trait([[X, 28], [X - 6, 24]], 9); T.trait(arc(X - 8, 22, 2.4), 13); if (T.hd) for (const a of [0.02, 0.27]) T.trait([[X - 8 - 2.3 * Math.sin(a * 6.283 + 0.6), 22 + 2.3 * Math.cos(a * 6.283 + 0.6)], [X - 8 + 2.3 * Math.sin(a * 6.283 + 0.6), 22 - 2.3 * Math.cos(a * 6.283 + 0.6)]], 5);
  T.trait([[X + 9, 62], [127, 62]], 5);
  // elle : un bras au pied du micro, l'autre s'ouvre sur les longues
  const tient = [X - 1, 38], ouvre = [C.x - mel(15, 25, elan), mel(53, 20, elan)];
  debout(T, C, { sol: 62, humeur: elan > 0.25 ? 'clos' : 'ouverts', du: 2, dv: 1.2, d: { main: tient, coude: 4 }, g: { main: ouvre, coude: mel(6, 2, elan) } });
  // la voix : une vague par note, à sa hauteur
  const p = pas(t); for (const q of notes) { const age = (((p - q.p) % 16) + 16) % 16; if (age > q.l + 2) continue; const de = Math.max(0, (age - q.l) * 14), a = Math.min(60, age * 14), y = 43 - (q.n - 73) * 0.8; if (a - de < 3) continue; const L = []; for (let x = de; x <= a; x += T.hd ? 0.3 : 1) L.push([X + 6 + x, y + 3.4 * q.f * Math.sin(x * 0.55 - age * 1.5) * Math.min(1, (x - de) / 5, (a - x) / 5 + 0.3)]); T.trait(L, (k) => 15 * q.f * (1 - k * 0.6)); }
  enseigne(T, 126, 1, piste, son, { r: 5, max: 74, droite: true });
}
