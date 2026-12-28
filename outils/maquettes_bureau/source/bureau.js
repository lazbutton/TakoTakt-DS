// TakoTakt sur Mac : la fenêtre entière, en vecteurs, sur une toile, avec les mêmes pièces que l'iPhone à huit bras.
// Quatre mots : COMPO (écrire), SOUND (finir un son), MIX (mettre ensemble), LIVE (jouer). Aucune machine à l'écran : les contrôleurs
// se branchent, ils ne se montrent pas (lui, 2026-12-28). Unités : celles de l'iPhone, une lettre y a la même taille. Ici : la barre du
// haut, et qui dessine quoi. Chaque lieu a son fichier.
import { Ecran } from './ecran.js';
import { A, AMBRE, BLANC, CLAIR, FAIBLE, GLYPHES, MOT, Mo, ROUGE, Tel, arc, borne, chevronBas, forme, garder, grain, largeurMot, lib, mot, piste, rond, syncTout, trait, vstNeuf } from './pieces.js';
import { B, LIEUX } from './actions.js';
import { colonne, compo } from './compo.js';
import { sound } from './sound.js';
import { mix } from './mix.js';
import { live } from './live.js';
import { chansons, lesReglages, sortir } from './feuilles.js';
import { APPAREILS, CHANSONS } from './partage.js';

