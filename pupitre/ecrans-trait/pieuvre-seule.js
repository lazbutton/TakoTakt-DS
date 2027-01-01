// UN MOMENT, quand on écoute une piste seule : un projecteur s'allume au milieu du mot, et la pieuvre y danse, toute petite.
import { arc, borne, lisse } from './toile.js';
import { bref, fin, petit } from './lettres.js';
import { corps, onde, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 64, SOL = 55;
export const FICHE = {
  titre: 'MOMENT · SOLO', figure: 'la pieuvre seule dans un rond de lumière',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'piste', quoi: 'le nom de la piste écoutée seule', quand: 'quand on l’isole' }, { cle: 'bpm', quoi: 'le tempo, pour danser dessus', quand: 'quand il change' }],
  repos: { v: [0, 0, 0, 0], piste: 'BASS', t: secondes(9) }, tourne: { piste: 'MELODY', t: secondes(13) }, boucle: 16,
};
export function dessiner(T, { piste }, t) {
  const p = pas(t) % 16, jour = p < 0.8 ? 0 : p < 1.2 ? 0.6 : p < 1.5 ? 0.2 : 1; // le projecteur hésite, puis tient
  for (const c of [-1, 1]) T.trait([[X + c * 7, 0], [X + c * 16, 24]], (u) => (9 - 6 * u) * jour); // la lumière tombe, et s'efface avant elle
  T.trait(arc(X, SOL, 25, 6), 7 * jour);
  // elle danse d'un bras sur l'autre, un temps de chaque côté
  const s = Math.sin((p / 8) * 2 * Math.PI), saut = Math.abs(Math.cos((p / 8) * 2 * Math.PI)) * 2 * lisse(p - 1.5);
  const C = { x: X + s, y: 41 - saut, r: 9, rot: 0.035 * s };
  const bras = (c) => { const h = c * s * 5; return [...onde([[C.x + c * 2.45, C.y], [X + c * 5, SOL], [X + c * 8, 46 - saut]]), ...souple([[X + c * 8, 46 - saut], [X + c * 12, 48 - saut], [X + c * 16, 41 - saut + h * 0.4], [X + c * 17, 34 - saut + h], [X + c * 22, 29 - saut + h * 1.3]]).slice(1)]; };
  T.trait(corps(C, bras(-1), bras(1)), 15 * jour);
  yeux(T, C, { ecart: 4.6, du: s, n: 15 });
  fin(T, 4, 16, 'SO', 6, 15); fin(T, 95, 16, 'LO', 6, 15); petit(T, 4, 50, bref(piste, 32), 8);
}
