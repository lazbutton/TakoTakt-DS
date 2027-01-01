// LA TABLETTE, à gauche : QUI JOUE. Elle joue toutes les pistes à la fois, un bras sur chaque nom. Une piste joue une note :
// sa main frappe sa touche, et y reste tant que la note tient. On la coupe : le bras se range. Celle qu'on a choisie est
// blanche, et elle la regarde. Rien à tourner ici, donc aucun libellé.
import { borne, mel } from './toile.js';
import { largeurPetit, petitAuCentre } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { frappe, note, PISTES, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 64, COU = 25, LOIN = 99;
export const FICHE = {
  titre: 'TABLET · WHO', figure: 'la pieuvre joue toutes les pistes',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'noms', quoi: 'les noms des pistes, huit au plus, dans l’ordre de l’app', quand: 'quand l’un change' },
    { cle: 'coupees', quoi: 'pour chaque piste : 1, on ne l’entend pas', quand: 'quand l’une change' },
    { cle: 'choisie', quoi: 'la place de la piste choisie', quand: 'quand elle change' },
    { cle: 'joue', quoi: '1 : le morceau joue', quand: 'quand cela change' },
    { cle: 'notes', quoi: 'la dernière note de chaque piste : son âge, sa durée, sa force', quand: 'à chaque note' },
  ],
  repos: { v: [0, 0, 0, 0], noms: PISTES.map((p) => p.nom), coupees: [0, 0, 0, 1, 0], choisie: 1, joue: 1, t: secondes(8.2) },
  tourne: { noms: ['KICK', 'PERC', 'BASS', 'ACID', 'STAB', 'PAD', 'LEAD', 'VOICE'], coupees: [0, 0, 0, 0, 1, 0, 0, 1], choisie: 6, t: secondes(3.1) },
  boucle: 16,
};
/** Le nom qui tient dans sa case. */
const bref = (s, l) => { while (largeurPetit(s) > l) s = s.slice(0, -1).trim(); return s; };
/** Ce que la main appuie, de 0 (levée) à 1 (sur la touche) : elle tombe d'un coup, tient, et remonte. */
const appui = ({ age, l }) => (age >= LOIN ? 0 : borne(age / 0.22) * (age <= l ? 1 : Math.exp(-(age - l) * 1.4)));

export function dessiner(T, { noms, coupees, choisie, joue }, t) {
  const nb = Math.min(8, noms.length), deux = nb > 4;
  // jusqu'à quatre pistes, un rang de touches ; au-delà deux, comme sur un orgue : les noms y tiennent en entier
  const large = deux ? (nb > 6 ? 102 : 98) / (nb - 1) : 31, place = deux ? Math.min(30, 2 * large - 4) : 29, xDe = (i) => X + (i - (nb - 1) / 2) * large, yDe = (i) => (deux ? (i % 2 ? 55 : 43) : 52);
  const coup = Math.exp(-frappe(0, t).age / 1.5) * (joue ? 1 : 0), C = { x: X, y: COU + 1.2 * coup, r: 9.6, ex: 1 + 0.03 * coup, ey: 1 - 0.045 * coup };
  for (const i of [...Array(nb).keys()].sort((a, b) => Math.abs(xDe(b) - X) - Math.abs(xDe(a) - X))) {
    const x = xDe(i), dx = x - X, c = Math.sign(dx) || 1, ici = i === choisie, Y = yDe(i), genou = COU + 9 - 8 * (Math.abs(dx) / 56), nom = bref(noms[i], place), cou = [C.x + c * 2.6, C.y];
    // tout près d'elle, un bras tombe droit ; plus loin, il s'arrondit au-dessus des autres
    const bras = (y, ...bout) => souple(Math.abs(dx) < 12 ? [cou, [X + dx * 0.7 + c * 1.6, mel(C.y, y, 0.45)], ...bout] : [cou, [X + dx * 0.34 + c * 1.5, mel(C.y, genou, 0.75)], [X + dx * 0.78, genou], [x - c * 0.5, mel(genou, y, 0.45)], ...bout]);
    if (coupees[i]) { const y = genou + 6; T.trait(bras(y, [x - c, y], [x - c * 3.2, y + 0.6]), ici ? 9 : 4); petitAuCentre(T, x, Y + 3, nom, ici ? 9 : 4); continue; }
    // sa main : levée, puis sur la touche, qui s'allume autant que la note est forte
    const q = note(i, t), a = appui(q), eclat = a * mel(0.45, 1, borne(q.f)), y = Y - 1.4 - (joue ? 7 : 2.5) * (1 - a), l = Math.min(6.5, large * 0.5 - 1.5);
    T.trait(bras(y, [x, y]), ici ? 15 : mel(8, 13, eclat)); T.trait([[x - l, Y], [x + l, Y]], mel(4, 15, eclat), { e: 1 + 0.6 * eclat });
    petitAuCentre(T, x, Y + 3, nom, ici ? 15 : 8);
  }
  // une seule piste : son autre bras attend
  if (nb === 1) T.trait(souple([[C.x - 2.6, C.y], [X - 9, COU + 5], [X - 17, COU + 9], [X - 16, COU + 16], [X - 12.5, COU + 16.5]]), 8);
  const h = tete(C); T.cacher(h); T.trait(h, 15);
  regard(T, C, 'ouverts', { du: nb ? borne((xDe(borne(choisie, 0, nb - 1)) - X) / 40, -1, 1) * 2.2 : 0, dv: -1.2 });
}
