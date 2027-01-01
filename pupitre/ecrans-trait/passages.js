// D'UNE PAGE À L'AUTRE : ce que partagent les passages (`passe-*.js`). Un passage reçoit deux images et les mélange ; il ne
// sait rien de ce qu'elles montrent. Ici, deux écrans du Pupitre servent d'exemple.
import { borne, grille, H, L, Toile } from './toile.js';
import { FICHE as F1, dessiner as d1 } from './mobile.js';
import { FICHE as F2, dessiner as d2 } from './roue.js';
import { FICHE as F3, dessiner as d3 } from './iris.js';

/** Combien dure un passage, en secondes : sept images. */
export const DUREE = 0.28;
const EXEMPLES = [[F1, d1], [F2, d2], [F3, d3]], faits = [];
/** L'image d'un écran d'exemple : 128 × 64 gris, de 0 à 15. */
export const exemple = (i) => (faits[i] ??= (() => { const fine = grille.fine, [F, d] = EXEMPLES[i], T = new Toile(); d(T, { actif: -1, ...F.repos }, F.repos.t ?? 0); grille.fine = fine; return Object.assign(Float32Array.from(T.p), { rang: i }); })());
/** La même image en haute définition, sur une toile de même taille que T. */
export function photo(T, image) { if (image.rang === undefined) return image; const c = (T.exemples ??= new Map()), k = `${image.rang}:${T.canvas?.width ?? T.z}`; if (!c.has(k)) { const [F, d] = EXEMPLES[image.rang], N = T.neuve(); d(N, { actif: -1, ...F.repos }, F.repos.t ?? 0); c.set(k, N.photo()); } return c.get(k); }
/** Pour l'aperçu : trois écrans qui se suivent, un passage toutes les 1,2 seconde. Rend ce que l'app donnera : `avant`, `apres`, `k`. */
export function tour(t) { const u = t / 1.2, n = Math.floor(u); return { avant: exemple(n % 3), apres: exemple((n + 1) % 3), k: borne(((u - n) * 1.2 - 0.5) / DUREE), rang: n }; }
/** Poser une image dans la toile, décalée de (dx, dy) ; `garde(x, y)` : ce qu'on en garde, de 0 à 1, au point de l'écran. */
export function coller(T, image, garde = () => 1, dx = 0, dy = 0) {
  if (T.hd) { T.coller(photo(T, image), garde, dx, dy); return; }
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const X = Math.round(x - dx), Y = Math.round(y - dy); if (X < 0 || Y < 0 || X >= L || Y >= H) continue; const g = garde(x, y); if (g > 0) { const i = y * L + x; T.p[i] = T.p[i] * (1 - g) + image[Y * L + X] * g; } }
}
