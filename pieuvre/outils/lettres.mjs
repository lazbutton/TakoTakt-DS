// Les lettres en images : source/trait/lettres_images.c, d'après celles des dessins (`maquette/dessins/lettres.js`), jamais redessinées.
//   node lettres.mjs             les refait (et dit ce qu'elles pèsent)
//   node lettres.mjs --verifier  échoue si le fichier n'est plus celui que l'outil écrit
//
// Une image ne garde pas une clarté mais une DISTANCE : de combien le point est dans le trait, au plus épais (le gris 15). Un gris plus
// sombre est un trait plus mince : la DS n'a qu'à retirer la différence. Une seule image par lettre et par taille sert donc à tous les
// gris, à toutes les teintes, exactement comme si on la traçait. Seize niveaux, de rien à UNITE.
//
// Une image, en mots de seize bits : `haut` << 8 | `gauche` (octets signés : de combien elle déborde de sa case), sa hauteur << 8 | sa largeur,
// puis ses morceaux, jusqu'à un mot nul : trois pixels chacun. Bit 15 : c'est la rangée suivante ; bits 12 à 14 : les pixels à sauter ; puis
// les trois niveaux, quatre bits chacun. Un tiers de moins à lire que des longueurs et des octets, et la DS n'y fait qu'un aller.
import { fin, largeurFin, largeurPetit, petit } from '../maquette/dessins/lettres.js';
import { ecrireOuVerifier } from './ecrire.mjs';

const UNITE = 1.3;                                   // ce que vaut le niveau 15 : un trait plein, et la place d'amincir
const EPAIS = 0.84;                                  // l'épaisseur d'un trait au gris 15 (`epaisseur` de toile-hd.js)
/** Les signes, dans l'ordre de `lettres.c` : de l'espace à « _ », puis ceux qui ne sont pas dans l'ASCII des capitales. */
const SIGNES = [...Array.from({ length: 64 }, (_, i) => String.fromCharCode(32 + i)), 'm', '×', '∞', '·'];
const SANS = new Set([...'"$*;=@[\\]^_']);           // `reduire` les a déjà remplacés
/** Les tailles. `r` : 0 pour les petites capitales. `z` : pixels par point. `dx`, `dy` : où tombe le coin de la case, en pixels.
 *  `phases` : à combien de places dans un pixel une lettre peut commencer (à 1,5 pixel par point, une sur deux tombe au milieu). */
const TAILLES = [
  { nom: 'MOT_7', r: 0, z: 1.5, gras: 1.12, d: -0.25, phases: 2 },
  { nom: 'MOT_10', r: 0, z: 2, gras: 1.12, d: 0, phases: 1 },
  { nom: 'FIN_9', r: 2, z: 1, gras: 1.12, d: 0, phases: 1 },
  { nom: 'FIN_18', r: 2, z: 2, gras: 1.12, d: 0, phases: 1 },
  { nom: 'DESSIN_MOT', r: 0, z: 1.9375, gras: 1.12, d: 0, phases: 1 },
  { nom: 'DESSIN_FIN_2', r: 2, z: 1.9375, gras: 1.12, d: 0, phases: 1 },
  { nom: 'DESSIN_FIN_3', r: 3, z: 1.9375, gras: 1.12, d: 0, phases: 1 },
  { nom: 'DESSIN_FIN_4', r: 4, z: 1.9375, gras: 1.12, d: 0, phases: 1 },
];

/** Les traits d'un signe, en points, tels que lettres.js les demanderait à la toile ; leur épaisseur. */
function traits(c, r) {
  const Q = [], T = { hd: true, textes: [], sansTexte: false, trait(P, n, { e = 1 } = {}) { Q.push({ P: P.map(([x, y]) => [x + 0.5, y + 0.5]), e }); } };
  if (r) fin(T, 0, 0, c, r, 15); else petit(T, 0, 0, c, 15);
  return Q;
}
const largeur = (c, r) => (r ? largeurFin(c, r) : largeurPetit(c));
const distance = (x, y, [a, b], [c, d]) => { const u = c - a, v = d - b, l = u * u + v * v, t = l ? Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / l)) : 0; return Math.hypot(x - a - t * u, y - b - t * v); };

