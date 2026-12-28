// LES PAS : un escargot. Sa coquille est le motif : seize pas par tour, un tour par mesure, du cœur vers le bord ; le
// dernier pas coule dans le corps, d'un seul trait. LENGTH l'enroule, SPEED le presse (les traits derrière lui, le sol qui
// file), SWING le fait boiter (le sol et la coquille avancent par paires), OCTAVE lui fait monter ou descendre la pente.
import { arc, bezier, borne, grille, mel, TOUR } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { NOTES, pas, secondes } from './musique.js';

const VITESSES = ['1/4', '1/8', '1/8 T', '1/16', '1/32'], PAS_PAR_PAS = [0.25, 0.5, 0.75, 1, 2]; // en pas du motif par double croche
export const FICHE = {
  titre: 'STEPS · PATTERN', figure: 'un escargot',
  molettes: [
    { nom: 'LENGTH', de: 1, a: 64, app: 'la longueur du motif, en pas', clic: 'la mesure entière suivante : 16, 32, 48, 64' },
    { nom: 'SPEED', choix: VITESSES, app: 'ce que dure un pas', clic: 'revient à 1/16' },
    { nom: 'SWING', de: 50, a: 75, app: 'le swing de la piste', clic: 'revient à 50' },
    { nom: 'OCTAVE', de: -3, a: 3, app: 'l’octave de la piste', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'notes', quoi: 'les pas joués du motif : le pas (0 à 63), la durée en pas, la force (0 à 1)', quand: 'quand le motif change' },
    { cle: 't', quoi: 'la position du morceau, d’où celle du motif', quand: 'message position' },
  ],
  repos: { v: [48, 3, 58, 0], notes: [0, 16, 32, 48].flatMap((d, m) => NOTES.BASS.filter((_, i) => m < 2 || i !== m).map(({ p, l, f }) => ({ p: p + d, l, f }))), t: secondes(40.4) },
  tourne: { actif: 3, v: [48, 3, 58, 2], t: secondes(40.4) },
  boucle: 48,
};

const CX = 64, SOL = 56, DOS = SOL - 4, PITCH = 4;

