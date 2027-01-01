// SOUND · TUNE : un boulier. Trois tiges, les trois oscillateurs ; sur chacune une perle. Sa hauteur est sa note : la barre du milieu, c'est
// la note jouée, un cran plus haut un demi-ton, les encoches du montant une octave. Sa taille est son niveau. On lit d'un coup l'intervalle
// qui les sépare. Quand le deuxième agit sur le premier (SYNC, FM, RING), un fil pointillé va de sa perle à l'autre.
// Repris tel quel de l'Atelier (outils/maquettes_etabli/ecrans/boulier.js) ; sur la dalle, les perles tombent sur la grille.
import { arc, borne, grille, mel } from '../../ecrans-trait/toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petit, petitAuCentre } from '../../ecrans-trait/lettres.js';
import { note, secondes } from '../../ecrans-trait/musique.js';

const MELANGES = ['MIX', 'SYNC', 'FM', 'RING'];
export const FICHE = {
  titre: 'SOUND · TUNE', figure: 'un boulier',
  molettes: [
    { nom: 'SEMI', de: -24, a: 24, app: 'osc.demi_tons', clic: 'revient à 0' }, { nom: 'FINE', de: -50, a: 50, app: 'osc.fin, en centièmes', clic: 'revient à 0' },
    { nom: 'LEVEL', de: 0, a: 100, app: 'le niveau de cet oscillateur dans le mélange', clic: 'le couper, le remettre' }, { nom: 'BLEND', choix: MELANGES, app: 'melange.mode', clic: 'revient à MIX' },
  ],
  donnees: [{ cle: 'osc', quoi: 'lequel des trois on règle', quand: 'quand il change' }, { cle: 'tous', quoi: 'les demi-tons, le fin et le niveau des trois', quand: 'quand l’un change' }, { cle: 't', quoi: 'les notes de la piste (les perles tremblent)', quand: 'message note_jouee' }],
  repos: { v: [7, 0, 60, 0], osc: 1, piste: 'BASS', tous: [[0, 0, 100], [7, 0, 60], [-12, 6, 40]], t: secondes(3) },
  tourne: { actif: 0, v: [12, 0, 60, 0], osc: 1, tous: [[0, 0, 100], [12, 0, 60], [-12, 6, 40]] },
  boucle: 32,
};
const X = [48, 64, 80], HAUT = 2, BAS = 40, MILIEU = 21, G = 37, D = 91, yDe = (demi, f = 0) => grille(MILIEU - (demi + f / 100) * (17 / 24));

export function dessiner(T, { v, actif, osc, tous, piste = 'BASS' }, t = 0) {
  const libre = actif < 0, [, , , melange] = v, lui = (k) => (k === osc ? v : tous[k] ?? [0, 0, 0]), cadre = libre ? 7 : 4, q = note(piste, t), vif = q.f * Math.exp(-q.age * 0.6);
  // le cadre, ses encoches d'octave, et la barre de la note jouée
  T.trait([[G, HAUT], [D, HAUT], [D, BAS], [G, BAS], [G, HAUT]], cadre); for (const o of [-24, -12, 12, 24]) T.trait([[G, yDe(o)], [G + 2, yDe(o)]], cadre); T.trait([[G, MILIEU], [D, MILIEU]], libre || actif === 0 ? 9 : 5);
  // d'un oscillateur à l'autre, quand l'un agit sur l'autre
  if (melange) { const [a, b] = [lui(1), lui(0)]; T.trait([[X[1], yDe(a[0], a[1])], [X[0], yDe(b[0], b[1])]], actif === 3 ? 15 : libre ? 9 : 5, { tirets: [1.5, 1.5] }); }
  X.forEach((x, k) => {
    const [demi, fin_, niveau] = lui(k), choisi = k === osc, y = yDe(demi, fin_), n = choisi ? 15 : libre ? 7 : 4, rx = grille(mel(3, 6, borne(niveau / 100))) + (T.hd ? 0.5 : 1) * vif * (niveau ? 1 : 0), perle = arc(x, y, rx, 3);
    T.trait([[x, HAUT], [x, BAS]], choisi ? (libre ? 9 : 6) : libre ? 5 : 3); T.cacher(perle); T.trait(perle, niveau ? n : n * 0.5, niveau ? {} : { tirets: [1, 1] });
    if (choisi && fin_) T.trait([[x + rx + 2, yDe(demi)], [x + rx + 4, yDe(demi)]], actif === 1 ? 15 : 7); // d'où elle s'écarte, quand elle n'est pas juste
  });
  petit(T, 1, 1, `OSC ${osc + 1}`, libre ? 7 : 4);
  const mots = [(v[0] > 0 ? '+' : '') + v[0], (v[1] > 0 ? '+' : '') + v[1], String(v[2])];
  FICHE.molettes.forEach(({ nom }, i) => { const x = 16 + i * 32; petitAuCentre(T, x, 45, nom, grisMot(actif, i)); if (i < 3) finAuCentre(T, x, 51, mots[i], 3, grisNombre(actif, i)); else fin(T, Math.round(x - (largeurFin(MELANGES[melange], 2) - 1) / 2), 53, MELANGES[melange], 2, grisNombre(actif, i)); });
}
