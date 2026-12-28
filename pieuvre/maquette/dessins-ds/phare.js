// Fabriqué par adapter.mjs à partir de dessins/phare.js : ne pas modifier à la main.
// LA PLACE D'UNE PISTE : un phare, la nuit. Son faisceau se pose sur l'eau, là où est le son : à gauche, à droite, ou
// devant nous ; la largeur agrandit sa tache ; l'écho la prolonge en éclats, de plus en plus courts et faibles ; la
// réverbe est un halo de brume autour de la lanterne. Il brille à chaque note. En haut, le nom de la piste, et la valeur
// qu'on tourne.
import { mini } from '../dessins/poulpe.js';
import { arc, borne, grille, mel, TOUR } from '../dessins/toile.js';
import { fin, finADroite, grisMot, largeurFin, largeurPetit, petit, petitAuCentre } from '../dessins/lettres.js';
import { niveau, pas, PISTES, secondes } from '../dessins/musique.js';

export const FICHE = {
  titre: 'MIX · SPACE', figure: 'un phare, la nuit',
  molettes: [
    { nom: 'PAN', de: -100, a: 100, app: 'panoramique de la piste choisie', clic: 'revient au milieu' },
    { nom: 'WIDTH', de: 0, a: 200, app: 'largeur de la piste choisie', clic: 'revient à 100' },
    { nom: 'ECHO', de: 0, a: 100, app: 'départ de la piste vers l’écho', clic: 'revient à 0' },
    { nom: 'REVERB', de: 0, a: 100, app: 'départ de la piste vers la réverbe', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' },
    { cle: 'force', quoi: 'son niveau, de 0 à 1 (la lanterne brille)', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (les éclats avancent au temps)', quand: 'message position' },
  ],
  repos: { v: [46, 100, 55, 40], piste: 'BASS', t: secondes(16.7) },
  tourne: { actif: 0, v: [-62, 100, 55, 40], t: secondes(16.7) },
  boucle: 32,
};
const X = 64, Y = 14, PIED = 29, HORIZON = 25;
/** Les deux points où les bords du faisceau touchent sa tache. */
function bords([cx, cy, rx, ry]) {
  const p = (X - cx) / rx, q = (Y - cy) / ry, vers = Math.atan2(q, p), o = Math.acos(Math.min(1, 1 / Math.hypot(p, q)));
  return [vers - o, vers + o].map((k) => [cx + rx * Math.cos(k), cy + ry * Math.sin(k)]);
}
/** Le nom, aussi grand qu'il tient dans le ciel à gauche. */
function ecrireNom(T, nom, n) {
  for (const r of [3, 2]) if (largeurFin(nom, r, 2) <= 44) { fin(T, 1, 1, nom, r, n, 2); return; }
  let s = nom; while (largeurPetit(s) > 44) s = s.slice(0, -1); petit(T, 1, 1, s, n);
}

export function dessiner(T, { v, actif, piste, force, dit }, t) {
  const libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.42), feu = force ?? niveau(PISTES.findIndex((p) => p.nom === piste), t);
  const [pan, large, echo, reverbe] = v, a = (pan / 100) * 0.235 * TOUR, sx = Math.sin(a), sy = Math.cos(a), R = 19 * (large / 200) ** 0.8;
  // la tache de lumière, sur l'eau : au milieu, elle vient vers nous, plus près et plus grande, bien au large de la tour
  const pres = sy ** 6, cx = X + 29 * sx, cy = grille(PIED + 3 + 8 * sy + pres), rx = R * (1 + 0.45 * pres), ry = Math.min(grille(6 - pres), grille(rx * 0.3)), ici = [cx, cy, Math.max(0.01, rx), Math.max(0.01, ry)];

  // la réverbe : un halo dans la brume ; puis l'horizon
  const m = (reverbe / 100) * 4;
  for (let k = 0; k < Math.ceil(m); k++) T.trait(arc(X, Y, 10 + k * 3, 10 + k * 3, -0.32, 0.32), mel(9, 4, k / 3) * borne(m - k) * part(3));
  T.trait([[0, HORIZON], [127, HORIZON]], libre ? 5 : 3);
  // la tour ; la lumière vient vers nous : elle passe devant, et la tour s'efface derrière elle, d'autant plus qu'elle est de face
  const bois = libre ? 12 : 6, fut = Math.max(3, bois * mel(1, 0.35, borne(sy * sy * 1.15))), tour = (n) => { T.trait([[X - 5, 19], [X + 5, 19]], n); const h = T.hd ? 19.8 : 21; T.trait([[X - 3, h], [X - 3, PIED], [X + 3, PIED], [X + 3, h]], fut); if (T.hd) T.trait([[X - 7, PIED + 1.6], [X - 4.6, PIED], [X - 3, PIED]], fut), T.trait([[X + 7, PIED + 1.6], [X + 4.6, PIED], [X + 3, PIED]], fut); };
  T.cacher(T.hd ? [[X - 3, 19], [X + 3, 19], [X + 3, PIED], [X - 3, PIED]] : [[X - 5, 19], [X + 5, 19], [X + 4, PIED], [X - 4, PIED]]); tour(bois);
  // le faisceau : ses deux bords, sa tache
  const n = actif === 0 || actif === 1 ? 15 : mel(10, 15, feu) * part(0), B = bords(ici);
  T.cacher([[X, Y], ...B]); T.cacher(arc(...ici)); tour(bois * 0.35); for (const b of B) T.trait([[X, Y], b], (u) => n * mel(1, mel(0.3, 0.9, u), pres)); T.trait(arc(...ici), n);
  // l'écho : des éclats sur l'eau, au-delà, de plus en plus courts et faibles ; la lumière y court à chaque temps.
  // De face, ils se décalent d'un côté puis de l'autre, comme un reflet
  const e = echo / 100, court = (pas(t) % 4) / 4 * 6, haut = cy + ry + 3;
  for (let k = 0; k < Math.ceil(e * 5); k++) {
    const l = Math.max(0.5, mel(Math.min(R * 0.6, 8), rx * 0.56, pres) * 0.78 ** k), x = cx + sx * (R * 0.55 + 2 + k * 5) + pres * Math.min(1, R / 8) * [-4, 5, -3, 4, -1][k], y = haut + k * Math.min(3, T.hd ? (57 - haut) / 4 : Math.floor((57 - haut) / 4)), g = 14 * mel(0.62, 0.86, e) ** k * borne(e * 5 - k) * mel(0.6, 1.1, Math.exp(-((court - k) ** 2))) * part(2);
    T.trait([[x - l, y], [x + l, y]], g);
  }

  // la lanterne, d'où part la lumière
  const f = T.hd ? 0.9 : 0; T.cacher([[X - 3, 18 + f], [X - 4, 10], [X, 6], [X + 4, 10], [X + 3, 18 + f]]);
  for (const k of [-1, 1]) T.trait([[X + k * 3, 11 - f], [X + k * 3, 18 + f]], bois); if (T.hd) T.trait([[X, 6], [X, 4.6]], bois);
  T.trait([[X - 4, 10], [X, 6], [X + 4, 10], [X - 4, 10]], bois); T.trait([[X, 13], [X, 15]], mel(7, 15, feu));

  ecrireNom(T, piste, libre ? 15 : 6);
  if (!libre) finADroite(T, 126, 1, dit !== undefined ? dit : actif ? String(v[actif]) : pan ? `${pan < 0 ? 'L' : 'R'} ${Math.abs(pan)}` : 'C', 3, 15);
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée : elle se baigne dans la lumière, et la suit partout où PAN l'emmène. */
export function cachette(T, { v }, t, vie) {
  if (!vie) return;
  const a = (v[0] / 100) * 0.235 * TOUR, x = X + 29 * Math.sin(a), y = grille(PIED + 3 + 8 * Math.cos(a) + Math.cos(a) ** 6), temps = pas(t) / 4, flotte = Math.sin(temps * Math.PI / 2) * 0.8;
  parLa(T, 0, 0, 127, y, () => mini(T, x, y + flotte + (1 - vie) * 10, { pose: 'guette', r: 4.4, du: Math.sin(temps * Math.PI / 4) * 0.4 }));
  const r = 6 + (temps % 2) * 2; for (const c of [-1, 1]) T.trait([[x + c * r, y + 1], [x + c * (r + 3), y + 1]], 11 * vie * (1 - (temps % 2) / 2.4));
}
