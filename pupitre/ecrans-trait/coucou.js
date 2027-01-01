// L'HORLOGE DU MORCEAU : une pendule à coucou. À l'heure du Mac (INT), son balancier bat ; à celle d'un autre (EXT), il pend,
// et le temps lui arrive par le fil de gauche. L'aiguille est l'avance ou le retard ; ce qu'elle envoie part à droite, vers
// la prise MIDI. L'oiseau sort au premier temps.
import { arc, bezier, borne, grille, lisse, mel, sur, TOUR } from './toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'SONG · CLOCK', figure: 'une pendule à coucou',
  molettes: [
    { nom: 'CLOCK', choix: ['INT', 'EXT'], app: 'd’où vient l’horloge : du Mac, ou d’une machine branchée', clic: 'change' },
    { nom: 'SEND', choix: ['OFF', 'ON'], app: 'envoyer l’horloge', clic: 'change' },
    { nom: 'OFFSET', de: -100, a: 100, app: 'le décalage de l’horloge envoyée, en ms', clic: 'revient à 0' },
    { nom: 'OUT', choix: ['OFF', 'MIDI'], app: 'la sortie qui l’envoie', clic: 'change' },
  ],
  donnees: [{ cle: 't', quoi: 'la position du morceau', quand: 'message position' }, { cle: 'recue', quoi: 'vrai si une horloge arrive vraiment (EXT)', quand: 'quand cela change' }],
  repos: { v: [0, 1, 0, 1], recue: true, t: secondes(17.4) },
  tourne: { actif: 2, v: [0, 1, 40, 1], t: secondes(17.4) },
  boucle: 16,
};
const X = 64, FIL = 24;
export function dessiner(T, { v, actif, recue = true }, t) {
  const [ext, envoie, retard, midi] = v, p = pas(t), libre = actif < 0, part = (i, a = 15, b = 6) => (libre || actif === i ? a : b), age = (((p - retard / 107) % 16) + 16) % 16;
  const maison = libre ? 15 : 8;
  // le fil de gauche : l'heure qui arrive, une perle par croche
  if (ext) { T.trait([[0, FIL], [T.hd ? 47 : 46, FIL]], part(0, 7, 4)); if (recue) for (let k = -1; k < 4; k++) { const x = grille(k * 14 + ((p % 2) / 2) * 14); if (x >= 0 && x < 45) T.trait([[x, FIL]], part(0), { e: 2.6 }); } }
  else T.trait([[0, FIL], [14, FIL], ...bezier([14, FIL], [20, FIL], [22, FIL + 1], [23, FIL + 5])], part(0, 4, 3));
  // celui de droite, et la prise au bout
  const bout = midi ? 103 : 96; T.trait([[T.hd ? 81 : 82, FIL], [T.hd && midi ? 104 : bout, FIL], ...(midi ? [] : bezier([bout, FIL], [101, FIL], [103, FIL + 1], [104, FIL + 5]))], part(1, envoie ? 7 : 4, 4));
  if (envoie) for (let k = 0; k < 3; k++) { const x = Math.round(83 + ((((p - retard / 107) % 2) + 2) % 2) * 7 + k * 14); if (x < bout) T.trait([[x, FIL]], part(1), { e: 2.6 }); }
  T.rond(112, FIL, 8, part(3, midi ? 14 : 5, midi ? 7 : 4)); if (midi) for (const a of [-0.25, -0.125, 0, 0.125, 0.25]) { const [x, y] = sur(112, FIL + 1, 4.6, a); T.pt(x, y, part(3)); }

  // le balancier
  const b = ext ? 0 : Math.sin((p / 8) * TOUR) * 0.075, [bx, by] = [X + Math.sin(b * TOUR) * 13, 28 + Math.cos(b * TOUR) * 13];
  T.trait(T.hd ? [[X + (bx - X) * 0.46, 34], [X + (bx - X) * 0.86, 28 + (by - 28) * 0.86]] : [[X + (bx - X) * 0.5, 35], [bx, by - 2]], part(0, 11)); T.trait(arc(grille(bx), grille(by), 2), part(0, 15));
  // la maison : les murs, puis le toit qui déborde
  const m0 = T.hd ? 11.8 : 13, murs = [[47, m0], [47, 34], [81, 34], [81, m0]]; T.cacher(murs); T.trait(murs, maison); T.trait([[42, 15], [64, 1], [86, 15]], maison); T.trait([[45, 17], [42, 15]], maison); T.trait([[83, 17], [86, 15]], maison);
  // le cadran, son repère à midi, l'aiguille
  T.rond(X, 26, 6, part(2, 9, 5)); T.trait([[X, 26], sur(X, 26, 4.4, (retard / 100) * 0.25)], part(2)); T.pt(X, 26, part(2));
  for (const u of [-0.25, 0, 0.25]) { const [x, y] = sur(X, 26, 8, u); if (u) T.pt(x, y, part(2, 9, 5)); }
  // la porte ; au premier temps elle s'ouvre, l'oiseau sort et chante deux fois
  const dehors = lisse(age / 0.8) * (1 - lisse((age - 5) / 1));
  if (!T.hd || dehors < 0.3) T.trait([[60, 16], [60, 11], ...arc(X, 11, 4, 4, 0.75, 1.25), [68, 16], [60, 16]], maison * (dehors ? 0.6 : 0.8)); if (!dehors) T.trait([[X, 8], [X, 15]], maison * 0.4);
  if (dehors) {
    const k = mel(0.35, 0.85, dehors), x = X + 1 - 4 * dehors, y = 12 + dehors, P = (l) => l.map(([a, c]) => [x + a * k, y + c * k]), chante = age % 2 < 1 && age < 4;
    const O = P([[-3, -2], [-3, -3], ...bezier([-3, -4], [-3, -9], [4, -9], [4, -4]), ...bezier([4, -4], [5, -1], [8, -1], [12, -5]), ...bezier([12, -5], [12, 2], [8, 5], [3, 5]), ...bezier([3, 5], [-3, 5], [-4, 1], [-3, -2])]);
    const n = part(2, 15, 8);
    T.cacher(O); T.trait(O, n); T.pt(x + 0 * k, y - 4.5 * k, n);
    const B = chante ? [[[-3, -5], [-8, -7]], [[-3, -3], [-8, -1]]] : [[[-3, -5], [-7, -3]], [[-3, -2.5], [-7, -3]]]; if (T.hd) { const g = chante ? [[-2.8, -5.2], [-7.6, -6.6], [-3.4, -4], [-7.6, -1.2], [-3, -2.4]] : [[-2.9, -5.2], [-7.4, -3], [-3, -2.4]]; T.trait(P(g), n); } else { T.cacher(P([[-3, -5], [-8, -7], [-8, -1], [-3, -3]])); for (const l of B) T.trait(P(l), n); }
  }
  [[0, 40, 46], [1, 46, 52], [2, 46, 52], [3, 40, 46]].forEach(([i, a, c]) => { const m = FICHE.molettes[i], x = [16, 46, 82, 112][i]; petitAuCentre(T, x, a, m.nom, grisMot(actif, i)); finAuCentre(T, x, c, m.choix ? m.choix[v[i]] : (v[i] > 0 ? '+' : '') + v[i], i === 1 || i === 2 ? 2 : 3, grisNombre(actif, i)); });
}

