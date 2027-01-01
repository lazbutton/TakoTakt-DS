// LES NOTES : des oiseaux sur les fils du télégraphe. Seize pas entre les deux poteaux ; un fil est une note de la gamme.
// Un oiseau est une note : son pas, sa hauteur, sa taille (la force), son ombre sur le fil (la durée). Hors de la gamme,
// il n'a pas de fil où se poser : il vole entre deux. Quand la lecture passe, il sautille.
import { bezier, borne, grille, mel } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { nomDeNote, NOTES, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'STEPS · NOTES', figure: 'des oiseaux sur les fils',
  molettes: [
    { nom: 'STEP', de: 1, a: 16, app: 'le pas choisi ; après 16, la mesure suivante ; s’il porte plusieurs notes, un cran pour chacune, de la plus grave à la plus aiguë', clic: 'pose une note, ou la retire' },
    { nom: 'NOTE', de: 0, a: 127, app: 'note.hauteur', clic: 'la fait entendre' },
    { nom: 'LENGTH', de: 0.05, a: 16, app: 'note.duree, en pas', clic: 'revient à 1 pas' },
    { nom: 'VELOCITY', de: 1, a: 127, app: 'note.velocite', clic: 'revient à 100' },
  ],
  donnees: [
    { cle: 'notes', quoi: 'les notes de la mesure montrée : p le pas (0 à 15), n la note, l la durée en pas, f la force (0 à 1)', quand: 'quand le motif change' },
    { cle: 'rang', quoi: 'la place de la note choisie dans `notes` ; −1 si le pas est vide', quand: 'quand on en change' },
    { cle: 'mesure, mesures', quoi: 'la mesure montrée (1 à 4), et combien le motif en a', quand: 'quand on en change' },
    { cle: 'gamme', quoi: 'les notes de la gamme du morceau (0 : C, 11 : B)', quand: 'quand la tonalité change' },
    { cle: 't', quoi: 'la position dans le motif', quand: 'message position' },
  ],
  repos: { v: [8, 73, 3, 102], notes: NOTES.MELODY, mesure: 2, mesures: 2, gamme: [1, 2, 4, 6, 8, 9, 11], t: secondes(22.7) },
  tourne: { actif: 2, v: [8, 73, 5, 102], t: secondes(28.4) },
  boucle: 32,
};

// Les oiseaux, point par point : `#` le trait, `o` le dedans. Du plus léger au plus fort ; `a` : la colonne des pattes.
const OISEAUX = [
  { a: 2, d: ['...##', '..###', '###..', '..#..'] },
  { a: 3, d: ['...##.', '..#o##', '###o#.', '.#oo#.', '..##..', '..#...'] },
  { a: 4, d: ['....##..', '...#oo##', '#..#oo#.', '.###oo#.', '..#ooo#.', '...###..', '...#.#..'] },
  { a: 4, d: ['.....##..', '....#oo#.', '....#oo##', '##..#oo#.', '.###ooo#.', '..#oooo#.', '...####..', '...#..#..'] },
];
// En vol : deux ailes, vues de loin ; hautes, puis basses.
const EN_VOL = [{ a: 2, d: ['#...#', '.#.#.', '..#..'] }, { a: 3, d: ['##...##', '..#.#..', '...#...'] }, { a: 4, d: ['##.....##', '..##.##..', '....#....'] }];
const AILES_BASSES = [{ a: 2, d: ['..#..', '.#.#.', '#...#'] }, { a: 3, d: ['..###..', '.#...#.', '#.....#'] }, { a: 4, d: ['...###...', '.##...##.', '#.......#'] }];
const FILS = 6, ECART = 6, HAUT = 27, PAS = 7, X0 = 12, G = 3, D = 124;
const xDe = (p) => X0 + p * PAS, creux = (x, k) => { const u = borne((x - G) / (D - G)); return (6 + k) * u * (1 - u); };

