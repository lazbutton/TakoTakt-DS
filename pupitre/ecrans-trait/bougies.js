// LE MÉLANGE : quatre bougies dans le noir, une par piste. La cire est le volume, la flamme le niveau du moment : elle
// danse avec le son, et se couche quand la piste se tait. Coupée, la piste est soufflée : une mèche, un fil de fumée.
// Une place sans piste n'est que l'ombre d'un bougeoir.
import { mini } from './poulpe.js';
import { TOUR, arc, bezier, borne, grille, mel } from './toile.js';
import { finAuCentre, grisMot, grisNombre, largeurPetit, petitAuCentre } from './lettres.js';
import { niveau, pas, PISTES, secondes } from './musique.js';

const volume = (n) => ({ nom: `VOLUME ${n}`, de: -60, a: 6, app: `volume de la piste ${n} (ou ${n + 4}), en dB`, clic: 'souffle la bougie (coupe la piste), la rallume' });
export const FICHE = {
  titre: 'MIX · 1-4, MIX · 5-8', figure: 'quatre bougies',
  molettes: [volume(1), volume(2), volume(3), volume(4)],
  donnees: [
    { cle: 'premiere', quoi: 'la page : 0 pour les pistes 1 à 4, 4 pour les pistes 5 à 8', quand: 'quand on change de page' },
    { cle: 'pistes', quoi: 'le nom de chaque piste du morceau, dans l’ordre (huit au plus)', quand: 'quand la liste change' },
    { cle: 'v', quoi: 'le volume des quatre pistes de la page, en dB', quand: 'quand il change' },
    { cle: 'coupees', quoi: 'les quatre pistes de la page : coupée ou non', quand: 'quand cela change' },
    { cle: 'niveaux', quoi: 'le niveau de chaque piste de la page, après son volume, de 0 à 1', quand: '25 fois par seconde' },
  ],
  repos: { v: [-4, 0, -9, 3], premiere: 0, coupees: [0, 0, 1, 0], pistes: PISTES.map((p) => p.nom), t: secondes(8.6) },
  tourne: { actif: 1, v: [-4, 5, -9, 3], t: secondes(8.6) },
  boucle: 32,
};
const TABLE = 54, CIRE = 4;
/** La hauteur de la cire : un point par décibel autour de 0, de moins en moins vers le bas. */
const hauteur = (db) => grille(mel(3, 25, ((db + 60) / 66) ** 3));

function bougeoir(T, x, n) {
  if (T.hd) { T.trait([...bezier([x - 9.4, TABLE - 2.4], [x - 8.8, TABLE - 0.4], [x - 8, TABLE], [x - 6, TABLE]), ...bezier([x + 5, TABLE], [x + 7.4, TABLE], [x + 8.4, TABLE - 0.6], [x + 9.1, TABLE - 1.4]), ...arc(x + 11, TABLE - 2.4, 2.1, 2.1, 0.67, 1.67)], n); return; }
  T.trait([[x - 9, TABLE - 2], [x - 7, TABLE], [x + 7, TABLE], [x + 8, TABLE - 1]], n); T.rond(x + 11, TABLE - 2, 2, n);
}
const tenue = (f) => borne(f * 2.2);
function flamme(T, x, y, force, p, i, n) {
  const h = 4 + 7 * force, l = 1.7 + 1.2 * force, vent = Math.sin((p / 8 + i * 0.29) * TOUR) * 0.7 + Math.sin((p / 3.2 + i * 0.41) * TOUR) * 0.3;
  const dx = vent * mel(5, 1.2, tenue(force)), bout = [x + dx, y - h * mel(0.75, 1, tenue(force))];
  T.trait([...bezier(bout, [x + dx * 0.4 - l * 0.6, y - h * 0.55], [x - l * 2, y], [x, y]), ...bezier([x, y], [x + l * 2, y], [x + dx * 0.4 + l * 0.6, y - h * 0.55], bout)], n);
}

/** Un nom de piste, coupé s'il est plus large que sa place. */
const court = (s) => { while (largeurPetit(s) > 30) s = s.slice(0, -1); return s; };