export function dessiner(T, { v, actif, notes }, t) {
  const [long, vite, swing, octave] = v, libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.42);
  const pente = octave * 0.075, c = Math.cos(pente), s = -Math.sin(pente);
  const P = ([x, y]) => [CX + (x - CX) * c - (y - SOL) * s, SOL + (x - CX) * s + (y - SOL) * c], pose = (l) => l.map(P);
  const decale = (swing - 50) / 50, avance = pas(t) * PAS_PAR_PAS[vite], ici = avance % long;

  // la coquille : le rayon au pas p ; le dernier pas est toujours en bas
  const R = 2 + (PITCH * long) / 16, cy = DOS - R, au = (p) => { const r = 2 + (PITCH * p) / 16, a = 0.5 + (long - p) / 16; return [CX + Math.sin(a * TOUR) * r, cy - Math.cos(a * TOUR) * r]; };
  const bout = (a, b) => { const n = Math.max(2, Math.ceil((b - a) * 4)); return pose(Array.from({ length: n + 1 }, (_, i) => au(mel(a, b, i / n)))); };
  T.trait(bout(0, long), 4 * (libre || actif === 0 ? 1 : 0.8));
  const g = libre || actif === 0 || actif === 2 ? 1 : 0.42;
  for (const { p, l, f } of notes) {
    if (p >= long) continue;
    const a = p + (p % 2 ? decale : 0), age = (ici - a + long) % long, joue = age < l ? 1 : Math.exp(-(age - l) * 0.9);
    T.trait(bout(a, Math.min(long, a + l - 0.5)), mel(8 + 4 * f, 15, joue) * g);
  }
  { const [x, y] = P(au(ici)); T.trait([[x, y]], 15, { e: 2.6 }); }

  // le corps : la semelle, la queue, le cou, la tête et ses cornes, que la vitesse couche
  const n = 13 * (libre ? 1 : actif === 3 || actif === 1 ? 1.15 : 0.5), q = CX - 25, tete = [CX + 24, SOL - 8], couche = vite * 1.1;
  T.trait(pose([[q, SOL], [CX + 22, SOL]]), n);
  if (T.hd) { // la queue rejoint la coquille, le cou coule dans la tête
    const j = long > 5 ? au(long - 1.7) : [CX, DOS], P0 = au(Math.max(0, long - 1.71)), d = Math.hypot(j[0] - P0[0], j[1] - P0[1]) || 1; T.trait(pose(bezier([q, SOL], [q + 9, SOL - 1], [j[0] - 8, long > 5 ? j[1] + 1.4 : DOS], j)), n);
    T.trait(pose(bezier([CX, DOS], [CX + 13, DOS], [CX + 18.6, DOS - 0.2], [CX + 20, SOL - 9])), n);
  } else { T.trait(pose(bezier([q, SOL], [q + 8, SOL - 1], [CX - 12, DOS], [CX - Math.min(8, R * 0.7), DOS])), n); T.trait(pose(bezier([CX, DOS], [CX + 14, DOS], [CX + 17, DOS - 1], [CX + 20, SOL - 9])), n); }
  T.trait(pose([...bezier([CX + 20, SOL - 9], [CX + 21, SOL - 13], [CX + 28, SOL - 13], [CX + 28, SOL - 8]), ...bezier([CX + 28, SOL - 8], [CX + 28, SOL - 4], [CX + 26, SOL], [CX + 22, SOL])]), n);
  for (const [x, h] of [[CX + 22, 18], [CX + 27, 17]]) { const b = P([x + 2 - couche, SOL - h]); T.trait([P([x, SOL - 12]), b], n); T.trait([b], n, { e: 2 }); }

  // le sol : un grain par pas, qui file sous lui ; deux par deux quand ça swingue
  const m = libre || actif === 2 ? 9 : 4;
  for (let k = -9; k <= 9; k++) { const u = (k + (k & 1 ? decale : 0)) * 5 - ((avance % 2) * 5), x = CX + u; if (Math.abs(u) > 33) continue; const [a, b] = P([x, SOL + 3]); T.pt(a, b, m); }
  // la vitesse : les traits derrière la coquille
  for (let k = 0; k < vite; k++) { const y = SOL - 18 - k * 4, l = 5 + ((k * 3 + 2) % 5) + vite, x = Math.round(Math.min(40, CX - R - 9)) - (k % 2) * 3 + grille(Math.sin((avance / 8) * TOUR + k * 2)); T.trait([[x - l, y], [x, y]], (u) => mel(1, 11, u) * part(1)); }

  const mots = [long, VITESSES[vite], swing, (octave > 0 ? '+' : '') + octave];
  FICHE.molettes.forEach(({ nom }, i) => { const x = 16 + i * 32, bas = i % 3 === 0; petitAuCentre(T, x, bas ? 42 : 1, nom, grisMot(actif, i)); finAuCentre(T, x, bas ? 49 : 8, mots[i], bas ? 3 : 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : une passagère. Elle saute sur la queue de l'escargot et s'accroche à sa coquille. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const [long, vite, , octave] = v, pente = octave * 0.075, c = Math.cos(pente), s = -Math.sin(pente), P = (x, y) => [CX + (x - CX) * c - (y - SOL) * s, SOL + (x - CX) * s + (y - SOL) * c];
  const R = 2 + (PITCH * long) / 16, u = Math.min(CX - 12, CX - R - 6.5), [x, y] = P(u, SOL - 2 - 1.6 * Math.max(0, (u - 45) / 8)), saut = 1 - vie;
  // plus il va vite, plus elle part en arrière ; à chaque pas, un cahot
  const cahot = Math.abs(Math.sin((pas(t) * PAS_PAR_PAS[Math.min(vite, 3)] * Math.PI) / 2)), C = { x: x - 8 * saut, y: y - 4.5 - cahot + 26 * saut * saut - 6 * Math.sin(saut * Math.PI), r: 3.6, rot: -0.02 - vite * 0.018 - pente / TOUR };
  const D = tete(C), [mx, my] = P(CX - R * 0.94, DOS - R * 0.75), q = vie > 0.85 ? [mx - 0.5, Math.max(my, C.y - 8)] : [C.x + 5, C.y - 4];
  T.fenetre(33, 0, 127, 63); if (vie > 0.7) T.cacher(D);
  if (T.hd) { T.fenetre(30, 0, 127, 63); const a = place(C, -3, 0), b = place(C, 3, 0); T.trait([...souple([[C.x - 5.4 - vite * 0.7, C.y + 0.8 + cahot], [C.x - 3.6, C.y + 3], [C.x - 1.7, C.y + 2.6], a], 14), ...D.slice(1, -1), ...souple([b, [b[0] + 0.7, b[1] + 2.4], [b[0] + 2, b[1] + 2.3], [b[0] + 3.4, b[1] - 1.4], q], 14)], 15); regard(T, C, 'ouverts', { du: 2 }); T.fenetre(); return; }
  T.trait([...souple([[C.x - 5 - vite * 0.7, C.y + 1 + cahot], [C.x - 3, C.y + 3.4], [C.x - 1.4, C.y + 2], [C.x - 1, C.y]], 5), ...D, ...souple([[C.x + 1, C.y], [C.x + 2, C.y + 2.6], [C.x + 3.6, C.y - 0.5], q], 5)], 15);
  regard(T, C, 'ouverts', { du: 2 }); T.fenetre();
}
