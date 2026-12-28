// Fabriqué par adapter.mjs à partir de dessins/bateau.js : ne pas modifier à la main.
// LE LFO : un bateau en papier sur les vagues. Elles ont sa forme, sa vitesse et sa hauteur ; le bateau monte, descend et
// s'incline avec elles. Sur un créneau, il saute. En grand : ce qu'il emmène.
import { borne, hasard, lisse, mel } from '../dessins/toile.js';
import { fin, finADroite, finAuCentre, grisMot, grisNombre, petit, petitADroite, petitAuCentre } from '../dessins/lettres.js';
import { frappe, pas, secondes } from '../dessins/musique.js';
import { regard, souple, tete } from '../dessins/poulpe.js';

const FORMES = ['SINE', 'TRI', 'SQUARE', 'SAW', 'DOWN', 'RANDOM', 'STAIRS'], DIVISIONS = ['8 BARS', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'], PAS = [128, 64, 32, 16, 8, 4, 2, 1, 0.5];
const VERS = ['CUTOFF', 'RESO', 'PITCH', 'WAVE', 'VOLUME', 'PAN', 'WIDTH', 'DRIVE'];
export const FICHE = {
  titre: 'SOUND · LFO', figure: 'un bateau en papier',
  molettes: [
    { nom: 'SHAPE', choix: FORMES, app: 'lfo.forme', clic: 'LFO 1, 2, 3, 4' },
    { nom: 'RATE', choix: DIVISIONS, app: 'lfo.division, ou lfo.vitesse (0.05 à 20 Hz) s’il n’est pas calé', clic: 'calé sur le tempo, ou libre' },
    { nom: 'DEPTH', de: 0, a: 100, app: 'la quantité de son premier fil', clic: 'revient à 0' },
    { nom: 'TO', choix: VERS, app: 'ce que vise son premier fil', clic: 'le retirer' },
  ],
  donnees: [{ cle: 'phase', quoi: 'où en est le LFO (0 à 1), sinon calculé d’après la position', quand: 'message modulations' }, { cle: 'lfo', quoi: 'lequel des quatre', quand: 'quand il change' }],
  repos: { v: [0, 5, 60, 0], lfo: 1, t: secondes(1.1) }, tourne: { actif: 2, v: [0, 5, 100, 0], t: secondes(1.1) }, boucle: 32,
};
const MER = 33, BATEAU = 30;
/** L'onde à la phase p : de −1 à 1. */
function onde(f, p) {
  const q = ((p % 1) + 1) % 1, k = Math.floor(p);
  return [Math.sin(q * 2 * Math.PI), q < 0.25 ? q * 4 : q < 0.75 ? 2 - q * 4 : q * 4 - 4, q < 0.5 ? 1 : -1, q * 2 - 1, 1 - q * 2, hasard(k, 5) * 2 - 1, Math.floor(q * 5) / 2 - 1, mel(hasard(k, 5), hasard(k + 1, 5), lisse(q)) * 2 - 1, 1 - 2 * (1 - q) ** 3][f];
}
export function dessiner(T, { v, actif, lfo, dits, vers: ou, autre }, t) {
  const [f, r, d, vers] = v, libre = actif < 0, h = (d / 100) * 11, long = [120, 106, 94, 82, 70, 58, 48, 40, 34][r], phase = pas(t) / PAS[r];
  const eau = (x) => MER - h * onde(f, (x - BATEAU) / long + phase), clair = (i) => (libre || actif === i ? 15 : 7);
  // une ligne d'eau plus profonde, qui bouge moins ; puis la surface
  const F = []; for (let x = 0; x <= 127; x += 2) F.push([x, MER + 11 - h * 0.25 * Math.sin(((x - BATEAU) / long + phase) * 2 * Math.PI)]); if (!autre) T.trait(F, libre ? 5 : 3, { tirets: [9, 6, pas(t) * 2] });
  // l'autre LFO, s'il mène quelque chose : son onde, en pointillé
  if (autre) { const [f2, r2, d2] = autre, l2 = [120, 106, 94, 82, 70, 58, 48, 40, 34][r2], O = []; for (let x = 0; x <= 127; x += 0.5) O.push([x, MER - (d2 / 100) * 11 * onde(f2, (x - BATEAU) / l2 + pas(t) / PAS[r2])]); T.trait(O, 5, { tirets: [1, 2] }); }
  const S = []; for (let x = 0; x <= 127; x += 0.5) S.push([x, eau(x)]); T.trait(S, actif >= 0 && actif !== 3 ? 15 : libre ? 14 : 7);
  // le bateau : la coque et la voile, un pli, posé sur la vague et penché avec elle
  const y = f === 2 || f === 6 || f === 5 ? eau(BATEAU) : (eau(BATEAU - 4) + eau(BATEAU) + eau(BATEAU + 4)) / 3, pente = f === 2 || f === 6 || f === 5 ? 0.12 * Math.sin(pas(t) * 1.6) : borne((eau(BATEAU + 6) - eau(BATEAU - 6)) / 12, -0.6, 0.6), a = Math.atan(pente), c = Math.cos(a), s = Math.sin(a), M = (q) => q.map(([u, w]) => [BATEAU + u * c - w * s, y - 1 + u * s + w * c]);
  const coque = M([[-11, -5], [11, -5], [7, 1.5], [-7, 1.5], [-11, -5]]), voile = M([[-5, -5], [0, -14], [5, -5]]);
  T.cacher(coque); T.cacher(voile); T.trait(coque, clair(3)); T.trait(voile, clair(3)); T.trait(M([[0, -14], [0, -5]]), libre ? 6 : 4);
  // les mots : sous l'eau les trois premiers, dans le ciel ce qu'il emmène
  petitADroite(T, 126, 1, `LFO ${lfo} TO`, grisMot(actif, 3)); finADroite(T, 126, 8, ou ?? VERS[vers], 3, grisNombre(actif, 3));
  petitAuCentre(T, 16, 50, 'SHAPE', grisMot(actif, 0)); petitAuCentre(T, 16, 58, dits?.[0] ?? FORMES[f], grisNombre(actif, 0));
  petitAuCentre(T, 48, 50, 'RATE', grisMot(actif, 1)); petitAuCentre(T, 48, 58, dits?.[1] ?? DIVISIONS[r], grisNombre(actif, 1));
  petitAuCentre(T, 80, 50, 'DEPTH', grisMot(actif, 2)); petitAuCentre(T, 80, 58, String(d), grisNombre(actif, 2));
}

/** La pieuvre cachée : elle nage derrière le bateau et le pousse, un coup à chaque kick. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const [f, r, d] = v, h = (d / 100) * 11, long = [120, 106, 94, 82, 70, 58, 48, 40, 34][r], phase = pas(t) / PAS[r], eau = (x) => MER - h * onde(f, (x - BATEAU) / long + phase), coup = Math.exp(-frappe(0, t).age / 1.6);
  const x = 8 + 1.6 * coup, m = (eau(4) + eau(8) + eau(12)) / 3, C = { x, y: m + 1.6 + (1 - lisse(vie)) * 10, r: 3.8, rot: 0.02 + 0.02 * coup }, dehors = tete(C).filter(([, y]) => y <= m);
  if (dehors.length < 4) return; T.cacher([...dehors, dehors[0]]); T.trait(dehors, 15); if (vie > 0.6) regard(T, C, coup > 0.5 ? 'clos' : 'ouverts', { du: 2.5 });
  // un bras sort de l'eau et s'appuie sur la coque
  if (vie > 0.8) { const y = (eau(BATEAU - 4) + eau(BATEAU) + eau(BATEAU + 4)) / 3 - 3; T.trait(souple([[x + 3.6, m], [x + 6, m - 2.5], [18.4, y]]), 15); }
}
