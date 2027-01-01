// MIX : toutes les pistes d'un coup. Elle se tient sur la tête, comme un chandelier, et porte une boule par piste : sa hauteur
// est le volume, sa taille ce qu'on entend, sa place dans sa colonne le pano. Une piste coupée : le bras retombe.
import { arc, borne, grille, mel } from './toile.js';
import { auPlusGrand, bref, fin, finADroite, grisMot, petitAuCentre } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { frappe, niveau, pas, PISTES, secondes } from './musique.js';

const NOMS = [...PISTES.map((p) => p.nom), 'VOICE', 'PERC', 'NOISE'];
export const FICHE = {
  titre: 'MIX · ALL', figure: 'la pieuvre en chandelier',
  molettes: [
    { nom: 'TRACK', choix: NOMS, app: 'la piste choisie', clic: 'coupe la piste, ou la rallume' },
    { nom: 'VOLUME', de: -60, a: 6, app: 'mixage.volume de la piste choisie, en dB', clic: 'revient à 0 dB' },
    { nom: 'PAN', de: -100, a: 100, app: 'mixage.pano de la piste choisie', clic: 'revient au milieu' },
    { nom: 'ALL', de: -12, a: 12, app: 'tous les volumes ensemble, en dB', clic: 'revient à 0 dB' },
  ],
  donnees: [
    { cle: 'noms', quoi: 'les noms des pistes, huit au plus', quand: 'quand l’une change' },
    { cle: 'volumes', quoi: 'le volume de chaque piste, en dB', quand: 'quand l’un change' },
    { cle: 'panos', quoi: 'le pano de chaque piste, de −100 à 100', quand: 'quand l’un change' },
    { cle: 'coupees', quoi: 'pour chaque piste : coupée ou non', quand: 'quand l’une change' },
    { cle: 'niveaux', quoi: 'le niveau de chaque piste', quand: 'à chaque image' },
  ],
  repos: { v: [1, -4, 0, 0], noms: NOMS, volumes: [-9, -4, -14, -6, 0, -18, -11, -22], panos: [0, 0, -45, 30, 0, 0, 55, -70], coupees: [0, 0, 0, 0, 0, 1, 0, 0], t: secondes(8.8) },
  tourne: { actif: 1, v: [1, 4, 0, 0], t: secondes(9.2) },
  boucle: 32,
};
const X = 64, COU = 45, HAUT = 21, BAS = 42;
/** La hauteur d'un volume : comme sur un vrai fader, les dB du haut ont plus de place. */
const hauteur = (db) => mel(BAS, HAUT, db <= -60 ? 0 : borne(((db + 60) / 66) ** 2.2));
const niveaux = (t) => [0, 1, 2, 3, 4].map((i) => niveau(i, t)).concat([0.7 * Math.exp(-frappe(3, t).age / 3), Math.exp(-frappe(6, t).age / 1.6), Math.exp(-frappe(7, t).age / 1.8)]);
const dire = (n) => (n <= -60 ? '-' : `${n > 0 ? '+' : ''}${n}`);

export function dessiner(T, { v, actif, noms, volumes, panos, coupees }, t) {
  const nb = Math.min(8, noms.length), ici = Math.min(v[0], nb - 1), libre = actif < 0, nv = niveaux(t), p = pas(t), coup = Math.exp(-frappe(0, t).age / 1.5), large = nb > 6 ? 16 : nb > 4 ? 21 : 27;
  const C = { x: X, y: COU + 1.4 * coup, r: 6, rot: 0.5 + 0.008 * Math.sin((p / 8) * 2 * Math.PI), ey: 1 - 0.07 * coup, ex: 1 + 0.05 * coup };
  // la ligne du 0 dB, en pointillé
  for (let x = 4; x < 128; x += 8) T.pt(x, grille(hauteur(0)), 4);
  for (let i = 0; i < nb; i++) {
    const vif = i === ici, muette = coupees[i], db = (vif ? v[1] : volumes[i]) + v[3], pano = vif ? v[2] : panos[i], fort = muette ? 0 : nv[i];
    const x = X + (i - (nb - 1) / 2) * large + (pano / 100) * 4, dx = x - X, c = dx < 0 ? -1 : 1, n = muette ? (vif ? 9 : 5) : vif || actif === 3 ? 15 : libre ? 10 : 6;
    if (muette) { const m = X + c * Math.max(10, Math.abs(dx) * 0.8); T.trait(souple([[X + c * 1.6, C.y], [mel(X, m, 0.4), C.y - 2.5], [mel(X, m, 0.85), C.y + 3], [m, 54], [m + c * 3, 55]]), n); continue; }
    const y = hauteur(db) - 1.5 * fort; T.trait(souple([[X + c * 1.6, C.y], [X + dx * 0.4, C.y - 1 - (1 - Math.abs(dx) / 60) * 8], [X + dx * 0.9, mel(C.y, y, 0.45)], [x, y]]), n);
    const r = 2 + 2 * fort, O = arc(x, y - r, r); T.cacher(O); T.trait(O, n);
  }
  const h = tete(C); T.cacher(h); T.trait(h, libre || actif === 3 ? 15 : 9);
  regard(T, C, 'ouverts', { du: -(ici - (nb - 1) / 2) * 0.55, dv: -1 });
  // la piste choisie à gauche, la valeur à droite ; les molettes, de part et d'autre de sa tête
  fin(T, 1, 1, bref(noms[ici] ?? '-', 50), 2, libre || actif === 0 ? 15 : 6);
  const pan = v[2] ? `${v[2] < 0 ? 'L' : 'R'}${Math.abs(v[2])}` : 'C';
  finADroite(T, 126, 1, actif === 2 ? pan : actif === 3 ? dire(v[3]) : dire(v[1]), 2, libre || actif ? 15 : 6);
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, [14, 42, 86, 114][i], 59, nom, grisMot(actif, i)));
}