export { vstNeuf };
export const neufBureau = () => Object.assign(Tel.neuf(), { lieu: 'compo', cote: 'son', etape: 'OSC', pages: { OSC: 0, FILTER: 0, LFO: 1 }, bas: -1, tiroir: null, sorteFx: 'EFFECTS', cherche: '', fenetre: null, survol: null, tranche: 0, chanson: 0, neuf: false, envoi: null, avant: null, compare: false, prise: null, prendre: false, sel: [], presse: null, saisie: null, lier: null, biblio: null, depose: null, libre: false, vise: [1, 1, 1, 1, 1, 1, 1, 1], export: { quoi: 'song', bits: 24, hz: 48000, fait: null, dit: '' }, app: { page: 'SOUND', sortie: 'SAME AS THE MAC', hz: '48 KHZ', tampon: '256', horloge: 'THIS SONG', envoi: 'NO', touches: 'THE CHOSEN TRACK' } });
const FEUILLES = ['chansons', 'export', 'reglages'];
/** La barre du haut : le morceau, où il vit ; les quatre mots ; défaire, REC, la lecture, le tempo. */
function barreDuHaut(X, W) {
  const { E, S } = X, M = Mo.M, m = 22, w = mot(E, 16, m - 5, M.nom, { n: BLANC }), c0 = CHANSONS.find((c) => c.nom === M.nom), ouvrir = () => { S.tiroir = S.tiroir === 'chansons' ? null : 'chansons'; S.chanson = Math.max(0, CHANSONS.indexOf(c0)); S.neuf = false; }; chevronBas(E, w + 24, m); X.cible(8, 4, w + 32, 36, { nom: 'le morceau', boite: true, faire: ouvrir });
  APPAREILS.forEach((a, k) => { const v = c0?.ou[k], x = w + 58 + k * 26; GLYPHES[a](E, x, m, v === 'la' ? CLAIR : v ? BLANC : 3, 0.72, v && v !== 'la' ? AMBRE : null); X.cible(x - 13, 4, 26, 36, { nom: `sur ${a}`, boite: true, faire: ouvrir }); });
  const feuille = FEUILLES.includes(S.tiroir), L = LIEUX.map(([, nom]) => largeurMot(nom) + 28), tout = L.reduce((a, b) => a + b, 0); let u = W / 2 - tout / 2; LIEUX.forEach(([k, nom], i) => { const la = S.lieu === k && !feuille; mot(E, u + L[i] / 2, m - 5, nom, { n: la ? BLANC : MOT, a: 'c' }); if (la) grain(E, u + L[i] / 2, m + 12, BLANC, 1.4); X.cible(u, 4, L[i], 36, { nom, faire: () => B.lieu(S, k), boite: true }); u += L[i]; });
  const xp = W - 26; if (S.joue) forme(E, xp - 6, m - 6, 12, 12, BLANC, { r: 2 }); else trait(E, [[xp - 5, m - 7], [xp + 7, m], [xp - 5, m + 7], [xp - 5, m - 7]], BLANC); X.cible(xp - 16, 4, 32, 36, { nom: 'lecture', faire: () => A.lecture(S), boite: true });
  const p = S.joue ? S.t : 0; lib(E, xp - 26, m - 3.5, `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, { n: S.joue ? CLAIR : FAIBLE, a: 'd' }); const xt = xp - 60; lib(E, xt, m - 3.5, `${M.tempo} BPM`, { n: S.cote === 'morceau' && S.lieu === 'compo' ? BLANC : CLAIR, a: 'd' }); X.cible(xt - 54, 4, 58, 36, { nom: 'tempo', boite: true, glisser: (d, v0) => { garder('tempo'); M.tempo = Math.round(borne(v0 + d * 0.25, 60, 200)); syncTout(S); }, valeur: () => M.tempo, faire: () => { const la = S.lieu === 'compo' && S.cote === 'morceau' && !S.tiroir; if (S.lieu !== 'compo' || S.tiroir) B.lieu(S, 'compo'); S.cote = la ? 'son' : 'morceau'; S.croix = 'm.tempo'; } });
  const xr = xt - 100; rond(E, xr, m, 5, S.rec ? BLANC : MOT, { teinte: S.rec ? ROUGE : null }); if (S.rec) grain(E, xr, m, BLANC, 2.6, ROUGE); lib(E, xr + 9, m - 3.5, 'REC', { n: S.rec ? BLANC : MOT }); X.cible(xr - 10, 4, 44, 36, { nom: 'REC', boite: true, faire: () => { S.rec = !S.rec; if (S.rec && !S.joue) A.lecture(S); } });
  for (const [x, sens, peut, f] of [[xr - 62, -1, Mo.peutDefaire(), A.defaire], [xr - 34, 1, Mo.peutRefaire(), A.refaire]]) { const n = peut ? CLAIR : 3; trait(E, [[x + sens * 6.5, m - 3], [x - sens * 2, m - 3], ...arc(x - sens * 2, m + 1.2, 4.2, 4.2, 0, 0.5).map(([a, b]) => (sens > 0 ? [2 * (x - 2) - a, b] : [a, b])), [x + sens * 2, m + 5.4]], n); trait(E, [[x + sens * 3, m - 6.4], [x + sens * 6.5, m - 3], [x + sens * 3, m + 0.4]], n); X.cible(x - 13, 4, 27, 36, { nom: sens < 0 ? 'défaire' : 'refaire', faire: () => { S.sel = []; f(S); }, boite: peut }); }
}
export const ECHELLE = (w, h) => borne(Math.min(w / 960, h / 588), 0.3, 1.7);
/** Ce qui change de page : l'image d'avant s'efface alors en douceur. */
export const pageOu = (S) => `${S.lieu}|${FEUILLES.includes(S.tiroir) || ['banque', 'effets', 'synthes', 'remplacer'].includes(S.tiroir) ? S.tiroir : ''}|${S.lieu === 'compo' ? S.cote : S.lieu === 'sound' ? S.etape : ''}|${S.feuille ?? ''}`;
export function composerBureau(c, S, { w, h, d = 2 }) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, Math.ceil(w * d), Math.ceil(h * d));
  S.i = Number.isInteger(S.i) ? borne(S.i, 0, 7) : 0; if (!piste(S) && S.feuille !== 'neuf' && Mo.nb()) S.i = Mo.M.pistes.findIndex(Boolean); S.accord = borne(S.accord, 0, Mo.M.accords.length - 1); S.scene = borne(S.scene, 0, Mo.M.scenes.length - 1); if (S.attente !== null && S.attente >= Mo.M.scenes.length) S.attente = null; for (const q of Mo.M.pistes) if (q?.fx.includes(null)) q.fx = q.fx.filter(Boolean); Tel.presente(S); if (S.tiroir === 'banque' && (!S.biblio || !piste(S) || piste(S).type === 'LOOP')) S.tiroir = null; if (S.sel.length) S.sel = S.sel.filter((k) => piste(S) && B.lire(S, k));
  if (piste(S)) B_etape(S); const s = ECHELLE(w, h), W = w / s, H = h / s, C = [], notes = Tel.raconter(S), Z = (x, y) => ({ E: new Ecran(c, { x, y, s, d }), S, C, cible(u, v, l, k, o) { C.push({ ...o, x: (x + u) * s, y: (y + v) * s, l: l * s, h: k * s, vers: (a, b) => [a / s - x, b / s - y] }); } });
  if (S.tiroir === 'chansons') chansons(Z, S, W, H); else if (S.tiroir === 'export') sortir(Z, S, W, H); else if (S.tiroir === 'reglages') lesReglages(Z, S, W, H); else if (S.lieu === 'live') live(Z, S, W, H, notes); else if (S.lieu === 'mix') mix(Z, S, W, H, notes); else { const X = Z(16, 52), sien = colonne(X, 204, H - 60, notes); (S.lieu === 'sound' && !S.feuille && piste(S) ? sound : compo)(Z, S, W, H, notes, sien && [16 + sien[0], 52 + sien[1]]); }
  barreDuHaut(Z(0, 0), W); const v = S.survol && C.findLast((q) => q.nom === S.survol); if (v?.boite && !S.appuie) { const X = Z(0, 0); forme(X.E, v.x / s + 1, v.y / s + 1, v.l / s - 2, v.h / s - 2, 2.6, { r: 5 }); }
  return { cibles: C, s };
}
function B_etape(S) { const q = piste(S), T = q.type === 'DRUMS' ? ['KIT', 'HIT'] : q.type === 'LOOP' ? ['LOOP'] : Mo.son(q).vst ? ['SYNTH', 'LFO'] : ['OSC', 'FILTER', 'ENV', 'LFO'], z = /^fx(\d)/.exec(S.etape); if (z ? +z[1] >= q.fx.length : !T.includes(S.etape)) S.etape = T.includes('HIT') ? 'HIT' : T[0]; }
