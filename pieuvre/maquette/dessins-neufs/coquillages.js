// LES RÉSEAUX : des coquillages sur le sable. Un coquillage par réseau trouvé, quatre au plus ; plus le signal est fort, plus il
// est gros. Ouvert, il montre sa perle : on y entre sans clé. Fermé, il lui faut la sienne. Celui qu'on a rejoint, on l'entend :
// la mer est dedans. Tant qu'on cherche, la vague monte et se retire, et les découvre un à un.
import { arc, bezier, borne } from '../dessins/toile.js';
import { auPlusGrand, petit } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SETUP · NETWORKS', figure: 'des coquillages sur le sable',
  molettes: [{ nom: 'NETWORK', de: 1, a: 4, app: 'le réseau où est la croix', clic: 'le rejoindre' }, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'reseaux', quoi: 'les réseaux trouvés, quatre au plus : nom, force (1 à 3), ouvert (vrai : on y entre sans clé)', quand: 'à chaque recherche' },
    { cle: 'choisi', quoi: 'celui où est la croix (−1 : aucun)', quand: 'quand il change' },
    { cle: 'rejoint', quoi: 'celui qu’on a rejoint (−1 : aucun)', quand: 'quand il change' },
    { cle: 'cherche', quoi: 'vrai tant que la recherche dure', quand: 'quand elle commence et finit' },
    { cle: 'eteint', quoi: 'vrai : le Wi-Fi est coupé', quand: 'quand il change' },
  ],
  repos: { v: [1, 0, 0, 0], reseaux: [{ nom: 'TAKOTAKT', force: 3, ouvert: true }, { nom: 'STUDIO', force: 2, ouvert: false }, { nom: 'CAFE 12', force: 1, ouvert: true }], choisi: 0, rejoint: 0, cherche: false, eteint: false, t: secondes(3) },
  tourne: { choisi: 1, rejoint: -1, t: secondes(9) },
  autres: [{ cherche: true, reseaux: [{ nom: 'TAKOTAKT', force: 3, ouvert: true }, { nom: 'STUDIO', force: 2, ouvert: false }], choisi: -1, rejoint: -1, t: secondes(13) }, { eteint: true, reseaux: [], choisi: -1, rejoint: -1 }],
  boucle: 32,
};
const SABLE = 49, PLACES = [20, 49, 78, 107], RAYON = [6, 8.5, 11];

/** Ouvert : une coquille en éventail, ses côtes, et sa perle au pied. */
function eventail(T, x, r, n) {
  const cy = SABLE - r * 0.5, P = [[x - 1.8, SABLE], ...arc(x, cy, r, r * 0.8, -0.3, 0.3), [x + 1.8, SABLE], [x - 1.8, SABLE]];
  T.cacher(P); T.trait(P, n);
  for (const a of r > 8 ? [-0.21, -0.105, 0, 0.105, 0.21] : [-0.17, 0, 0.17]) { const [u, w] = arc(x, cy, r - 1.7, r * 0.8 - 1.5, a, a)[0]; T.trait([[x + (u - x) * 0.16, SABLE - 1.4], [u, w]], n * 0.55); }
  T.cacher(arc(x, SABLE + 3, 1.5)); T.rond(x, SABLE + 3, 1.5, n);
}
/** Fermé : deux valves serrées, lisses. */
function palourde(T, x, r, n) {
  const w = r * 0.95, h = r * 0.62, y = SABLE - h * 0.45, P = [...bezier([x - w, y], [x - w * 0.6, y - h * 1.15], [x + w * 0.6, y - h * 1.15], [x + w, y], 14), ...bezier([x + w, y], [x + w * 0.5, y + h * 0.75], [x - w * 0.5, y + h * 0.75], [x - w, y], 14)];
  T.cacher(P); T.trait(P, n); T.trait(bezier([x - w + 1, y], [x - w * 0.4, y - h * 0.34], [x + w * 0.4, y - h * 0.34], [x + w - 1, y], 10), n * 0.55);
}
const mer = (cherche, t) => { const p = pas(t), flux = Math.sin((p / 16) * 2 * Math.PI); return { p, flux, maree: cherche ? 4 * flux : 0.6 * flux }; };

export function dessiner(T, { reseaux, choisi, rejoint, cherche, eteint, actif }, t) {
  const { p, flux, maree } = mer(cherche, t), R = eteint ? [] : reseaux.slice(0, 4), lui = R[choisi] ?? R[rejoint];
  // le sable, puis l'eau qui va et vient
  T.trait([[0, SABLE + 0.5], [127, SABLE + 0.5]], 4, { tirets: [1, 3] });
  const eau = []; for (let x = 0; x <= 127; x += 1.5) eau.push([x, SABLE + 10 - maree + 0.9 * Math.sin(x * 0.19 + p * 0.3)]); T.trait(eau, cherche ? 9 : 5);
  R.forEach((q, i) => {
    const x = PLACES[i], r = RAYON[borne(q.force, 1, 3) - 1], la = i === rejoint, n = la || i === choisi ? 15 : 8;
    // pendant la recherche, il sort du sable quand la vague s'en va
    if (cherche && flux > 0.55 - i * 0.3) return;
    (q.ouvert ? eventail : palourde)(T, x, r, n);
    // rejoint : on entend la mer
    if (la) for (const k of [0, 1]) { const d = r + 3 + k * 3 + ((p / 4) % 1) * 3, haut = q.ouvert ? 0.8 : 0.62; T.trait(arc(x, SABLE - r * 0.5, d, d * haut, -0.085, 0.085), 13 * (1 - (d - r - 3) / 9)); }
  });
  if (lui) auPlusGrand(T, 1, 1, lui.nom, 124, 15); else auPlusGrand(T, 1, 1, 'WI-FI', 124, eteint ? 6 : 15);
  const dit = eteint ? 'OFF' : cherche ? 'SEARCHING' : !R.length ? 'NONE FOUND' : !lui ? `${R.length} FOUND` : R[rejoint] === lui ? 'JOINED' : lui.ouvert ? 'OPEN' : 'LOCKED';
  petit(T, 2, 17, dit, actif === 0 ? 15 : 7);
}

/** La pieuvre cachée : à marée basse, sa tête sort du sable au bout de la plage, là où il n'y a pas de coquillage. */
export function cachette(T, { reseaux, eteint, cherche }, t, vie) {
  if (vie <= 0 || cherche) return; const n = eteint ? 0 : Math.min(4, reseaux.length); if (n > 3) return;
  T.fenetre(0, 26, 127, SABLE); mini(T, PLACES[3] + 4, SABLE + (1 - vie) * 9, { pose: 'guette', r: 4, cache: false, du: -0.3 }); T.fenetre();
}
