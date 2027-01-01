// LA TABLETTE : LE SON QU'ON RÈGLE. Huit molettes, huit bras qui sortent de l'eau : plus la molette est ouverte, plus le bras monte.
// Celle qu'on tourne est blanche. En haut, le son ; et ce qu'on vient de toucher, avec sa vraie valeur, même si ce n'est pas une
// des huit. Ils ondulent avec les notes de la piste.
import { arc, borne, mel } from './toile.js';
import { auPlusGrand, finADroite, largeurFin, largeurPetit, petit, petitADroite, petitAuCentre } from './lettres.js';
import { souple } from './poulpe.js';
import { note, pas, secondes } from '../morceau';

const RIEN = { nom: '' }, EAU = 45;
export const FICHE = {
  titre: 'TABLET · SOUND', figure: 'huit bras hors de l’eau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom du son, ou du fût choisi', quand: 'quand il change' },
    { cle: 'noms', quoi: 'les noms des huit molettes', quand: 'avec lui' },
    { cle: 'huit', quoi: 'leurs valeurs, de 0 à 100', quand: 'à chaque geste' },
    { cle: 'tenue', quoi: 'celle qu’on tourne ; −1 : aucune', quand: 'à chaque geste' },
    { cle: 'quoi', quoi: 'le dernier réglage touché ; vide : aucun depuis un moment', quand: 'à chaque geste' },
    { cle: 'combien', quoi: 'sa valeur, écrite', quand: 'avec lui' },
    { cle: 'place', quoi: 'la place de la piste, pour ses notes', quand: 'quand elle change' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'ACID', noms: ['CUTOFF', 'RESO', 'DRIVE', 'NOISE', 'VIBRATO', 'DECAY', 'WIDTH', 'SPACE'], huit: [58, 35, 60, 25, 10, 72, 55, 70], tenue: 0, quoi: 'CUTOFF', combien: '58', place: 1, t: secondes(6.4) },
  tourne: { tenue: -1, quoi: 'ATTACK', combien: '120 MS', huit: [0, 100, 60, 25, 10, 0, 55, 100], t: secondes(3) }, boucle: 16,
};
const bref = (s, l) => { while (largeurPetit(s) > l) s = s.slice(0, -1).trim(); return s; };

export function dessiner(T, { nom, noms, huit, tenue, quoi, combien, place }, t) {
  const p = pas(t), q = note(place, t), elan = q.f * Math.exp(-q.age * 0.35);
  const fins = [0, 0];
  for (let i = 0; i < 8; i++) {
    const x = 9.5 + i * 15.6, v = borne((huit[i] ?? 0) / 100), ici = i === tenue, h = 2 + 23 * v, n = ici ? 15 : tenue >= 0 ? 7 : 10;
    // un bras : il monte de l'eau en ondulant, et tient une boule
    const w = (s) => (0.5 + 1.3 * elan) * Math.sin(p * 0.5 + i * 1.1 - s * 3.2) * s * Math.min(1, h / 8), P = [0, 0.33, 0.66, 1].map((s) => [x + w(s), EAU - h * s]), [bx, by] = P[3];
    T.trait(souple(P), n); const O = arc(bx, by - 1.9, 1.9); T.cacher(O); T.trait(O, n); if (ici) T.trait(arc(bx, by - 1.9, 0.7), 15);
    // l'eau s'écarte autour de lui
    T.trait([[x - 6.6, EAU], [x - 2.4, EAU]], 4); T.trait([[x + 2.4, EAU], [x + 6.6, EAU]], 4);
// deux rangs de noms : chacun a la place que lui laisse celui d'avant
    const r = i % 2, mot = bref(noms[i] ?? '', Math.min(29, i < 1 || i > 6 ? 27 : 2 * (x - fins[r] - 2))), l = largeurPetit(mot), c = borne(x, 1 + l / 2, 126 - l / 2); fins[r] = c + l / 2;
    petitAuCentre(T, c, r ? 58 : 49, mot, ici ? 15 : 7);
  }
  if (quoi) { const l = largeurFin(combien, 2); finADroite(T, 126, 1, combien, 2, 15); petitADroite(T, 124 - l, 5, bref(quoi, 122 - l - 44), 8); auPlusGrand(T, 1, 1, nom, 40, 9, 2); }
  else auPlusGrand(T, 1, 1, nom, 90, 15, 2);
}
