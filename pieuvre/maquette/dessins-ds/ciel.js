// Fabriqué par adapter.mjs à partir de dessins/ciel.js : ne pas modifier à la main.
// CHOISIR UN SON : une carte du ciel. Une famille est une constellation, un son une étoile ; on va de l'une à l'autre en
// suivant ses traits. La famille voisine se devine au bord. L'étoile choisie brille plus ou moins (son volume), et ses
// variations tournent autour d'elle. Son nom est en grand.
import { arc, borne, cadre, grille, hasard, mel, TOUR } from '../dessins/toile.js';
import { fin, grisMot, grisNombre, largeurFin, largeurPetit, petit } from '../dessins/lettres.js';
import { note, pas, secondes } from '../dessins/musique.js';
import { tete } from '../dessins/poulpe.js';

const FAMILLES = ['PADS', 'BASSES', 'KEYS', 'LEADS', 'BELLS', 'PERC', 'FX', 'TEXTURES', 'VOICES'];
export const FICHE = {
  titre: 'SOUND · PICK', figure: 'une carte du ciel',
  molettes: [
    { nom: 'FAMILY', choix: FAMILLES, app: 'la famille de la bibliothèque de sons', clic: 'revient à la famille du son gardé' },
    { nom: 'SOUND', de: 0, a: 11, app: 'le son choisi dans la famille (son rang)', clic: 'le garder sur la piste' },
    { nom: 'VARY', de: 0, a: 9, app: 'la variation du son (0 : l’original)', clic: 'revient à l’original' },
    { nom: 'LEVEL', de: -60, a: 6, app: 'le volume du son, en dB', clic: 'revient à 0 dB' },
  ],
  donnees: [
    { cle: 'familles', quoi: 'les noms des familles et le nombre de sons de chacune', quand: 'une fois, à l’ouverture' },
    { cle: 'nom', quoi: 'le nom du son choisi', quand: 'quand il change' },
    { cle: 'piste', quoi: 'le nom de la piste qui l’essaie', quand: 'quand elle change' },
    { cle: 't', quoi: 'les notes de la piste (l’étoile scintille à chacune), la position', quand: 'messages note_jouee et position' },
  ],
  repos: { v: [0, 9, 3, -6], nom: 'AMBRE', piste: 'CHORDS', sons: [12, 12, 12, 11, 10, 12, 9, 12, 10], t: secondes(8.4) },
  tourne: { actif: 1, v: [0, 5, 3, -6], nom: 'CHOEUR GRAVE' },
  boucle: 32,
};

// Une figure par famille : douze places, reliées dans l'ordre où l'on passe d'un son au suivant, et quelques traits de plus.
const CIEL = {
  PADS: [[26, 21], [33, 16], [40, 20], [37, 29], [42, 37], [58, 42], [80, 41], [104, 25], [88, 29], [80, 17], [66, 22], [56, 31], '11-4'], // un cygne
  BASSES: [[94, 13], [112, 15], [100, 25], [84, 24], [64, 16], [40, 15], [23, 24], [25, 35], [44, 41], [55, 33], [64, 41], [86, 37], '0-2 11-2'], // une baleine
  KEYS: [[42, 38], [30, 38], [23, 28], [30, 18], [42, 18], [49, 28], [64, 28], [78, 28], [83, 37], [89, 28], [95, 38], [105, 28], '0-5'], // une clé
  LEADS: [[23, 17], [42, 15], [54, 39], [28, 34], [61, 33], [68, 41], [76, 34], [83, 39], [90, 30], [96, 34], [103, 24], [109, 27], '0-3 1-3 2-4', '3-4'], // un cerf-volant
  BELLS: [[42, 38], [50, 32], [52, 22], [58, 16], [70, 16], [76, 22], [78, 32], [86, 38], [72, 38], [64, 42], [56, 38], [64, 11], '10-0 8-10 3-11 4-11', '10-11'], // une cloche
  PERC: [[70, 41], [56, 41], [40, 41], [46, 31], [52, 21], [57, 13], [63, 22], [69, 31], [75, 41], [88, 37], [95, 27], [102, 17], '', '8-9'], // un triangle et sa baguette
  FX: [[64, 28], [70, 24], [76, 29], [69, 35], [57, 35], [48, 28], [54, 19], [70, 15], [88, 19], [95, 30], [84, 40], [60, 43], ''], // une spirale
  TEXTURES: [[20, 41], [31, 35], [38, 23], [56, 15], [80, 14], [106, 20], [88, 33], [66, 39], [46, 40], [48, 30], [66, 25], [84, 21], '8-1 1-9 11-5', '8-9'], // une feuille
  VOICES: [[34, 27], [46, 19], [56, 14], [64, 18], [72, 14], [82, 19], [94, 27], [80, 38], [64, 42], [48, 38], [54, 27], [74, 27], '9-0 0-10 11-6', '9-10'], // des lèvres
};
const paires = (s) => (s || '').split(' ').filter(Boolean).map((q) => q.split('-').map(Number));
/** Ses places, ses traits, et celles qui ont une étoile quand la famille a `n` sons. */
function constellation(f, n) {
  const C = CIEL[FAMILLES[f]], P = C.slice(0, 12), sans = paires(C[13]), traits = [...P.slice(1).map((_, i) => [i, i + 1]).filter(([a]) => !sans.some((q) => q[0] === a)), ...paires(C[12])];
  return { P, traits, rang: Array.from({ length: n }, (_, i) => Math.round((i * 11) / Math.max(1, n - 1))) };
}