/** Le même oiseau en courbes, tourné vers la droite, les pattes en (x, y). */
function oiseauFin(T, x, y, f, n, vole, saute) {
  const k = f < 0.25 ? 0.56 : f < 0.5 ? 0.74 : f < 0.78 ? 0.88 : 1, P = (l) => l.map(([a, b]) => [x + a * k, y + b * k]), c = (a, b, d, e) => bezier(...P([a, b, d, e]), 16);
  if (vole) { const h = saute ? 1 : -1; for (const s of [-1, 1]) T.trait([...c([0, -1.2], [s * 1.2, -1.2 + h * 2.2], [s * 3, -1.4 + h * 2.4], [s * 4.8, -1.2 + h * 1.2])], n); T.trait(P([[0, -1.4], [0, -0.2]]), n); return; }
  // le dos se creuse vers la queue, la gorge est ronde, le bec court
  const corps = [...c([-5.4, -5.6], [-3.4, -4.6], [-1.4, -4.8], [-0.1, -6.1]), ...c([-0.1, -6.1], [0.2, -9], [3.9, -9.1], [4.2, -6.8]), ...P([[5.8, -6.2], [4.2, -5.6]]), ...c([4.2, -5.6], [4.7, -2.6], [2.6, -1.1], [0.6, -1.2]), ...c([0.6, -1.2], [-1.9, -1.4], [-3.2, -3.2], [-4.9, -4.6]), ...P([[-5.4, -5.6]])];
  if (!saute) for (const a of [0.2, 1.9]) T.trait(P([[a, -1.4], [a, -0.1]]), n); T.cacher(corps); T.trait(corps, n); if (k > 0.7) { T.trait(c([-1.4, -4.4], [-0.4, -2.6], [1.4, -2.5], [2, -4]), n * 0.7); T.pt(x + 2.5 * k, y - 7 * k, n); }
}
function oiseau(T, x, y, f, n, vole, saute) {
  if (T.hd) { oiseauFin(T, x, y, f, n, vole, saute); return; }
  const { a, d } = vole ? (saute ? AILES_BASSES : EN_VOL)[f < 0.33 ? 0 : f < 0.7 ? 1 : 2] : OISEAUX[f < 0.25 ? 0 : f < 0.5 ? 1 : f < 0.78 ? 2 : 3], h = d.length, x0 = x - a, y0 = vole ? y - 1 : y - h;
  d.forEach((l, j) => {
    const i0 = l.search(/[#o]/), i1 = Math.max(l.lastIndexOf('#'), l.lastIndexOf('o'));
    for (let i = i0 - 1; i <= i1 + 1; i++) { const X = x0 + i, Y = y0 + j; if (X < 0 || X > 127 || Y < 0 || Y > 63) continue; if (l[i] !== '.' || i === i1) T.p[Y * 128 + X] = 0; if (l[i] === '#' && !(saute && !vole && j === h - 1)) T.pt(X, Y, n); }
  });
}

export function dessiner(T, { v, actif, notes, gamme, mesure = 1, mesures = 1, rang = notes.findIndex((q) => q.p === v[0] - 1) }, t) {
  const [step, haut, duree, force] = v, tout = 16 * mesures, place = pas(t) % tout, ici = place - 16 * (mesure - 1), libre = actif < 0;
  const degre = (n) => { const c = ((n % 12) + 12) % 12, o = Math.floor(n / 12) * gamme.length, i = gamme.indexOf(c); return i >= 0 ? o + i : o + gamme.filter((g) => g < c).length - 0.5; };
  const posee = rang >= 0, choisie = { p: step - 1, n: haut, l: duree, f: force / 127, choisie: true };
  // du plus haut au plus bas : sur un même pas, un oiseau garde sa tête devant les pattes de celui du dessus ; la choisie en dernier
  const toutes = [...notes.filter((_, i) => i !== rang).sort((a, b) => b.n - a.n), choisie], d0 = degre(haut), ds = toutes.map((q) => degre(q.n));
  // les six fils montrent les notes du motif ; si elles n'y tiennent pas, ceux qui entourent la choisie
  const bas = Math.min(...ds), cime = Math.max(...ds);
  const base = cime - Math.floor(bas) < FILS ? Math.floor(bas) - Math.floor((FILS - 1 - (Math.ceil(cime) - Math.floor(bas))) / 2) : Math.round(borne(Math.floor(bas), Math.ceil(d0) - FILS + 1, Math.floor(d0)));
  const yFil = (d, x) => HAUT + (FILS - 1 - (d - base)) * ECART + creux(x, FILS - 1 - Math.floor(d - base)), yDe = (d, x) => grille(yFil(d, x));
  // un fil, point par point : net d'un poteau à l'autre
  const fil = (d, a, b, n) => { if (T.hd) { const P = []; for (let x = a; x < b; x += 1.5) P.push([x, yFil(d, x)]); P.push([b, yFil(d, b)]); T.trait(P, typeof n === 'function' ? (_, x) => n(x) : n); return; } for (let x = a; x <= b; x++) T.pt(x, yDe(d, x), typeof n === 'function' ? n(x) : n); };

  // les poteaux, les fils ; la lecture y passe comme un courant
  for (const x of [G, D]) { T.trait([[x, HAUT - 5], [x, 60]], libre ? 7 : 4); for (let k = 0; k < FILS; k++) T.trait([[x - 1, HAUT + k * ECART], [x + 1, HAUT + k * ECART]], libre ? 11 : 6); }
  const X = ici >= 0 && ici < 16 ? xDe(ici) : -99; // la lecture est dans une autre mesure : les fils se taisent
  for (let k = 0; k < FILS; k++) fil(base + k, G + 2, D - 2, (x) => mel(actif === 1 && k + base === d0 ? 9 : libre ? 4 : 3, 12, Math.max(0, 1 - Math.abs(x - X) / 5) ** 2));
  // les quatre temps, et le pas choisi
  for (let k = 0; k < 16; k++) if (k === step - 1 || k % 4 === 0) T.pt(xDe(k), 63, k === step - 1 ? 15 : 6);
  // les ombres sur les fils, puis les oiseaux
  const vues = toutes.map((q, i) => ({ ...q, d: ds[i], x: xDe(q.p), age: (ici - q.p + tout) % tout }));
  // deux notes voisines sur le même pas : celle du dessous se fait petite ; entre deux fils, celle du dessus se pousse de côté
  for (const q of vues) { const autour = (e) => vues.some((o) => o !== q && o.p === q.p && o.d - q.d === e); q.serre = autour(1); q.pousse = !Number.isInteger(q.d) && autour(-0.5) ? (q.p > 14 ? -9 : 9) : 0; q.bas = q.serre || autour(-1); }
  for (const q of vues) {
    if (q.d < base || q.d > base + FILS - 1 || (q.choisie && !posee)) continue;
    const joue = q.age < q.l, n = q.choisie ? (libre || actif === 2 ? 15 : 9) : joue ? 11 : libre ? 8 : 5, fin = Math.min(D - 2, q.x + q.l * PAS - 4);
    fil(Math.floor(q.d), q.x - 2, fin, n);
  }
  for (const q of vues) {
    const n = q.choisie ? (posee ? 15 : 6) : q.age < 1.5 ? 12 : libre ? 8 : 5, saut = q.age < 1.2 ? grille((yDe(q.d, q.x) <= HAUT ? 1 : q.bas || q.d - base > FILS - 1.6 ? 2 : 3) * Math.sin((q.age / 1.2) * Math.PI)) : 0;
    if (q.d < base || q.d > base + FILS - 1) { T.trait([[q.x - 1, q.d < base ? 61 : HAUT - 6], [q.x + 1, q.d < base ? 61 : HAUT - 6]], n); continue; }
    const vole = !Number.isInteger(q.d); oiseau(T, q.x + q.pousse, yDe(q.d, q.x) - (Number.isInteger(q.d) ? saut : 0), q.serre ? Math.min(q.f, 0.2) : q.f, n, vole, saut > 0);
  }

  finAuCentre(T, 48, 1, nomDeNote(haut), 4, grisNombre(actif, 1));
  // le pas s'écrit avec sa mesure, 2.8 ; à côté, un point par mesure, blanc pour celle qui joue
  for (let k = 0; k < mesures && mesures > 1; k++) T.pt(1, 13 - (mesures - 1) * 1.5 + k * 3, k === Math.floor(place / 16) ? 15 : 5);
  [[0, mesures > 1 ? `${mesure}.${step}` : step], [2, duree], [3, force]].forEach(([i, m]) => { petitAuCentre(T, 16 + i * 32, 1, i === 3 ? 'VEL' : FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 9, String(m), 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle se prend pour un oiseau. Elle se hisse sur un fil, loin des autres, et sautille quand la lecture passe. */
export function cachette(T, { v, notes, mesure = 1, mesures = 1 }, t, vie) {
  if (!vie) return; const tout = 16 * mesures, ici = (pas(t) % tout) - 16 * (mesure - 1), pris = [...notes.map((q) => q.p), v[0] - 1];
  // le pas le plus loin de tous les oiseaux
  let p = 8, loin = -1; for (let k = 1; k < 15; k++) { const d = Math.min(...pris.map((q) => Math.abs(q - k))); if (d > loin) { loin = d; p = k; } }
  const x = xDe(p), y = grille(HAUT + 3 * ECART + creux(x, 3)), age = ici - p, saut = age > 0 && age < 1.2 ? 3 * Math.sin((age / 1.2) * Math.PI) : 0;
  T.fenetre(0, 0, 127, vie < 1 ? y - 1 : 63); mini(T, x, y + (1 - vie) * 16 - saut, { pose: 'assise', r: 3.4, cache: vie === 1, du: Math.sign(ici - p) * 0.3, temps: pas(t) / 4 }); T.fenetre();
}