export function dessiner(T, { v, actif, premiere, coupees, pistes, niveaux }, t) {
  const p = pas(t);
  for (let i = 0; i < 4; i++) {
    const x = 16 + i * 32, rang = premiere + i, nom = pistes[rang], k = actif < 0 || actif === i ? 1 : 0.42;
    if (!nom) { T.trait([[x - 7, TABLE], [x + 7, TABLE]], 3); continue; }
    const db = v[i], coupee = coupees[i], y = TABLE - 2 - hauteur(db), force = niveaux ? niveaux[i] : borne(niveau(rang, t) * 10 ** (db / 40));
    bougeoir(T, x, (actif === i ? 13 : 8) * k);
    // la cire ; en haute définition, elle est creusée autour de la mèche, et une larme en a coulé
    const cire = (coupee ? 8 : 13) * k;
    if (T.hd) {
      const l = [4.5, 7, 3.6, 5.6][rang % 4], bas = TABLE - 0.4; T.trait([[x - CIRE, bas], [x - CIRE, y + 1.4], ...bezier([x - CIRE, y + 1.4], [x - CIRE, y], [x - 3.4, y - 0.5], [x - 2.4, y - 0.1]), ...bezier([x - 2.4, y - 0.1], [x - 1, y + 0.5], [x + 1, y + 0.5], [x + 2.4, y - 0.1]), ...bezier([x + 2.4, y - 0.1], [x + 3.4, y - 0.5], [x + CIRE, y], [x + CIRE, y + 1.4]), [x + CIRE, bas]], cire);
      if (bas - y > l + 3) T.trait([...bezier([x + 1.2, y + 1.6], [x + 1.5, y + l * 0.6], [x + 0.9, y + l], [x + 1.9, y + l + 0.5]), ...bezier([x + 1.9, y + l + 0.5], [x + 2.9, y + l], [x + 2.4, y + l * 0.6], [x + 2.7, y + 1.8])], cire * 0.5);
      T.trait(bezier([x, y + 0.3], [x - 0.2, y - 1], [x + 0.3, y - 2], [x + (coupee ? 0.6 : 0.1), y - (coupee ? 3 : 4.4)]), 9 * k);
    } else {
    T.trait([[x - CIRE, TABLE - 2], [x - CIRE, y + 1], [x - CIRE + 1, y], [x + CIRE - 1, y], [x + CIRE, y + 1], [x + CIRE, TABLE - 2]], cire);
    // la mèche ; puis la flamme, ou la fumée
    T.trait([[x, y - 1], [x, y - 2]], 9 * k);
    }
    if (!coupee) flamme(T, x, y - 3, force, p, i, 15 * k);
    else {
      const F = []; for (let s = 0; s <= 26; s += 0.5) { if (y - 4 - s < 13) break; F.push([x + Math.sin((s / 15 - p / 16) * TOUR) * Math.min(3.2, s * 0.2), y - 4 - s]); }
      T.trait(F, (u) => mel(12, 3, u) * k);
    }
    finAuCentre(T, x, 1, (db > 0 ? '+' : '') + db, 2, coupee && actif !== i ? grisMot(actif, i) : grisNombre(actif, i));
    petitAuCentre(T, x, 59, court(nom), grisMot(actif, i));
  }
}

/** Dessiner par une fenêtre : rien ne change autour, pas même ce qu'elle cache. */
function parLa(T, x0, y0, x1, y1, f) { const p = T.p.slice(); T.fenetre(x0, y0, x1, y1); f(); T.fenetre(); for (let i = 0; i < p.length; i++) { const x = i % 128, y = (i - x) / 128; if (x < x0 || x > x1 || y < y0 || y > y1) T.p[i] = p[i]; } }
/** La pieuvre cachée. Une bougie est soufflée ? C'est elle : elle est assise dessus, et la fumée lui sort de la tête. Sinon,
 *  elle se chauffe à la première. */
export function cachette(T, { v, premiere, coupees, pistes }, t, vie) {
  if (!vie) return;
  const temps = pas(t) / 4, la = [0, 1, 2, 3].filter((i) => pistes[premiere + i]), i = la.find((k) => coupees[k]);
  if (i !== undefined) { const x = 16 + i * 32, y = TABLE - 2 - hauteur(v[i]); parLa(T, 0, 11, 127, vie < 1 ? y - 1 : 63, () => mini(T, x, y - 1 + (1 - vie) * 13, { pose: 'assise', r: 3.8, temps: temps / 2, humeur: temps % 8 > 7.6 ? 'clos' : 'ouverts', du: temps % 8 < 4 ? -0.3 : 0.3 })); return; }
  if (!la.length) return; const x = 16 + la[0] * 32 + 17; parLa(T, x - 7, 11, x + 9, TABLE, () => mini(T, x, TABLE + (1 - vie) * 16, { r: 3.6, temps, du: -0.4, dv: 0.6, rot: -0.03 + 0.02 * Math.sin(temps * Math.PI) }));
}
