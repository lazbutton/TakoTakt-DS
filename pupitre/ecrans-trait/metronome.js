// LE MORCEAU : un métronome. Le poids descend sur le bras quand le tempo monte ; le bras bat la mesure et laisse ses
// dernières places derrière lui ; le swing allonge sa course d'un côté, en place et en temps. Au bout du bras, les douze
// notes : celles de la gamme brillent, la tonique est la plus haute.
import { arc, grille, mel, sur, TOUR } from './toile.js';
import { fin, finADroite, grisMot, grisNombre, largeurFin, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { mini } from './poulpe.js';
import { pas, secondes } from './musique.js';

export const FICHE = {
  titre: 'SONG · TIME', figure: 'un métronome',
  molettes: [
    { nom: 'TEMPO', de: 40, a: 240, app: 'morceau.tempo', clic: 'taper le tempo' },
    { nom: 'SWING', de: 50, a: 75, app: 'morceau.swing', clic: 'revient à 50, droit' },
    { nom: 'KEY', choix: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], app: 'morceau.tonique', clic: 'revient à C' },
    { nom: 'SCALE', choix: ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYD.', 'HARM. MIN.', 'PHRYG. DOM.'], app: 'morceau.gamme', clic: 'majeur, mineur' },
  ],
  donnees: [
    { cle: 'v', quoi: 'le tempo, le swing, la tonique, la gamme', quand: 'quand ils changent' },
    { cle: 't', quoi: 'la position du morceau (le bras est à un bout à chaque temps)', quand: 'message position' },
  ],
  repos: { v: [140, 62, 6, 1], t: secondes(99.8) },
  tourne: { actif: 1, v: [140, 71, 6, 1], t: secondes(100.8) },
  boucle: 32,
};
const GAMMES = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 9, 10], [0, 1, 3, 5, 7, 8, 10], [0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10], [0, 2, 3, 5, 7, 8, 11], [0, 1, 4, 5, 7, 8, 10]];
const PX = 32, PY = 48, BRAS = 39, NOTES = 45;

export function dessiner(T, { v, actif }, t) {
  const [tempo, swing, ton, gamme] = v, libre = actif < 0, part = (i, k = 0.42) => (libre || actif === i ? 1 : k);
  // la course : à 50, la même des deux côtés ; au-delà, plus longue à droite, et plus lente
  const g = 0.098 - (swing - 50) * 0.0016, d = 0.098 + (swing - 50) * 0.0014, s = swing / 100;
  const angle = (p) => { const u = (((p / 8) % 1) + 1) % 1, k = u < s ? u / s : 1 - (u - s) / (1 - s); return mel(-g, d, (1 - Math.cos(k * Math.PI)) / 2); };
  const p = pas(t, tempo), a = angle(p);

  // les douze notes, d'un bout à l'autre de la course
  for (let k = 0; k < 12; k++) {
    const q = mel(-g, d, k / 11), dans = GAMMES[gamme].includes((k - ton + 12) % 12), c = Math.max(part(2), part(3), part(1));
    if (k === ton) T.trait([sur(PX, PY, NOTES - 1, q), sur(PX, PY, NOTES + 2, q)], 15 * Math.max(part(2), part(3), actif === 1 ? 0.8 : 0.5)); else T.pt(...sur(PX, PY, NOTES, q), (dans ? 12 : 4) * c);
  }
  // la caisse
  const fer = libre ? 8 : 4;
  T.trait([[PX - 7, 38], [PX + 7, 38], [PX + 13, 54], [PX - 13, 54], [PX - 7, 38]], fer);
  // le bras : ses dernières places, puis lui
  let vu = a;
  for (let k = 1, n = 0; k < 60 && n < 4; k++) { const q = angle(p - k * 0.05); if (Math.abs(q - vu) * TOUR * BRAS < 4.4) continue; vu = q; T.trait([sur(PX, PY, 20, q), sur(PX, PY, BRAS, q)], [9, 7, 5, 3][n++] * part(1, 0.6)); }
  T.trait([[PX, PY], sur(PX, PY, BRAS, a)], Math.max(15 * part(1), 9));
  const poids = [...sur(PX, PY, mel(BRAS - 5, 13, Math.log(tempo / 40) / Math.log(6)), a).map((q) => grille(q)), 3];
  T.cacher(arc(...poids)); T.rond(...poids, 15 * part(0, 0.6));
  T.cacher(arc(PX, PY, 1)); T.rond(PX, PY, 1, libre ? 11 : 6);

  finADroite(T, 126, 1, actif === 1 ? swing : tempo, 7, actif < 2 ? 15 : 6);
  const [K, G] = [2, 3].map((i) => FICHE.molettes[i].choix[v[i]]);
  const l = largeurPetit(G), x = Math.min(127 - l, 112 - (l >> 1)), k = largeurFin(K, 3, 2);
  fin(T, Math.min(79 - (k >> 1), x - 3 - k), 38, K, 3, grisNombre(actif, 2), 2); petit(T, x, 46, G, grisNombre(actif, 3));
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32 - (i === 2 ? 1 : 0), 58, nom, grisMot(actif, i)));
}

/** La pieuvre cachée : elle grimpe le long du bras, s'assied sur le poids, et se laisse bercer d'un temps à l'autre. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  // la même course que dans `dessiner`
  const [tempo, swing] = v, s = swing / 100, u = (((pas(t, tempo) / 8) % 1) + 1) % 1, k = u < s ? u / s : 1 - (u - s) / (1 - s), a = mel(-(0.098 - (swing - 50) * 0.0016), 0.098 + (swing - 50) * 0.0014, (1 - Math.cos(k * Math.PI)) / 2);
  const r = mel(BRAS - 5, 13, Math.log(tempo / 40) / Math.log(6)), [x, y] = sur(PX, PY, mel(4, r + 4, vie), a);
  mini(T, x, y, { pose: vie < 0.95 ? 'monte' : 'assise', r: 3.8, temps: pas(t, tempo) / 4, rot: a * 0.6, humeur: vie < 0.95 ? 'effort' : 'ouverts' });
  // assise derrière le poids, elle le serre contre elle
  if (vie >= 0.95) { const q = [...sur(PX, PY, r, a).map((z) => grille(z)), 3];
    if (T.hd) { T.cacher(arc(q[0], q[1], 5.4, 5.4)); T.trait([sur(PX, PY, r - 5, a), sur(PX, PY, r - 3, a)], 15); for (const c of [-1, 1]) T.trait([...arc(q[0], q[1], 4.2, 4.2, a + c * 0.07, a + c * 0.27), sur(q[0], q[1], 4.9, a + c * 0.3)], 15); }
    T.cacher(arc(...q)); T.rond(...q, 15); }
}
