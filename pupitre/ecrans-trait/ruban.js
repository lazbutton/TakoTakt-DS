// LIVE : un ruban, un seul trait tendu au-dessus des quatre molettes. Au repos, il ondule à peine, avec la musique. Une
// molette tenue y prend sa part : le roulement l'enroule en boucles, le gel le casse en cristal, le hachoir le coupe en
// tirets qui sautent au tempo, l'infini le noue en huit. Lâchée, il se détend.
import { bezier, borne, grille, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, petitAuCentre } from './lettres.js';
import { mini } from './poulpe.js';
import { niveau, pas, secondes } from './musique.js';

const tenu = (nom, app) => ({ nom, de: 0, a: 100, app, clic: 'tenue enfoncée et tournée ; lâchée, revient à zéro' });
export const FICHE = {
  titre: 'LIVE · HOLD', figure: 'un ruban',
  molettes: [tenu('ROLL', 'le roulement'), tenu('FREEZE', 'le gel de la réverbe'), tenu('CHOP', 'le hachoir'), tenu('INFINITE', 'l’écho sans fin')],
  donnees: [
    { cle: 'v', quoi: 'la dose des quatre effets tenus ; zéro : lâché', quand: 'à chaque cran, et quand on lâche' },
    { cle: 'niveau', quoi: 'le niveau de la sortie (l’ondulation)', quand: 'à chaque image' },
    { cle: 't', quoi: 'la position du morceau (les boucles, les tirets)', quand: 'message position' },
  ],
  repos: { v: [0, 80, 0, 85], t: secondes(6.6) },
  tourne: { actif: 0, v: [75, 0, 55, 0], t: secondes(4.6) },
  boucle: 32,
};
const Y = 21;
/** Le cristal : les sommets de la ligne brisée, à partir du bord gauche de sa part. */
const CRISTAL = [[3, -6], [8, 6], [13, -14], [18, 13], [24, -10], [28, 5]];

