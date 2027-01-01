// LA TABLETTE : CE QU'ON ÉCRIT. Une grille, rien d'autre : le temps de gauche à droite, une note plus haute est plus haut ; pour
// une batterie, une ligne par fût, avec son nom. Ce qui sonne est blanc. La lecture est un fil, et la pieuvre le tient. Un pas
// qu'on vient de poser s'entoure d'un rond.
import { arc, borne, mel } from './toile.js';
import { auPlusGrand, finADroite, largeurPetit, petit, petitADroite } from './lettres.js';
import { mini } from './poulpe.js';
import { MOTIF, nomDeNote, pas, secondes } from '../morceau';

const RIEN = { nom: '' }, HAUT = 18, BAS = 60, G = 2, D = 126, NOMS = 25;
export const FICHE = {
  titre: 'TABLET · NOTES', figure: 'une grille, et la pieuvre qui tient la lecture',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'motif', quoi: 'le motif de la piste choisie : sa longueur, ce qu’on en voit, ses notes', quand: 'quand il change, ou que la page tourne' },
    { cle: 'pose', quoi: 'le pas qu’on vient de toucher, compté depuis le premier qu’on voit ; −1 : aucun', quand: 'à chaque geste' },
    { cle: 'ligne', quoi: 'd’un kit, la ligne du fût qu’on a touché ; −1 : toute la colonne', quand: 'avec lui' },
    { cle: 'age', quoi: 'depuis combien de secondes', quand: 'avec lui' },
    { cle: 'joue', quoi: '1 : le morceau joue', quand: 'quand cela change' },
  ],
  repos: { v: [0, 0, 0, 0], pose: -1, ligne: -1, age: 99, joue: 1, t: secondes(6.6) }, tourne: { pose: 8, age: 0.25, joue: 0, t: secondes(0) }, boucle: 16,
};

export function dessiner(T, { pose, ligne = -1, age, joue }, t) {
  const M = MOTIF, g = M.kit ? NOMS : G, large = (D - g) / Math.max(1, M.vus), xDe = (k) => g + k * large, ici = (((pas(t) / M.d) % M.pas) + M.pas) % M.pas - M.de, dedans = joue && ici >= 0 && ici < M.vus;
  const lignes = M.kit ? Math.max(1, M.lignes.length) : Math.max(8, M.haut - M.bas + 1), pasV = Math.min((BAS - HAUT) / lignes, M.kit ? 9 : 5), milieu = (HAUT + BAS) / 2, yDe = (n) => (M.kit ? milieu + (n - (lignes - 1) / 2) * pasV : milieu - (n - (M.bas + M.haut) / 2) * pasV);
  // les temps, et la mesure plus claire ; ce qui dépasse la fin du motif n'existe pas
  const temps = 4 / M.d; for (let k = 0; k <= M.vus + 0.01; k += temps) T.trait([[xDe(k), HAUT - 1], [xDe(k), BAS + 1]], Math.abs(((k + M.de) / temps) % 4) < 0.01 ? 4 : 2.4);
  if (M.kit) M.lignes.forEach((nom, i) => { petit(T, 1, Math.round(yDe(i) - 2.5), nom, 7); T.trait([[g, yDe(i)], [D, yDe(i)]], 1.6); });
  // les notes : longues comme elles durent, claires comme elles sont fortes
  let entendues = [];
  for (const [k, n, l, f] of M.notes) {
    const sonne = dedans && ici >= k && ici < k + Math.max(l, 0.9), neuve = k === pose && age < 1.2 && (ligne < 0 || n === ligne), a = xDe(k) + 0.9, y = yDe(n), b = Math.min(xDe(k + (M.kit ? 1 : l)) - 0.9, D);
    if (sonne) entendues.push(n);
    if (M.kit) { const r = mel(0.9, 2.1, f) * Math.min(1, large / 5) + (sonne ? 0.5 : 0); T.trait(arc(xDe(k + 0.5), y, r), sonne || neuve ? 15 : mel(6, 11, f)); if (sonne) T.trait(arc(xDe(k + 0.5), y, r * 0.4), 15); }
    else T.trait([[a, y], [Math.max(a + 0.2, b), y]], sonne || neuve ? 15 : mel(6, 11, f), { e: sonne ? 2.6 : 1.9 });
    if (neuve) T.trait(arc(M.kit ? xDe(k + 0.5) : (a + Math.max(a, b)) / 2, y, 3.5 + 5 * borne(age / 0.5)), 13 * (1 - borne(age / 0.5)));
  }
  // la lecture, et qui la tient
  if (dedans) { const x = xDe(ici); T.trait([[x, HAUT - 2], [x, BAS + 1]], 9); mini(T, borne(x, 6, 122), HAUT - 2.5, { r: 3.4, pose: 'marche', temps: pas(t) / 4, du: 0.3 }); }
  // en haut : la piste, et ce qu'on pose ou ce qu'on entend ; elle passe devant, on la laisse passer
  const cote = dedans && ici > M.vus * 0.62 ? 1 : 0, place = dedans && ici < M.vus * 0.36;
  if (!place) auPlusGrand(T, 1, 1, M.nom, 60, 15, 2);
  const neuve = age < 1.6 ? M.notes.find(([k, n]) => k === pose && (ligne < 0 || n === ligne)) : undefined, dit = neuve ? neuve[1] : !M.kit && entendues.length === 1 ? entendues[0] : null, mot = dit === null ? '' : M.kit ? M.lignes[dit] ?? '' : nomDeNote(dit);
  if (!cote) { if (mot && !M.kit) finADroite(T, 126, 1, mot, 2, neuve ? 15 : 9); else if (M.pas > M.vus) petitADroite(T, 126, 3, `${M.de + 1}-${Math.min(M.pas, M.de + M.vus)}`, 6); }
}