/** La pieuvre cachée : elle a pris la place du coucou. On ne voit que ses yeux dans la porte ; au premier temps, c'est elle qui sort. */
export function cachette(T, { v }, t, vie) {
  if (!vie) return;
  const age = (((pas(t) - v[2] / 107) % 16) + 16) % 16, sort = lisse(age / 0.8) * (1 - lisse((age - 5) / 1)) * vie, toit = [[42, 15], [64, 1], [86, 15]];
  T.cacher([[48.5, 13], [64, 3], [79.5, 13], [79.5, 18], [48.5, 18]]); T.trait(toit, 15); { const m = T.hd ? 11.8 : 13; T.trait([[47, m], [47, 19]], 15); T.trait([[81, m], [81, 19]], 15); }
  if (sort < 0.3) {
    T.trait([[60, 16], [60, 11], ...arc(X, 11, 4, 4, 0.75, 1.25), [68, 16], [60, 16]], 12);
    const y = grille(mel(16, 12, vie)); if (y < 15 && age % 8 < 7.4) for (const c of [-1, 1]) T.pt(X + c * 1.6, y, 15); return; }
  const chante = age < 4 && age % 2 < 1 ? 1 : 0; mini(T, X, 18 - chante, { r: mel(2.4, 3.2, sort), rot: chante * 0.02 });
}
