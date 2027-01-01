// QUATRE RÉGLAGES SUR UN FIL : ce qu'il y a derrière un écran, et tout réglage de l'app qui n'a pas le sien. Le même câble que
// celui des plugins (`prise.js`), ses quatre perles plus ou moins hautes. Le bout du fil dit d'où ils viennent : il traverse
// l'écran (derrière un dessin), il finit à une souris (ce qu'on vient de toucher dans l'app), la pieuvre le tient (les tiens).
import { arc, bezier, borne, cadre, grille, mel } from '../../ecrans-trait/toile.js';
import { bref, fin, finAuCentre, grisMot, grisNombre, largeurFin, largeurPetit, petit, petitAuCentre } from '../../ecrans-trait/lettres.js';
import { mini } from '../../ecrans-trait/poulpe.js';
import { niveau, pas, secondes } from '../../ecrans-trait/musique.js';

const reglage = (i) => ({ nom: `PARAM ${i + 1}`, de: 0, a: 100, app: 'un réglage de l’app, par son nom (mac/contrats/reglages)', clic: 'avant, après' });
export const FICHE = {
  titre: 'BEHIND', figure: 'quatre réglages sur un fil', molettes: [0, 1, 2, 3].map(reglage),
  donnees: [
    { cle: 'nom', quoi: 'le nom de la page', quand: 'quand on l’ouvre' }, { cle: 'noms', quoi: 'celui de chaque réglage ; vide s’il en a moins', quand: 'avec elle' },
    { cle: 'v', quoi: 'leurs valeurs, telles qu’on les lit : un nombre, ou le mot d’un choix', quand: 'quand elles changent' }, { cle: 'parts', quoi: 'où chacune en est sur sa course, de 0 à 1', quand: 'avec elles' },
    { cle: 'bras', quoi: 'la piste de chacun, quand ils ne sont pas tous de la même', quand: 'avec eux' }, { cle: 'qui', quoi: 'la piste, ou le fût, dans un cadre', quand: 'quand elle change' }, { cle: 'bout', quoi: 'ce que le fil a au bout : rien, souris, pieuvre', quand: 'avec elle' }, { cle: 'piste', quoi: 'le rang de la piste (la lumière suit son niveau)', quand: 'quand elle change' },
  ],
  repos: { v: ['LP 24', '+24', '30', '70'], parts: [0.1, 0.66, 0.3, 0.7], nom: 'FILTER', noms: ['TYPE', 'ENV', 'KEY', 'VELO'], bras: null, bout: '', piste: 1, t: secondes(12.6) },
  tourne: { actif: 1, v: ['LP 24', '+40', '30', '70'], parts: [0.1, 0.78, 0.3, 0.7] }, boucle: 32,
};
const VIDE = 31;
const couper = (s, l) => { s = String(s); while (largeurPetit(s) > l && s.length > 1) s = s.slice(0, -1); return s.trim(); };
/** Une souris d'ordinateur, la tête en bas : son fil part d'entre ses deux boutons. */
function souris(T, x, y, n, clic) {
  const P = [[x - 6, y + 12], [x - 6, y + 7], ...bezier([x - 6, y + 7], [x - 6, y - 1.6], [x + 6, y - 1.6], [x + 6, y + 7], 14), [x + 6, y + 12], ...bezier([x + 6, y + 12], [x + 6, y + 18], [x - 6, y + 18], [x - 6, y + 12], 12)];
  T.cacher(P); T.trait(P, n); T.trait([[x - 6, y + 9], [x + 6, y + 9]], n * 0.55); T.trait([[x, y + 9], [x, y + 16]], n * 0.55); T.trait([[x, y + 11], [x, y + 13]], n, { e: 1.8 }); if (clic) T.trait([[x - 3, y + 12], [x - 3, y + 13]], 15, { e: 2.2 });
}
export function dessiner(T, { v, parts, actif, nom, noms, bras, bout, qui = '', piste = 1, clic = false }, t) {
  const libre = actif < 0, k = libre ? 1 : 0.6, aucun = !noms.some(Boolean), tient = bout === 'pieuvre', p = pas(t), hauteur = (q) => grille(mel(bras ? 33 : 37, bras ? 20 : 21, borne(q)));
  // le fil : il entre à gauche, passe par les quatre perles, et va à son bout
  const Q = [[-10, 31], ...noms.map((q, i) => [16 + i * 32, q ? hauteur(parts[i]) : VIDE])], C = [], [fx, fy] = Q[4];
  for (let i = 0; i < 4; i++) { const [a, b] = Q[i], [c, d] = Q[i + 1], m = (a + c) / 2; C.push(...bezier([a, b], [m, b], [m, d], [c, d], 16)); }
  if (bout === 'souris') C.push(...bezier([fx, fy], [fx + 8, fy], [120, fy - 2], [120, 17], 12)); else if (tient) C.push(...bezier([fx, fy], [fx + 9, fy], [fx + 10, 24], [fx - 1, 19], 14)); else C.push(...bezier([fx, fy], [fx + 10, fy], [fx + 12, 30], [140, 30], 10));
  const force = niveau(piste, t), tour = (p % 8) / 8; T.trait(C, (u) => { const d = Math.abs(u - tour * 1.2 + 0.1); return (7 + 8 * force * Math.exp(-((d / 0.06) ** 2))) * k; });
  if (bout === 'souris') souris(T, 120, 0, 13 * k, clic || (p % 8) < 0.6);
  if (tient) mini(T, 119, 18, { r: 4, du: -0.3, dv: libre ? -0.2 : -0.4, temps: p / 4, n: libre ? 15 : 9 });
  for (let i = 0; i < 4; i++) {
    const [x, h] = Q[i + 1], a = actif === i; if (!noms[i]) { T.rond(x, h, 1.6, libre ? 6 : 3); continue; }
    const R = arc(x, h, 3); T.cacher(R); T.trait(R, libre || a ? 15 : 7); T.pt(x, h, libre || a ? 15 : 7);
    // un nombre en grand ; un mot en petites capitales, entier s'il tient
    const mot = String(v[i]); if (/[A-Z]{2}|[A-Z]$/i.test(mot) && !/^[+-]?[\d.]+[KS]$/.test(mot)) petitAuCentre(T, x, bras ? 42 : 45, couper(mot, 31), grisNombre(actif, i)); else if (largeurFin(mot, 2) <= 30) finAuCentre(T, x, bras ? 39 : 42, mot, 2, grisNombre(actif, i)); else petitAuCentre(T, x, bras ? 42 : 45, mot, grisNombre(actif, i));
  }
  // leurs noms : sur une ligne s'ils tiennent, sinon en quinconce ; et sous chacun sa piste, quand elles diffèrent
  const longs = !bras && noms.some((s) => s && largeurPetit(s) > 31);
  noms.forEach((s, i) => { if (!s) return; const x = 16 + i * 32, q = couper(s, longs ? 58 : 31), l = largeurPetit(q); petit(T, grille(borne(x - (l - 1) / 2, 1, 127 - l)), longs ? (i % 2 ? 59 : 53) : bras ? 51 : 57, q, grisMot(actif, i)); if (bras?.[i]) petitAuCentre(T, x, 58, couper(bras[i], 31), libre ? 5 : actif === i ? 9 : 2); });
  if (aucun) { petitAuCentre(T, 64, 47, tient ? 'HOLD A KNOB, CLICK TAKO' : 'TOUCH A SETTING IN THE APP', 9); }
  if (qui && !bout) { const q = bref(qui, 36), l = largeurPetit(q) + 6; T.trait(cadre(127 - l, 1, l, 9), libre ? 7 : 4); petit(T, 130 - l, 3, q, libre ? 7 : 4); }
  const place = qui && !bout ? 116 - largeurPetit(bref(qui, 36)) : 110; fin(T, 1, largeurFin(nom, 3) <= place ? 1 : 2, nom, largeurFin(nom, 3) <= place ? 3 : 2, libre ? 15 : 8);
}