/** L'image d'un signe, en mots. */
function image(c, { r, z, gras, d }, phase) {
  const Q = traits(c, r), G = -3, l = Math.ceil(largeur(c, r) * z) + 7, h = Math.ceil((r ? 4 * r + 1 : 5) * z) + 7, R = [];
  for (let y = 0; y < h; y++) {
    const L = []; for (let x = 0; x < l; x++) {
      const X = (x + G + 0.5 - d - phase) / z, Y = (y + G + 0.5 - d) / z; let k = 0;
      for (const { P, e } of Q) { const m = (EPAIS * e * gras) / 2; for (let i = Math.min(1, P.length - 1); i < P.length; i++) k = Math.max(k, (m - distance(X, Y, P[Math.max(0, i - 1)], P[i])) * z + 0.5); }
      L.push(Math.min(15, Math.round((k / UNITE) * 15)));
    }
    R.push(L);
  }
  while (R.length && !R[0].some(Boolean)) { R.shift(); R.haut = (R.haut ?? G) + 1; }
  while (R.length && !R.at(-1).some(Boolean)) R.pop();
  if (!R.length) return [];
  let g = l, large = 0; for (const L of R) g = Math.min(g, L.findIndex(Boolean) < 0 ? l : L.findIndex(Boolean));
  const O = [];
  for (const [y, brute] of R.entries()) {
    const L = brute.slice(g); let ici = 0, neuve = y > 0;
    const morceau = (saut, a = 0, b = 0, c = 0) => { O.push((neuve ? 0x8000 : 0) | saut << 12 | a << 8 | b << 4 | c); neuve = false; ici += saut + 3; large = Math.max(large, ici); };
    for (let x = 0; ; x = ici) {
      while (x < L.length && !L[x]) x++;
      if (x >= L.length) break;
      while (x - ici > 7) morceau(Math.min(7, x - ici - 3));      // (un mot à vide en passe trois de plus)
      morceau(x - ici, L[x], L[x + 1] ?? 0, L[x + 2] ?? 0);
    }
    if (neuve) morceau(0);                           // une rangée vide
  }
  return [((R.haut ?? G) & 255) << 8 | ((g + G) & 255), R.length << 8 | large, ...O, 0];
}

const D = [], blocs = []; let total = 0, bilan = '';
for (const T of TAILLES) {
  const debut = D.length, I = [];
  for (let p = 0; p < T.phases; p++) for (const c of SIGNES) { if (c === ' ' || SANS.has(c) || (c === 'm' && !T.r)) { I.push(0xffff); continue; } I.push(D.length); D.push(...image(c, T, p / T.phases)); }
  // l'épaisseur d'un trait perdue par 1/16 de gris, en 1/65536 de niveau
  const e = T.r ? 1 : 0.94, perd = Math.round(((EPAIS - 0.56) / 240) * e * (T.gras / 2) * T.z * (15 / UNITE) * 65536);
  blocs.push({ T, I, W: SIGNES.map((c) => (SANS.has(c) || (c === 'm' && !T.r) ? 0 : largeur(c, T.r))), perd });
  const o = (D.length - debut) * 2 + I.length * 2 + SIGNES.length; total += o; bilan += `${T.nom} : ${(D.length - debut) * 2} octets d'images, ${o} en tout\n`;
}
const lignes = (A, n) => { let s = ''; for (let i = 0; i < A.length; i += n) s += `    ${A.slice(i, i + n).join(',')},\n`; return s; };
let c = `// Fabriqué par outils/lettres.mjs d'après maquette/dessins/lettres.js : ne pas modifier à la main.\n#include "lettres_images.h"\n\nstatic const uint16_t D[${D.length}] = {\n${lignes(D, 24)}};\n`;
for (const { T, I, W } of blocs) c += `static const uint16_t I_${T.nom}[${I.length}] = {\n${lignes(I, 24)}};\nstatic const uint8_t W_${T.nom}[${W.length}] = {\n${lignes(W, 34)}};\n`;
c += `const jeu_lettres_t LETTRES[${blocs.length}] = {\n${blocs.map(({ T, perd }) => `    { D, I_${T.nom}, W_${T.nom}, ${perd}, ${T.r}, ${T.z * 16}, ${T.phases} },`).join('\n')}\n};\n`;
c += `// Le niveau 15 d'une image, en 1/4096 de trait plein par niveau\nconst uint16_t LETTRES_NIVEAU = ${Math.round((UNITE / 15) * 4096)};\n`;
ecrireOuVerifier(new URL('../source/trait/lettres_images.c', import.meta.url).pathname, c);
if (!process.argv.includes('--verifier')) console.log(`${bilan}${total} octets`);