/** Une vraie étoile, sur la toile fine : un cœur, quatre branches qui s'éteignent, et quatre plus courtes entre elles. */
function etoile(T, x, y, r, n, d = 0) {
  T.trait([[x, y], [x + 0.01, y]], n, { e: r > 3 ? 2.6 : r ? 1.7 : 1.4 });
  for (const [l, s, k] of [[r, 0, 1], [d, 0.125, 0.7]]) if (l > 0.7) for (let i = 0; i < 4; i++) { const a = (i / 4 + s) * TOUR; for (const [u, g] of [[1, 0.32], [0.68, 0.6], [0.38, 1]]) T.trait([[x, y], [x + Math.sin(a) * l * u, y - Math.cos(a) * l * u]], n * k * g, { e: 0.55 + 0.35 * g }); }
}

export function dessiner(T, { v, actif, nom, piste, sons, famille }, t) {
  const libre = actif < 0, [f, s, vary, dB] = v.map(Math.round), N = FAMILLES.length, k = pas(t), page = Math.floor(s / 12) * 12, nb = Math.min(12, Math.max(2, sons[f] - page)), ici = Math.min(s - page, nb - 1);
  const ciel = libre ? 1 : actif < 2 ? 1 : 0.55, { P, traits, rang } = constellation(f, nb), [x, y] = P[rang[ici]];
  T.fenetre(0, 11, 127, 44);
  // les voisines, au bord
  for (const c of [-1, 1]) {
    const V = constellation((f + c + N) % N, 12), xs = V.P.map((p) => p[0]), d = c < 0 ? 6 - Math.max(...xs) : 121 - Math.min(...xs), n = actif === 0 ? 11 : 6.5 * ciel;
    for (const [a, b] of V.traits) T.trait([V.P[a], V.P[b]].map((p) => [p[0] + d, p[1]]), n * 0.62); for (const p of V.P) T.pt(p[0] + d, p[1], n + 2);
  }
  // la constellation : ses traits s'arrêtent avant ses étoiles
  for (const [i, j] of traits) { const [a, b] = [P[i], P[j]], u = 2 / Math.hypot(b[0] - a[0], b[1] - a[1]); T.trait([[mel(a[0], b[0], u), mel(a[1], b[1], u)], [mel(b[0], a[0], u), mel(b[1], a[1], u)]], (actif === 0 ? 10 : 6.5) * ciel); }
  P.forEach(([a, b], i) => {
    if (i === rang[ici]) return; if (!rang.includes(i)) { T.pt(a, b, 6.5 * ciel); return; }
    const h = hasard(i + f * 13, 5), n = (actif === 0 ? 15 : mel(9, 12, h) + 3 * Math.max(0, Math.cos((k / 16 + h) * TOUR)) ** 8) * ciel;
    if (T.hd) { etoile(T, a, b, h > 0.4 ? 1.9 : 0, n); return; }
    T.pt(a, b, n); if (h > 0.4) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(a + p, b + q, n * 0.5);
  });
  // l'étoile choisie : plus elle est forte, plus ses rayons sont longs
  const q = note(piste, t), eclat = borne((dB + 60) / 66), r = 1 + eclat ** 1.6 * 6 + 1.4 * q.f * eclat * Math.exp(-q.age * 0.9), vif = libre || actif !== 2 ? 15 : 8;
  T.cacher(arc(x, y, 3 + 3 * eclat));
  if (vary) {
    if (actif === 2) T.trait(arc(x, y, 11, 4), 5);
    for (let i = 0; i < vary; i++) { const a = (i / vary + k / 32) * TOUR; T.pt(x + 11 * Math.sin(a), y - 4 * Math.cos(a), (libre || actif === 2 ? 15 : 7) * (Math.cos(a) > 0.2 ? 0.6 : 1)); }
  }
  const R = Math.round(r), d = Math.round(eclat * 2);
  if (T.hd) etoile(T, x, y, r + 0.4, vif, eclat * 2.6); else { T.pt(x, y, vif); for (let i = 1; i <= R; i++) for (const [p, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(x + p * i, y + z * i, vif * mel(1, 0.3, (i - 1) / Math.max(1, R)) * borne(r - i + 1));
  for (let i = 1; i <= d; i++) for (const [p, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) T.pt(x + p * i, y + z * i, vif * (i === 1 ? 0.7 : 0.4)); }
  T.fenetre();
  // en haut, la légende ; en bas, le nom
  const fam = famille ?? FAMILLES[f], l = largeurPetit(fam) + 6, x0 = Math.max(1, grille(16 - l / 2)); petit(T, x0 + 3, 3, fam, grisMot(actif, 0));
  const cote = (cx, mot, val, i) => { const a = largeurPetit(mot), w = a + 4 + largeurFin(val, 2), X = Math.min(127 - w, grille(cx - w / 2)); petit(T, X, 3, mot, grisMot(actif, i)); fin(T, X + a + 4, 1, val, 2, grisNombre(actif, i)); };
  
  const g = largeurFin(nom, 4) <= 100 ? 4 : 3, w = largeurFin(nom, g); fin(T, Math.min(Math.max(1, grille(48 - w / 2)), 127 - w), 62 - 4 * g, nom, g, grisNombre(actif, 1));
}

/** La pieuvre cachée : une constellation de plus, à sa forme. Ses étoiles s'allument l'une après l'autre, puis elle cligne. */
const PLACES = { PADS: [110, 43], BASSES: [44, 34], KEYS: [66, 24], LEADS: [84, 26], BELLS: [20, 36], PERC: [24, 32], FX: [24, 34], TEXTURES: [110, 42], VOICES: [20, 42] };
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return; const [x, y] = PLACES[FAMILLES[Math.round(v[0])]], C = { x, y: y - 4, r: 4.2 }, H = tete(C), k = pas(t) / 4, n = H.length - 1;
  const S = [[x - 6, y - 1], [x - 2.5, y], ...[0, 0.2, 0.36, 0.5, 0.64, 0.8, 1].map((q) => H[Math.round(q * n)]), [x + 2.5, y], [x + 6, y - 1]].map((p) => p.map(grille)), m = vie * S.length;
  T.fenetre(0, 11, 127, 44);
  for (let i = 1; i < S.length; i++) if (m >= i + 1) T.trait([S[i - 1], S[i]], 7);
  S.forEach((p, i) => { if (m > i) T.pt(...p, 11 + 4 * Math.max(0, Math.cos((k / 2 - i / S.length) * TOUR)) ** 4); });
  if (vie > 0.9) for (const c of [-1, 1]) T.pt(x + c * 2, y - 9, k % 4 > 3.7 ? 4 : 15);
  T.fenetre();
}
