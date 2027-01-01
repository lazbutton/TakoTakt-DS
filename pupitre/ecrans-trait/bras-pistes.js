// LIVE : huit bras, huit pistes. Chaque bras danse quand sa piste joue, retombe au sol quand on la coupe ; en solo, un seul
// reste allumé. ARMS les fait entrer l'une après l'autre : un bras, puis deux, jusqu'à huit. S'il y a moins de huit pistes,
// les bras se répartissent, et ceux qui ne servent pas sont ses jambes.
import { arc, mel } from './toile.js';
import { auPlusGrand, finADroite, grisMot, petitAuCentre } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { frappe, niveau, pas, PISTES, secondes } from './musique.js';

const NOMS = [...PISTES.map((p) => p.nom), 'VOICE', 'PERC', 'NOISE'];
export const FICHE = {
  titre: 'LIVE · TRACKS', figure: 'la pieuvre, un bras par piste',
  molettes: [
    { nom: 'TRACK', choix: NOMS, app: 'la piste choisie', clic: 'coupe la piste, ou la rallume' },
    { nom: 'LEVEL', de: -60, a: 6, app: 'mixage.volume de la piste choisie, en dB', clic: 'revient à 0 dB' },
    { nom: 'SOLO', choix: ['OFF', 'ON'], app: 'mixage.solo de la piste choisie', clic: 'écoute cette piste seule, ou toutes' },
    { nom: 'ARMS', de: 1, a: 8, app: 'combien de pistes jouent, dans leur ordre ; les suivantes sont coupées', clic: 'toutes' },
  ],
  donnees: [
    { cle: 'noms', quoi: 'les noms des pistes, huit au plus : leur nombre dit combien de bras se tendent', quand: 'quand l’une change' },
    { cle: 'coupees', quoi: 'pour chaque piste : coupée ou non', quand: 'quand l’une change' },
    { cle: 'niveaux', quoi: 'le niveau de chaque piste (la danse des bras)', quand: 'à chaque image' },
    { cle: 'kick', quoi: 'l’âge du dernier kick (elle bat la mesure de la tête)', quand: 'à chaque coup' },
  ],
  repos: { v: [2, -3, 0, 8], noms: NOMS, coupees: [0, 0, 0, 0, 0, 1, 0, 0], t: secondes(8.6) },
  tourne: { actif: 0, v: [6, -3, 0, 8], t: secondes(24.4) },
  boucle: 32,
};
const X = 64, COU = 31, SOL = 54;
/** Où danse chaque main, de gauche à droite, et de combien elle monte ; puis les places prises, selon le nombre de pistes. */
const MAINS = [[6, 33], [12, 47], [29, 53], [48, 54], [80, 54], [99, 53], [116, 47], [122, 33]], MONTE = [10, 11, 11, 7];
const PLACES = [[], [0], [0, 7], [0, 3, 7], [0, 1, 6, 7], [0, 1, 3, 6, 7], [0, 1, 2, 5, 6, 7], [0, 1, 2, 3, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]];
const cote = (s) => (s < 4 ? [-1, 3 - s] : [1, s - 4]);
/** Un bras, en éventail : du cou, il part vers sa place, puis va chercher sa main. */
const tendu = (C, s, [x, y]) => { const [c, q] = cote(s), a = [C.x + c * (3.2 + q * 5), C.y + [13, 11, 7, 3.5][q]]; return souple([[C.x + c * 2.4, C.y], a, [mel(a[0], x, 0.55), mel(a[1], y, 0.45) + [1, 2.5, 4, 5][q]], [x, y]]); };
/** Un bras qui ne sert pas : une jambe. */
const jambe = (C, s) => { const [c, q] = cote(s), d = 5 + q * 7; return souple([[C.x + c * 2.4, C.y], [C.x + c * (3 + d * 0.45), C.y + 12], [X + c * d, SOL], [X + c * (d + 5), SOL - 1.5]]); };
/** Le niveau des huit pistes de la démonstration ; l'app donne les vrais. */
const niveaux = (t) => [0, 1, 2, 3, 4].map((i) => niveau(i, t)).concat([0.7 * Math.exp(-frappe(3, t).age / 3), Math.exp(-frappe(6, t).age / 1.6), Math.exp(-frappe(7, t).age / 1.8)]);

export function dessiner(T, { v, actif, noms, coupees }, t) {
  const [choisie, db, seul, combien] = v, nb = Math.min(8, noms.length), ici = Math.min(choisie, nb - 1), p = pas(t), nv = niveaux(t), coup = Math.exp(-frappe(0, t).age / 1.5), libre = actif < 0, P = PLACES[nb];
  const C = { x: X, y: COU + 1.6 * coup, r: 9, rot: 0.008 * Math.sin((p / 8) * 2 * Math.PI), ey: 1 - 0.05 * coup, ex: 1 + 0.04 * coup };
  for (let s = 0; s < 8; s++) if (!P.includes(s) && s > 0 && s < 7) T.trait(jambe(C, s), libre ? 9 : 5);
  P.forEach((s, i) => {
    const [c, q] = cote(s), [x, y] = MAINS[s], muette = coupees[i] || i >= combien, joue = !muette && (!seul || i === ici), vif = i === ici;
    const n = muette ? (vif ? 9 : 5) : joue ? (vif || actif === 3 ? 15 : libre ? 10 : 7) : 4, fort = joue ? nv[i] : 0;
    if (muette) { T.trait([...tendu(C, s, [x - c * 2, SOL]), [x + c * 3, SOL]], n); return; }
    // la main monte avec le niveau et se balance ; elle tient une boule, d'autant plus grosse que la piste sonne
    const m = [x + 1.8 * Math.sin(((p + i * 3) / 16) * 2 * Math.PI), y - MONTE[3 - q] * fort], r = 1.6 + 2.2 * fort, O = arc(m[0], m[1] - r, r);
    T.trait(tendu(C, s, m), n); T.cacher(O); T.trait(O, n);
  });
  const h = tete(C); T.cacher(h); T.trait(h, libre || actif === 0 ? 15 : 9);
  regard(T, C, 'ouverts', { du: (P[ici] - 3.5) * 0.7, dv: coupees[ici] || ici >= combien ? -1.5 : 0 });
  // la piste choisie, son volume ; en bas, les molettes
  auPlusGrand(T, 1, 1, noms[ici] ?? '-', 44, libre || actif === 0 ? 15 : 6);
  const dit = actif === 2 ? (seul ? 'ON' : 'OFF') : actif === 3 ? String(combien) : db <= -60 ? '-' : `${db > 0 ? '+' : ''}${db}`;
  finADroite(T, 126, 1, dit, 3, libre || actif ? 15 : 6);
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, nom, grisMot(actif, i)));
}
