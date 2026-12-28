// Fabriqué par adapter.mjs à partir de dessins/disques.js : ne pas modifier à la main.
// LE MORCEAU : une étagère de disques, vus par la tranche. Celui qu'on choisit se montre de face, et son disque sort de la
// pochette ; il tourne au tempo du morceau. Le voisin s'appuie dessus. Une tranche est haute comme son tempo, épaisse comme sa durée : rangés par
// tempo, ils font un escalier. Un point au-dessus d'une tranche : le morceau ouvert en ce moment.
import { arc, borne, cadre, grille, mel, sur, TOUR } from '../dessins/toile.js';
import { court, fin, finADroite, grisMot, grisNombre, largeurFin, largeurPetit, petit, petitAuCentre } from '../dessins/lettres.js';
import { place, regard, souple, tete } from '../dessins/poulpe.js';
import { pas, secondes } from '../dessins/musique.js';

/** Des plus récents aux plus anciens : le nom, le tempo, la tonalité, les minutes. */
const MORCEAUX = [
  ['NIGHT BUS', 140, 'F# MIN', 6], ['2412', 172, 'D MIN', 4], ['PARKING -3', 150, 'A MIN', 7], ['WET CONCRETE', 138, 'C MIN', 5], ['HANGAR', 165, 'G MIN', 8],
  ['LAST TRAIN', 128, 'E MIN', 6], ['OCTOPUS', 140, 'F MIN', 3], ['SODIUM LIGHT', 132, 'B MIN', 7], ['KEROSENE', 180, 'C# MIN', 4], ['FIELD 9', 155, 'A# MIN', 5],
  ['SLOW TIDE', 96, 'G MAJ', 8], ['ROUTE DE NUIT', 142, 'D# MIN', 6], ['MAGNET', 160, 'G# MIN', 3], ['BLUE GENERATOR', 135, 'F MIN', 5], ['AFTER RAIN', 110, 'C MAJ', 6],
].map(([nom, tempo, ton, minutes]) => ({ nom, tempo, ton, minutes }));
const TRIS = ['RECENT', 'NAME', 'TEMPO'];

export const FICHE = {
  titre: 'SONG · OPEN', figure: 'une étagère de disques',
  molettes: [
    { nom: 'SONG', de: 0, a: MORCEAUX.length - 1, app: 'le rang du morceau dans la liste triée', clic: 'l’ouvrir' },
    { nom: 'SORT', choix: TRIS, app: 'l’ordre de la liste ; le morceau choisi reste le même', clic: 'revient à RECENT' },
    { nom: '' }, { nom: '' },
  ],
  donnees: [
    { cle: 'morceaux', quoi: 'les morceaux du dossier, du plus récent au plus ancien : le nom, le tempo, la tonalité, la durée en minutes ; quinze à la fois, autour du choisi', quand: 'à l’ouverture de l’écran' },
    { cle: 'ouvert', quoi: 'le nom du morceau ouvert', quand: 'quand il change' },
    { cle: 't', quoi: 'le temps : le disque tourne au tempo du morceau choisi', quand: 'l’app compte' },
  ],
  repos: { v: [6, 0, 0, 0], morceaux: MORCEAUX, ouvert: 'NIGHT BUS', t: secondes(1.2) },
  tourne: { actif: 0, v: [1, 0, 0, 0], t: secondes(3) },
  boucle: 32,
};
const BAS = 48, COTE = 27, PENCHE = 5;

/** La pochette d'un morceau : un dessin de quelques traits, toujours le même pour le même nom. */
function pochette(T, x, y, nom, n) {
  const c = [x + 13, y + 13], q = [...nom].reduce((s, l) => s + l.charCodeAt(0), 0) % 5;
  if (q === 0) { T.rond(c[0], c[1], 7, n); T.trait([[x + 3, y + 13], [x + 23, y + 13]], n); }
  else if (q === 1) for (let k = 0; k < 4; k++) T.trait([[x + 5, y + 7 + k * 4], [x + 21 - k * 4, y + 7 + k * 4]], n);
  else if (q === 2) T.trait([[c[0], y + 5], [x + 22, y + 21], [x + 4, y + 21], [c[0], y + 5]], n);
  else if (q === 3) for (const r of [3, 6, 9]) T.trait(arc(c[0], y + 19, r, r, -0.25, 0.25), n);
  else { T.rond(x + 10, y + 13, 6, n); T.rond(x + 16, y + 13, 6, n); }
}

