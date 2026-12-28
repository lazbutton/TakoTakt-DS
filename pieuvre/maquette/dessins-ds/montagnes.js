// Fabriqué par adapter.mjs à partir de dessins/montagnes.js : ne pas modifier à la main.
// L'ENVELOPPE : des montagnes russes en bois. Chaque molette tient sa part de la piste, juste au-dessus d'elle : la montée,
// la descente, le plat, la dernière pente. À chaque note, trois wagons la parcourent, au vrai temps de l'enveloppe.
import { bezier, borne, cadre, grille, mel } from '../dessins/toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from '../dessins/lettres.js';
import { note, secondes } from '../dessins/musique.js';
import { regard, tete } from '../dessins/poulpe.js';

const temps = (nom, id) => ({ nom, de: 0, a: 10000, app: `${id} (ms, exponentiel)`, clic: 'revient à la valeur du son' });
export const FICHE = {
  titre: 'SOUND · ENV', figure: 'des montagnes russes',
  molettes: [temps('ATTACK', 'enveloppe.attaque'), temps('DECAY', 'enveloppe.declin'), { nom: 'SUSTAIN', de: 0, a: 100, app: 'enveloppe.maintien', clic: 'revient à la valeur du son' }, temps('RELEASE', 'enveloppe.relache')],
  donnees: [{ cle: 't', quoi: 'les notes de la piste, et quand elles se lâchent (les wagons)', quand: 'message note_jouee' }],
  repos: { v: [180, 700, 55, 1200], t: secondes(4.4) }, tourne: { actif: 0, v: [1500, 700, 55, 1200] }, boucle: 32,
};
const SOL = 61, CIME = 26, COL = 32;
/** De 0 à 10 s : la part de sa colonne que prend une pente. */
const part = (ms) => (borne(ms / 10000)) ** 0.34, large = (ms) => Math.round(mel(4, 30, part(ms)));
/** `c` : la courbe, de −1 (sèche) à 1 (ronde) ; 0, telle quelle. */
const pente = (xa, ya, xb, yb, c = 0) => { const m = (xb - xa) * 0.5, vers = c > 0 ? Math.min(ya, yb) : Math.max(ya, yb), k = Math.abs(c) * 0.85; return bezier([xa, ya], [xa + m, mel(ya, vers, k)], [xb - m, mel(yb, vers, k)], [xb, yb], 20); };
const ecrire = (ms) => (ms < 1000 ? [String(Math.round(ms)), ''] : [ms < 9950 ? (ms / 1000).toFixed(1) : '10', 'S']);

/** La voie : quatre morceaux, chacun dans la colonne de sa molette ; `haut(x)`, sa hauteur ; `train(t)`, où est le premier wagon : où en est la dernière note. */
function voie(v, [tenue = 0, courbe = 0] = []) {
  const [a, d, s, r] = v, plat = grille(mel(SOL - 2, CIME + 2, s / 100)), la = large(a), lt = tenue ? mel(3, 14, part(tenue)) : 0, ld = Math.min(large(d), COL - lt), lr = large(r), xs = COL, xp = 2 * COL, xr = 3 * COL;
  const P = [[[1, SOL - 1], ...pente(xs - la, SOL - 1, xs, CIME, courbe)], [[xs, CIME], ...pente(xs + lt, CIME, xs + lt + ld, plat, courbe), [xp, plat]], [[xp, plat], [xr, plat]], [...pente(xr, plat, xr + lr, SOL - 1, courbe), [126, SOL - 1]]];
  const haut = (x) => { for (const q of P) for (let i = 1; i < q.length; i++) { const [x0, y0] = q[i - 1], [x1, y1] = q[i]; if (x >= x0 && x <= x1) return x1 === x0 ? Math.min(y0, y1) : mel(y0, y1, (x - x0) / (x1 - x0)); } return SOL; };
  const train = (t) => {
    const n = note('CHORDS', t), ms = n.age * secondes(1) * 1000, tenue = n.l * secondes(1) * 1000; let x;
    if (ms < tenue) x = ms < a ? mel(xs - la, xs, ms / a) : ms < a + d ? mel(xs, xs + lt + ld, (ms - a) / d) : mel(xs + lt + ld, xr, borne((ms - a - d) / Math.max(1, tenue - a - d))); else x = mel(xr, xr + lr, borne((ms - tenue) / Math.max(1, r)));
    return x;
  };
  return { P, haut, train };
}

