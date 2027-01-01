// UN PLUGIN : sa fiche dans la prise. Le courant descend le câble ; quatre perles y sont ses quatre premiers réglages, et
// le câble passe à leur hauteur. Son nom et les leurs, c'est lui qui les donne.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, largeurPetit, petit } from './lettres.js';
import { niveau, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const reglage = (i) => ({ nom: `PARAM ${i + 1}`, de: 0, a: 100, app: `le réglage ${i + 1} du plugin ; son nom vient de lui`, clic: 'revient à sa valeur de départ' }), BOUCLE = 32;
export const FICHE = {
  titre: 'PLUGIN', figure: 'une fiche et sa prise', molettes: [0, 1, 2, 3].map(reglage),
  donnees: [
    { cle: 'nom', quoi: 'le nom du plugin, dix lettres au plus', quand: 'quand on ouvre sa page' }, { cle: 'noms', quoi: 'ceux de ses quatre premiers réglages, dix lettres au plus ; vide s’il en a moins', quand: 'avec lui' },
    { cle: 'v', quoi: 'leurs valeurs, de 0 à 100', quand: 'quand elles changent' }, { cle: 'fort', quoi: 'son niveau de sortie, de 0 à 1', quand: '25 fois par seconde' }, { cle: 'depuis', quoi: 'l’instant où l’on a ouvert sa page', quand: 'avec lui' },
  ],
  repos: { v: [64, 30, 82, 45], nom: 'ECHOBOY', noms: ['ECHO TIME', 'FEEDBACK', 'SATURATION', 'MIX'], film: 1, t: secondes(12.6) },
  tourne: { actif: 2, v: [64, 30, 100, 45], t: secondes(12.6) }, boucle: BOUCLE,
};
const PX = 120, hauteur = (v) => grille(mel(37, 20, v / 100));
const court = (s, l, mesure) => { while (mesure(s) > l) s = s.slice(0, -1); return s; };
export function dessiner(T, { v, actif, nom, noms, fort, depuis = 0, film }, t) {
  let p = pas(t - depuis); if (film) p = ((p % BOUCLE) + BOUCLE) % BOUCLE;
  const libre = actif < 0, dedans = lisse((p - 1.5) / 1.2) * (film ? 1 - lisse((p - 30) / 1.2) : 1), tire = grille(mel(7, 0, dedans)), sous = dedans > 0.95, n = libre ? 1 : 0.6;
  // la prise, au plafond ; la fiche dessous, ses deux broches
  T.trait([[PX - 7, 0], [PX - 7, 4], [PX + 7, 4], [PX + 7, 0]], 13 * n);
  const y = 4 + tire; if (tire) for (const s of [-3, 3]) T.trait([[PX + s, y], [PX + s, Math.max(5, y - 4)]], 15 * n);
  T.trait([[PX - 5, y], [PX + 5, y], [PX + 5, y + 4], ...bezier([PX + 5, y + 4], [PX + 5, y + 8], [PX + 1, y + 7], [PX + 1, y + 10]), [PX - 1, y + 10], ...bezier([PX - 1, y + 10], [PX - 1, y + 7], [PX - 5, y + 8], [PX - 5, y + 4]), [PX - 5, y]], 15 * n);
  if (sous && p < 4.5) for (const [a, b, c, d] of [[-10, 5, -13, 6], [-9, 8, -12, 11]]) T.trait([[PX + a, b], [PX + c, d]], 15);
  // le câble : de la fiche, il descend, passe par les quatre perles et sort à gauche
  const Q = [[-10, 32], ...v.map((q, i) => [16 + i * 32, hauteur(noms[i] ? q : 50)])], C = [];
  for (let i = 0; i < 4; i++) { const [a, b] = Q[i], [c, d] = Q[i + 1], m = (a + c) / 2; C.push(...bezier([a, b], [m, b], [m, d], [c, d], 16)); }
  const [fx, fy] = Q[4]; C.push(...bezier([fx, fy], [fx + 9, fy], [PX, fy - 1], [PX, y + (T.hd ? 10 : 11)], 14)); C.reverse();
  const force = sous ? fort ?? niveau(1, t) : 0, tour = (p % 4) / 4;
  T.trait(C, (u) => { const d = ((u - tour) % 1 + 1) % 1, e = d > 0.5 ? 1 - d : d; return (sous ? 8 + 7 * force * Math.exp(-((e / 0.07) ** 2)) : 5) * n; });
  for (let i = 0; i < 4; i++) {
    if (!noms[i]) continue; const [x, h] = Q[i + 1], a = actif === i, R = arc(x, h, 3);
    T.cacher(R); T.trait(R, libre || a ? 15 : 7); if (sous) T.pt(x, h, libre || a ? 15 : 7);
    finAuCentre(T, x, 42, String(Math.round(v[i])), 2, grisNombre(actif, i));
    const s = court(noms[i], 58, largeurPetit), l = largeurPetit(s); petit(T, grille(borne(x - (l - 1) / 2, 1, 127 - l)), i % 2 ? 59 : 53, s, grisMot(actif, i));
  }
  fin(T, 2, 1, court(nom, 106, (s) => largeurFin(s, 3)), 3, libre ? 15 : 8);
}

/** La pieuvre cachée : le câble lui sert de branche. Haut, elle s'y pend par un bras ; bas, elle s'y assied, les jambes dans le vide.
 *  Quand le courant passe, elle sursaute. */
export function cachette(T, { v, noms }, t, vie) {
  if (!vie) return;
  const y = (hauteur(noms[1] ? v[1] : 50) + hauteur(noms[2] ? v[2] : 50)) / 2, p = pas(t), q = ((((p % 4) / 4 - 0.58) % 1) + 1) % 1, saut = q < 0.3 ? 3 * Math.sin((q / 0.3) * Math.PI) : 0;
  if (y < 30.5) { if (vie < 1) T.fenetre(0, Math.floor(y) + 1, 127, 63); mini(T, 66, y - (1 - vie) * 19, { pose: 'pend', r: 3.4, temps: p / 4, dv: -0.4 - saut * 0.2, rot: 0 }); }
  else { if (vie < 1) T.fenetre(0, 0, 127, Math.floor(y) - 1); mini(T, 64, y + (1 - vie) * 12 - saut, { pose: 'assise', r: 4, temps: p / 4, rot: 0.02, dv: saut * 0.2 }); }
  T.fenetre();
}
