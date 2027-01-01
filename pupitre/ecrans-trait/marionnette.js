// LES LIENS : une marionnette à fils. Ce qui commande fait pencher la croix ; son fil, le blanc, tire le membre de ce qui est
// commandé, plus ou moins fort, dans un sens ou dans l'autre. Les mots descendent : de quoi, vers quoi, combien, comment.
import { arc, hasard, mel } from './toile.js';
import { fin, finADroite, grisMot, grisNombre, petit, petitADroite, petitAuCentre } from './lettres.js';
import { frappe, note, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const DE = ['LFO 1', 'LFO 2', 'FILT ENV', 'MOD ENV', 'VELOCITY', 'NOTE', 'WHEEL', 'TOUCH', 'RANDOM'], VERS = ['CUTOFF', 'RESO', 'PITCH', 'WAVE', 'VOLUME', 'PAN', 'WIDTH', 'DRIVE', 'DECAY', 'NOISE'], COURBES = ['LIN', 'EXPO', 'LOG'];
export const FICHE = {
  titre: 'SOUND · LINK', figure: 'une marionnette',
  molettes: [
    { nom: 'FROM', choix: DE, app: 'la source du fil', clic: 'le fil d’après' }, { nom: 'TO', choix: VERS, app: 'le réglage que vise le fil', clic: 'le fil d’avant' },
    { nom: 'AMOUNT', de: -100, a: 100, app: 'fil.quantite', clic: 'revient à 0' }, { nom: 'CURVE', choix: COURBES, app: 'fil.courbe', clic: 'le retirer' },
  ],
  donnees: [{ cle: 'source', quoi: 'la valeur du moment de la source, de −1 à 1', quand: 'message modulations' }, { cle: 'fils', quoi: 'les fils du son : source, réglage, quantité, courbe', quand: 'quand l’un change' }, { cle: 'mot', quoi: 'le nom de sa cible, si ce n’est pas une des dix', quand: 'quand elle change' }],
  repos: { v: [0, 0, 60, 0], t: secondes(3) }, tourne: { actif: 2, v: [0, 0, 100, 0], t: secondes(3) }, boucle: 32,
};
/** Ce que fait la source : de −1 à 1. */
function source(i, t) {
  const p = pas(t); if (i < 2) return Math.sin((p / (i ? 16 : 8)) * 2 * Math.PI - 0.6);
  if (i < 4) { const n = note('BASS', t); return 2 * Math.exp(-n.age * (i === 2 ? 0.7 : 0.35)) - 1; }
  if (i === 4) return 2 * note('BASS', t).f - 1; if (i === 5) return (note('ARP', t).n - 72) / 7; if (i === 6) return Math.sin(p / 6); if (i === 7) return Math.exp(-frappe(0, t).age * 0.5) * 2 - 1;
  return hasard(Math.floor(p / 2), 3) * 2 - 1;
}
/** Le coude d'un bras de deux segments de longueur `l`, plié du côté `s`. */
function coude([xa, ya], [xb, yb], l, s) { const dx = xb - xa, dy = yb - ya, d = Math.min(2 * l - 0.01, Math.hypot(dx, dy) || 1), h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)); return [(xa + xb) / 2 + (s * h * dy) / d, (ya + yb) / 2 - (s * h * dx) / d]; }

export function dessiner(T, { v, actif, mot }, t) {
  const [de, vers, q, courbe] = v, libre = actif < 0, m0 = source(de, t), g = [1, 2.2, 0.45][courbe], geste = Math.sign(m0) * Math.abs(m0) ** g * (q / 100), X = 106, tire = vers % 5, danse = (k) => 1.2 * Math.sin((pas(t) / 8) * 2 * Math.PI + k);
  // cinq fils, bien droits : les deux mains, la pointe du bonnet, les deux genoux. Celui de ce qui est commandé est blanc
  const x = [X + 14, X - 14, X, X + 7, X - 7], repos = [32, 32, 13, 45, 45], course = [12, 12, 3, 6, 6], y = repos.map((r, i) => (i === tire ? r - geste * course[i] : r - danse(i * 2))), croix = (u) => 5 + ((u - X) / 18) * m0 * 3;
  const corps = (i) => (i === tire ? 15 : libre ? 11 : 6);
  x.forEach((u, i) => T.trait([[u, croix(u)], [u, y[i]]], i === tire ? (libre ? 13 : 15) : libre ? 4 : 3));
  T.trait([[X - 18, croix(X - 18)], [X + 18, croix(X + 18)]], actif === 0 ? 15 : libre ? 12 : 6); T.trait([[X - 3, 1], [X + 3, 9]], actif === 0 ? 15 : libre ? 12 : 6);
  // le pantin : un bonnet pointu, une tête, une robe, deux bras, deux jambes
  const h = y[2], cou = [X, h + 14], robe = [cou, [X + 5, 40], [X - 5, 40], cou];
  for (const i of [3, 4]) { const c = i === 3 ? 1 : -1, pied = [x[i] + c * 1, Math.min(54, y[i] + 9)]; T.trait([[X + c * 2, 39], [x[i], y[i]], pied, [pied[0] + c * 3, pied[1]]], corps(i)); }
  T.cacher(robe); T.trait(robe, libre ? 11 : 6);
  for (const i of [0, 1]) { const c = i ? -1 : 1, epaule = [X + c, h + 16], main = [x[i], y[i]]; T.trait([epaule, coude(epaule, main, 8.5, c), main], corps(i)); T.cacher(arc(...main, 1.6)); T.rond(...main, 1.6, corps(i)); }
  T.cacher(arc(X, h + 10, 4)); T.rond(X, h + 10, 4, corps(2)); const bonnet = [[X, h], [X + 4, h + 7], [X - 4, h + 7], [X, h]]; T.cacher(bonnet); T.trait(bonnet, corps(2));
  // les mots, en escalier : de quoi, vers quoi, combien, comment
  petit(T, 1, 1, 'FROM', grisMot(actif, 0)); fin(T, 1, 8, DE[de], 2, grisNombre(actif, 0));
  petit(T, 27, 22, 'TO', grisMot(actif, 1)); fin(T, 27, 29, mot ?? VERS[vers], 2, grisNombre(actif, 1));
  petitADroite(T, 84, 43, 'AMOUNT', grisMot(actif, 2)); finADroite(T, 84, 50, (q > 0 ? '+' : '') + q, 3, grisNombre(actif, 2));
  petitAuCentre(T, 112, 59, COURBES[courbe], actif === 3 ? 15 : libre ? 11 : 4);
}

/** La pieuvre cachée : elle grimpe au fil de la main gauche, jusqu'à la croix, et se laisse redescendre d'un coup. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const [de, vers, q, courbe] = v, m0 = source(de, t), p = pas(t) % 16, geste = Math.sign(m0) * Math.abs(m0) ** [1, 2.2, 0.45][courbe] * (q / 100), main = vers % 5 === 1 ? 32 - geste * 12 : 32 - 1.2 * Math.sin((pas(t) / 8) * 2 * Math.PI + 2), bas = Math.min(38, main - 3), haut = Math.min(bas, 20);
  const y = p < 12 ? mel(bas, haut, p / 12) : mel(haut, bas, ((p - 12) / 4) ** 2); mini(T, 92, y - (1 - vie) * 40, { pose: 'monte', temps: p < 12 ? p : 0, r: 3.4, du: 0.4, dv: p < 12 ? -0.3 : 0.3 });
}