export function dessiner(T, { v, actif }, t) {
  const p = pas(t), a = v.map((x) => x / 100), prise = a.map((x) => lisse(x * 6)), libre = actif < 0;
  // l'ondulation : elle suit le niveau, et se calme là où une molette tient le ruban
  const ampleur = 1.2 + 3.4 * niveau(4, t), calme = (x) => prise.reduce((k, q, i) => k * (1 - q * lisse(2.6 - Math.abs(x - 16 - i * 32) / 10)), 1);
  const onde = (x) => ampleur * calme(x) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR));
  // le gris : blanc où l'on tient, plus sombre ailleurs
  const rien = a.every((x) => !x), force = a.map((x, i) => (rien ? (libre || actif === i ? 13 : 6) : x ? (libre || actif === i ? 15 : 9) : libre ? 8 : 6));
  const gris = (_, x) => { const u = borne((x - 16) / 32, 0, 3), i = Math.min(2, Math.floor(u)); return mel(force[i], force[i + 1], lisse((u - i - 0.5) * 5 + 0.5)); };
  const droit = (x0, x1) => { const P = []; for (let x = x0; x <= x1; x += 1) P.push([x, Y + onde(x)]); return P; };
  let ligne = []; const poser = () => { if (ligne.length > 1) T.trait(ligne, gris); ligne = []; };

  // ROLL : des boucles, plus serrées à mesure qu'on tourne
  if (a[0]) {
    const n = mel(1, 3.6, a[0]), k0 = lisse(0.16 + a[0] * 2.4), ry = 13 * k0, rx = (15.5 / n) * k0;
    for (let i = 0; i <= 400; i++) { const s = i / 400, x = 32 * s, k = lisse(Math.min(s, 1 - s) * 6), w = (s * n - p / 8) * TOUR; ligne.push([x - k * rx * Math.sin(w), Y + onde(x) - k * ry * Math.cos(w)]); }
  } else ligne.push(...droit(0, 32));
  // FREEZE : il casse net, et ne bouge plus
  if (a[1]) {
    const h = 0.2 + 0.8 * a[1] ** 0.7, S = CRISTAL.map(([x, y]) => [32 + x, Y + grille(y * h)]), arete = borne(a[1] * 2.4 - 0.7) * force[1] * 0.55;
    ligne.push(...S, [64, Y + onde(64)]);
    if (arete > 2) for (const q of [[S[0], S[2], S[4]], [S[1], S[3], S[5]]]) T.trait(q, arete);
  } else ligne.push(...droit(32, 64));
  // CHOP : des tronçons qui se redressent, et celui du moment saute
  const X3 = a[3] ? 87 : 96;
  if (a[2]) {
    poser(); const n = 3 + Math.round(a[2] * 4), l = 32 / n, m = mel(l * 0.36, 5, a[2]), g = a[2] * 0.25 * TOUR, ici = (Math.floor(p) % 16) % n;
    for (let k = 0; k < n; k++) { const saut = k === ici ? 1 : 0, x = grille(64 + (k + 0.5) * l), y = Y - 3 * saut, r = m + 3 * saut * a[2], u = r * Math.cos(g), w = r * Math.sin(g); T.trait([[x - u, y + w], [x + u, y - w]], force[2] * (saut ? 1 : 0.6)); }
  } else ligne.push(...droit(64, X3));
  // INFINITE : un huit couché, où la lumière tourne sans fin
  if (a[3]) {
    const k = mel(0.4, 1, a[3]), A = 13 * k, B = 10 * k, c = 113, huit = (w) => [c + A * Math.sin(w), Y - B * Math.sin(2 * w)], z = TOUR / 8, e = huit(-z), s = huit(z), x0 = a[2] ? 96 : X3;
    ligne.push(...bezier([x0, Y + onde(x0)], [x0 + 6, Y + onde(x0)], [e[0] - 7, e[1]], e)); poser();
    const tour = Array.from({ length: 121 }, (_, i) => huit(-z + (i / 120) * TOUR));
    T.trait(tour, (u) => force[3] * mel(0.5, 1, (((u - p / 16) % 1) + 1) % 1));
    ligne.push(...bezier(s, [s[0] + 3, s[1]], [127, s[1] + 1], [130, s[1] + 3]));
  } else ligne.push(...droit(96, 128));
  poser();

  FICHE.molettes.forEach(({ nom }, i) => {
    const x = 16 + i * 32 - (i === 3 ? 1 : 0);
    petitAuCentre(T, x, 58, nom, rien ? (libre ? 7 : actif === i ? 15 : 3) : a[i] ? (libre || actif === i ? 15 : 8) : libre ? 6 : 3);
    if (a[i]) finAuCentre(T, 16 + i * 32, 42, String(v[i]), 3, libre || actif === i ? 15 : 7);
  });
}

/** La pieuvre cachée : elle tombe du ciel sur la part du ruban que personne ne tient, s'y couche, et s'endort, bercée par l'onde. */
export function cachette(T, { v }, t, vie) {
  const i = [2, 0, 1, 3].find((q) => !v[q]); if (vie <= 0 || i === undefined) return;
  // la même onde que dans `dessiner`
  const p = pas(t), prise = v.map((x) => lisse((x / 100) * 6)), calme = (x) => prise.reduce((k, q, j) => k * (1 - q * lisse(2.6 - Math.abs(x - 16 - j * 32) / 10)), 1), onde = (x) => (1.2 + 3.4 * niveau(4, t)) * calme(x) * (Math.sin((x / 64 - p / 16) * TOUR) + 0.45 * Math.sin((x / 37 + p / 8) * TOUR));
  const x = 16 + i * 32, y = Y + (onde(x - 4) + onde(x) + onde(x + 4)) / 3 - 1.4, tombe = borne(vie / 0.7);
  mini(T, x, y - 28 * (1 - tombe ** 2), { pose: vie < 0.85 ? 'debout' : 'dort', r: 4, temps: p / 8, rot: (onde(x + 4) - onde(x - 4)) * 0.012 });
}