export function dessiner(T, { v, actif, forme, autres = [], noms, dits, tout }, t) {
  const libre = actif < 0, { P, haut, train } = voie(v, forme);
  const g = (i) => (libre || tout ? 14 : actif === i ? 15 : 6);
  // la forêt de poteaux, un tous les quatre points, et le sol
  for (let x = 4; x < 127; x += 4) { const y = Math.ceil(haut(x)) + 2, i = Math.min(3, Math.floor(x / COL)); if (y < SOL - 1) T.trait([[x, y], [x, SOL]], libre || actif === i ? 5 : 3); }
  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);
  for (const q of autres) voie(q.v, q.forme).P.forEach((l) => T.trait(l, 5, { tirets: [1, 2] }));
  P.forEach((q, i) => T.trait(q, g(i)));
  // les wagons : où en est la dernière note
  const x = train(t);
  for (const k of [2, 1, 0]) { const wx = Math.round(x - k * 5), wy = grille(haut(Math.max(1, wx))) - 3; if (wx < 2) continue; const C = cadre(wx - 1, wy - 1, 4, 3); T.cacher(cadre(wx - 2, wy - 2, 6, 4)); T.trait(C, 15 - k * 2); }
  FICHE.molettes.forEach(({ nom }, i) => {
    const x0 = [16, 48, 79, 112][i], [q, u] = dits ? [dits[i], ''] : i === 2 ? [String(v[2]), ''] : ecrire(v[i]), l = largeurFin(q, 3) + (u ? 6 : 0);
    petitAuCentre(T, x0, 0, noms?.[i] ?? nom, grisMot(actif, i));
    if (!u) finAuCentre(T, x0, 7, q, 3, grisNombre(actif, i)); else { const xg = grille(x0 - (l - 1) / 2); fin(T, xg, 7, q, 3, grisNombre(actif, i)); petit(T, xg + l - 4, 15, u, grisMot(actif, i)); }
  });
}

/** La pieuvre cachée : elle a raté le départ. Accrochée d'un bras au dernier wagon, elle flotte derrière ; à l'arrivée, elle s'assied sur le rail. */
export function cachette(T, { v, forme }, t, vie) {
  if (vie <= 0) return;
  const { haut, train } = voie(v, forme), avant = train(t), x = Math.max(16, avant - 10), arrive = Math.abs(train(t + 0.02) - avant) < 0.02 || avant < x;
  const lien = [x - 1, haut(x) - 2.5], bx = x - 5.5, pente = Math.atan2(haut(x) - haut(x - 6), 6) / (2 * Math.PI), vole = arrive ? 0 : 1, bat = 0.5 * Math.sin(t * 21) * vole;
  const C = arrive ? { x: bx, y: haut(bx) - 2.2, r: 3.2 } : { x: bx, y: Math.max(23.6, haut(bx) - 3.6) + bat, r: 3.2, rot: -0.25 + pente }, h = tete({ ...C, y: C.y - (1 - vie) * 30 });
  T.cacher(h); T.trait(h, 15); if (vie < 1) { regard(T, { ...C, y: C.y - (1 - vie) * 30 }, 'surpris'); return; }
  T.trait([[C.x + 1, C.y - 1], lien], 15); T.trait(arrive ? [[C.x - 1, C.y], [C.x - 2, haut(bx) + 2.5]] : [[C.x + 1, C.y + 1], [C.x + 2.6, C.y + 3 - bat]], 15);
  regard(T, C, arrive ? 'ouverts' : 'effort', { du: arrive ? 0.8 : 0 });
}