export function dessiner(T, { v, actif, morceaux, ouvert }, t) {
  const tri = v[1], libre = actif < 0, rang = [...morceaux];
  if (tri === 1) rang.sort((a, b) => (a.nom < b.nom ? -1 : 1)); if (tri === 2) rang.sort((a, b) => a.tempo - b.tempo);
  const i = borne(v[0], 0, rang.length - 1), lui = rang[i], epais = (m) => borne(m.minutes - 2, 1, 5), g = libre || actif === 1 ? 1 : 0.55;
  const place = rang.reduce((s, m, k) => s + (k === i ? 0 : epais(m) + 2), 0), trou = 128 - place;
  // l'étagère, puis les tranches ; le choisi prend la place qui reste
  T.trait([[0, BAS + 1], [127, BAS + 1]], libre ? 7 : 4);
  let x = 0, X = 0;
  rang.forEach((m, k) => {
    if (k === i) { X = x + (i ? PENCHE : 0); x += trou; return; }
    // le voisin s'appuie sur la pochette ; les autres sont droits
    const e = epais(m), h = grille(mel(16, 27, borne((m.tempo - 90) / 90))), d = k === i - 1 ? PENCHE : 0, P = (u, y) => [x + u + (d * y) / h, BAS - y];
    if (e < 3) T.trait([P(0, 0), P(0, h)], 8 * g); else T.trait([P(0, 0), P(0, h), P(e - 1, h), P(e - 1, 0)], 8 * g);
    if (e > 3 && !d) for (const y of [5, h - 4]) T.trait([P(0, y), P(e - 1, y)], 5 * g);
    if (m.nom === ouvert) T.pt(x + (e >> 1) + d, BAS - h - 3, 15);
    x += e + 2;
  });
  // le choisi : sa pochette de face, le disque qui en sort
  const px = X, py = BAS - COTE, n = libre || actif === 0 ? 15 : 8, cx = px + COTE + 3, cy = py + 13, a = (t * lui.tempo) / 60 / 4;
  T.trait(cadre(px, py, COTE, COTE), n); pochette(T, px, py, lui.nom, n * 0.7);
  T.fenetre(px + COTE + (T.hd ? -0.6 : 1), 0, 127, 63);
  T.rond(cx, cy, 12, n * 0.8); T.rond(cx, cy, 3, n * 0.8); T.pt(cx, cy, n);
  T.rond(cx, cy, 8, n * 0.3); for (const d of [0, 0.5]) T.trait(arc(cx, cy, 8, 8, a + d, a + d + 0.14), n * 0.8);
  T.fenetre();
  // son nom, puis ses réglages
  const nom = court(lui.nom, 17), r = largeurFin(nom, 3) <= 126 ? 3 : 2; fin(T, 1, r === 3 ? 1 : 3, nom, r, grisNombre(actif, 0));
  petitAuCentre(T, 16, 52, 'SONG', grisMot(actif, 0)); petitAuCentre(T, 16, 59, `${i + 1}/${rang.length}`, grisNombre(actif, 0));
  petitAuCentre(T, 48, 52, 'SORT', grisMot(actif, 1)); petitAuCentre(T, 48, 59, TRIS[tri], grisNombre(actif, 1));
  finADroite(T, 126, 51, lui.tempo, 3, libre || actif === 0 ? 15 : 6);
  const l = largeurPetit(lui.ton) + 6; petit(T, 102 - l, 57, lui.ton, libre ? 7 : 3);
}

/** La pieuvre cachée : elle prend la pochette pour elle. Le dessin s'efface, elle y monte et fait tourner un disque au bout d'un bras. */
export function cachette(T, { v, morceaux }, t, vie) {
  if (vie <= 0) return;
  const rang = [...morceaux], i = borne(v[0], 0, rang.length - 1); if (v[1] === 1) rang.sort((a, b) => (a.nom < b.nom ? -1 : 1)); if (v[1] === 2) rang.sort((a, b) => a.tempo - b.tempo);
  const px = i ? rang.slice(0, i).reduce((s, m) => s + borne(m.minutes - 2, 1, 5) + 2, PENCHE) : 0, py = BAS - COTE, h = grille((COTE - 2) * Math.min(1, vie * 1.4)), tour = pas(t) / 8, w = Math.sin(tour * TOUR);
  T.cacher(cadre(px + 1.5, py + COTE - 1 - h, COTE - 3, h)); T.fenetre(px + 1, py + 1, px + COTE - 2, py + COTE - 2);
  const C = { x: px + 9 + 0.6 * w, y: py + 21 + 26 * (1 - vie), r: 4.8, rot: 0.025 * w }, main = [px + 20, py + 8 + 26 * (1 - vie) - 0.5 * w];
  if (T.hd) { const a = place(C, -3, 0), b = place(C, 3, 0); T.trait([...souple([[C.x - 7, C.y - 1.5 - w], [C.x - 5.6, C.y + 1.8], [C.x - 3.4, C.y + 3], [C.x - 1.9, C.y + 2], a], 14), ...tete(C).slice(1, -1), ...souple([b, [b[0] + 0.8, b[1] + 2.2], [b[0] + 2.8, b[1] + 2.8], [b[0] + 6.4, b[1] - 1.6], [main[0] - 0.4, main[1] + 6], main], 14)], 15); }
  else T.trait([...souple([[C.x - 7, C.y + 0.5 - w], [C.x - 4.4, C.y + 2.6], [C.x - 2.6, C.y + 4.5], [C.x - 1.4, C.y]], 6), ...tete(C), ...souple([[C.x + 1.4, C.y], [C.x + 2.6, C.y + 4.5], [C.x + 6, C.y + 1.5], [main[0], main[1] + 7], main], 6)], 15);
  T.trait(arc(main[0], main[1] - 1.5, 4.5, 1.5), 11); T.pt(main[0] + 4.5 * Math.cos(tour * 2 * TOUR), main[1] - 1.5 + 1.5 * Math.sin(tour * 2 * TOUR), 15);
  regard(T, C, 'ouverts', { du: 1, dv: 1 }); T.fenetre();
}
