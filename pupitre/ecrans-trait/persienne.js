// EFFET · CHOP : une persienne de près, devant la lune. Une lame ouverte laisse passer la nuit, une lame fermée la cache :
// c'est le motif. La vitesse dit combien de lames, la profondeur combien elles se ferment. Le pas qui joue les parcourt,
// et la lune ne brille que quand le son passe.
import { mini } from './poulpe.js';
import { arc, cadre, grille, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';

/** Les seize motifs de l'effet : 1, le son passe ; 0, il est coupé. */
const MOTIFS = ['1010101010101010', '1100110011001100', '1110111011101110', '1000100010001000', '1101101011011010', '1011101110111011', '1001001010010010', '1111000011110000',
  '1011010110110101', '1100101011001010', '1110010011100100', '1000101010001010', '1101000111010001', '1010110010101100', '1111011110111010', '1001101110011011'];
const VITESSES = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'], LAMES = [4, 6, 8, 11, 12, 13], DUREE = [4, 2, 4 / 3, 1, 2 / 3, 0.5];
export const FICHE = {
  titre: 'EFFECT · CHOP', figure: 'une persienne devant la lune',
  molettes: [
    { nom: 'RATE', choix: VITESSES, app: 'vitesse de l’effet', clic: 'revient à 1/16' },
    { nom: 'PATTERN', de: 1, a: 16, app: 'motif de l’effet', clic: 'revient au premier' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'profondeur de l’effet', clic: 'revient à 100' },
    { nom: 'MIX', de: 0, a: 100, app: 'part de l’effet', clic: 'l’éteint, le rallume' },
  ],
  donnees: [
    { cle: 'motif', quoi: 'les seize pas du motif choisi : passe ou coupé', quand: 'quand il change' },
    { cle: 'v', quoi: 'les quatre réglages', quand: 'quand ils changent' },
    { cle: 't', quoi: 'la position du morceau (la lame qui joue)', quand: 'message position' },
  ],
  repos: { v: [3, 5, 100, 100], t: secondes(6) },
  tourne: { actif: 1, v: [3, 8, 100, 100], t: secondes(3) },
  boucle: 32,
};
const GAUCHE = 40, HAUT = 3, BAS = 42, LARGE = 88;

export function dessiner(T, { v, actif, motif }, t) {
  const [vitesse, rang, prof, mix] = v, libre = actif < 0, M = motif ?? MOTIFS[rang - 1], N = LAMES[vitesse], l = LARGE / N, d = prof / 100, m = mix / 100;
  const ici = Math.floor(pas(t) / DUREE[vitesse] + 1e-6), k0 = ici % N, passe = M[(ici - k0 + k0) % 16] === '1' ? 1 : 1 - d * m, k = libre ? 1 : 0.6;
  // la nuit : la lune, quelques étoiles
  const lune = mel(4, 15, passe) * k;
  T.rond(96, 23, 15, lune); T.rond(90, 18, 3, lune * 0.6);
  for (const [x, y] of [[46, 12], [58, 34], [66, 9], [72, 26], [118, 10], [122, 35], [52, 24]]) T.pt(x, y, lune);
  // les lames : de face quand elles ferment, de profil quand elles laissent passer
  for (let i = 0; i < N; i++) {
    const c = GAUCHE + (i + 0.5) * l, ferme = M[(Math.floor(ici / N) * N + i) % 16] === '0', moi = i === k0, large = ferme ? Math.max(1, grille((l - 2) * d)) : 1, x = grille(c - large / 2), n = moi ? 15 : mel(4, ferme ? 10 : 6, m) * k;
    if (large < 2) { T.trait([[x, HAUT], [x, BAS]], n); continue; }
    const P = cadre(x, HAUT, large, BAS - HAUT + 1); T.cacher(P); T.trait(P, n);
  }
  T.trait([[GAUCHE - 1, 0], [127, 0]], 8 * k);

  fin(T, 1, 1, 'CHOP', 3, libre ? 15 : 6, 2);
  const mots = [VITESSES[vitesse], String(rang), String(prof), String(mix)];
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, 47, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 55, mots[i], 2, grisNombre(actif, i)); });
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : elle va et vient derrière la persienne. Une lame fermée la cache, comme l'effet cache le son. */
export function cachette(T, { v, motif }, t, vie) {
  if (!vie) return;
  const [vitesse, rang, prof] = v, M = motif ?? MOTIFS[rang - 1], N = LAMES[vitesse], l = LARGE / N, ici = Math.floor(pas(t) / DUREE[vitesse] + 1e-6), temps = pas(t) / 4, a = (temps % 8) / 8, va = a < 0.5 ? a * 2 : 2 - a * 2, x = mel(GAUCHE - 8, mel(52, 82, va), vie);
  let g = GAUCHE; const trou = (d) => { if (d >= g && d > x - 9 && g < x + 9) parLa(T, g, HAUT, Math.min(127, d), BAS, () => mini(T, x, BAS, { pose: 'marche', r: 4.4, temps: temps * 2, du: a < 0.5 ? 0.35 : -0.35 })); };
  for (let i = 0; i < N; i++) { const ferme = M[(Math.floor(ici / N) * N + i) % 16] === '0', large = ferme ? Math.max(1, grille((l - 2) * (prof / 100))) : 1, d = grille(GAUCHE + (i + 0.5) * l - large / 2); if (T.hd && large < 2) continue; trou(d - 1); g = d + large; }
  trou(127);
}
