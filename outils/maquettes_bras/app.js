// TakoTakt sur iPhone, huit bras. L'écran entier, en vecteurs, sur une toile. Unités : le téléphone fait 256 de large, comme l'écran de
// la DS ; tout ce qui se touche fait 44 points au moins, sauf les cases d'une grille, où l'on peint du doigt.
// De haut en bas : le morceau ; un dessin, qui montre ce qu'on règle et se règle au doigt ; COMPO et LIVE ; les huit bras ; la page ;
// la bande où l'on joue ; les onglets et la lecture.
import { Ecran } from './ecran.js';
import { AMBRE, AQUA, BLANC, BLEU, CLAIR, FAIBLE, FOND, LILAS, MENTHE, MOT, PICTOS, ROSE, barre, charger, dessin, forme, grain, largeurMot, largeurNombre, mot, nombre, rond, trait, vider } from './ds/outils.js';
import { arc } from './ds/dessins/toile.js';
import * as Mo from './morceau.js';
import { EFFETS, GROUPES, PAR_ID, VUES, dessinDuSon, direId, molette } from './reglages.js';
import { lire, pour, secondes, taper } from './musique.js';
import { dire } from './son.js';

const { TYPES, FUTS, LETTRES, KITS, FAMILLES, COULEURS, ROMAINS, NOTES, GAMMES, borne, mod, copie, garder, son, nomAccord, accordAu } = Mo;
const t5 = (r, v, b) => [r / 31, v / 31, b / 31];
/** Une teinte par bras. L'ambre est à part : ce qui attend la mesure. */
export const COUL = [AQUA, BLEU, ROSE, LILAS, MENTHE, t5(31, 20, 15), t5(23, 27, 13), t5(30, 18, 29)];
const DOIGT = 44, ONGLETS = { compo: [['TRACKS', 'bras'], ['STEPS', 'pas'], ['SOUND', 'son'], ['CHORDS', 'accords']], live: [['SCENES', 'scenes'], ['TOUCH', 'gestes'], ['MIX', 'mixage'], ['VIEW', 'vue']] };

export const neuf = () => ({
  mode: 'compo', page: { compo: 0, live: 0 }, i: 0, k: Array(8).fill(0), pas: 0, vue: 0, fut: 0, groupe: 'FILTER', slot: 0, croix: null, feuille: null, accord: 0, degre: false,
  joue: false, t: 0, mesure0: 0, horloge: 0, niveaux: Array(8).fill(0), scene: 1, attente: null, attenteClips: {}, seul: -1, rec: false, tient: null, doigts: {}, tenus: {},
  geste: 'FILTER', xy: null, vise: [0, 0, 1, 1, 1, 1, 0, 1], visuel: 0, moment: null, essai: null, graine: 1, tap: [],
});
const DESSINS = [...['tablette-joue', 'joue-piano', 'joue-contrebasse', 'joue-harpe', 'joue-trompette', 'joue-batterie', 'joue-platine', 'oiseaux', 'vague', 'grenouille', 'flute', 'roue', 'bras-mixage', 'metronome', 'ciseaux', 'lampions', 'annonce-pousse', 'annonce-plateau', 'annonce-copie', 'annonce-balai', 'annonce-coffre', 'annonce-oups', 'pieuvre-chut', 'pieuvre-seule', 'pieuvre-enregistre', 'pieuvre-attend', 'bocal'], ...EFFETS.map((e) => e[0]), ...VUES.map((v) => v[0])].map((n) => [n, 'pupitre']);
DESSINS.push(...['iris', 'montagnes', 'bateau', 'patineur', 'ciel'].map((n) => [n, 'dessins-ds']), ...['balance', 'tulipes', 'poteau'].map((n) => [n, 'dessins-neufs']), ['spirographe', 'dessins']);
const FICHES = {};
export async function preparer() { await Promise.all(DESSINS.map(async ([n, d]) => { FICHES[n] = (await charger(n, d)).FICHE; })); }

// --- Tracer ----------------------------------------------------------------------------------------------------------
const lib = (E, x, y, s, o = {}) => mot(E, x, y, s, { z: 1.5, ...o });
const sous = (E, a, b, y, { n = FOND, teinte = null, attend = false } = {}) => trait(E, [[a, y], [b, y]], attend ? BLANC : n, { teinte: attend ? AMBRE : teinte, gras: n === FOND && !attend ? 0.7 : 1.1, ...(attend ? { tirets: [3, 2.4] } : {}) });
const plus = (E, x, y, n = CLAIR, r = 5) => { trait(E, [[x - r, y], [x + r, y]], n); trait(E, [[x, y - r], [x, y + r]], n); };
const chevron = (E, x, y, sens, n = CLAIR, r = 5) => trait(E, [[x - sens * r * 0.5, y - r], [x + sens * r * 0.5, y], [x - sens * r * 0.5, y + r]], n);
const corbeille = (E, cx, cy, n = CLAIR) => { trait(E, [[cx - 5, cy - 4], [cx + 5, cy - 4]], n); trait(E, [[cx - 2, cy - 4], [cx - 2, cy - 6], [cx + 2, cy - 6], [cx + 2, cy - 4]], n); trait(E, [[cx - 4, cy - 3], [cx - 3.2, cy + 6], [cx + 3.2, cy + 6], [cx + 4, cy - 3]], n); };
/** Un mot qu'on choisit : souligné quand il l'est. */
const choix = (E, x, y, s, la, { teinte = null, z = 1.5, coupe = false, attend = false, n = MOT } = {}) => { const w = largeurMot(s, z); (coupe ? barre : mot)(E, x, y, s, { z, a: 'c', n: la ? BLANC : coupe ? FAIBLE : n }); if (la || attend) sous(E, x - w / 2, x + w / 2, y + 5 * z + 5.5, { n: BLANC, teinte, attend }); };
/** Ce que joue un bras, en petit : son signe. */
const SIGNES = {
  CHORDS: (E, x, y, n, t) => { for (const [dy, l] of [[-5, 12], [0, 12], [5, 12]]) trait(E, [[x - l / 2, y + dy], [x + l / 2, y + dy]], n, { teinte: t }); },
  BASS: (E, x, y, n, t) => trait(E, Array.from({ length: 25 }, (_, i) => [x - 7 + i * 0.58, y - 5 * Math.sin((i / 24) * 2 * Math.PI)]), n, { teinte: t }),
  ARP: (E, x, y, n, t) => { for (let i = 0; i < 4; i++) grain(E, x - 6 + i * 4, y + 5 - i * 3.4, n, 1.4, t); },
  MELODY: (E, x, y, n, t) => trait(E, [[x - 7, y + 4], [x - 3, y - 2], [x + 1, y + 1], [x + 7, y - 5]], n, { teinte: t }),
  DRUMS: (E, x, y, n, t) => { rond(E, x, y, 6.5, n, { teinte: t }); rond(E, x, y, 2.6, n, { teinte: t }); },
  LOOP: (E, x, y, n, t) => { trait(E, arc(x, y, 6, 6, 0.08, 0.92), n, { teinte: t }); trait(E, [[x + 2.2, y - 7.4], [x + 5.4, y - 3.4], [x + 0.6, y - 2.4]], n, { teinte: t }); },
};
PICTOS.bras = (E, x, y, n) => { trait(E, arc(x + 8, y + 3.4, 3.6, 3.6), n); for (const [a, b] of [[-6.5, 11], [-2.4, 12], [2.4, 12], [6.5, 11]]) trait(E, [[x + 8 + a * 0.32, y + 6.6], [x + 8 + a * 0.75, y + 9], [x + 8 + a, y + b]], n); };
PICTOS.vue = (E, x, y, n) => { trait(E, arc(x + 8, y + 12, 9.4, 11, -0.19, 0.19), n); trait(E, arc(x + 8, y, 9.4, 11, 0.31, 0.69), n); rond(E, x + 8, y + 6, 2.2, n); };

// --- Changer ---------------------------------------------------------------------------------------------------------
const sync = (S, i = S.i) => { FRAIS.delete(i); dire(Mo.pourLeSon(i, S.seul, S.essai)); };
const syncTout = (S) => { FRAIS.clear(); for (let i = 0; i < 8; i++) sync(S, i); dire({ tempo: Mo.M.tempo }); };
const piste = (S) => Mo.M.pistes[S.i], clip = (S) => { const q = piste(S); return S.essai && S.essai.i === S.i && S.essai.k === S.k[S.i] ? S.essai.clip : q?.clips[S.k[S.i]]; };
const moment = (S, nom, etat = {}, dure = 9) => { S.moment = { nom, etat, de: S.horloge, dure }; };
const oublier = (S) => { S.essai = null; };
/** Les pas d'un clip que montre la page : une seule table pour un synthé, celle du fût choisi pour un kit. */
const table = (S) => { const C = clip(S); return piste(S).type === 'DRUMS' ? (C.futs[S.fut] ??= {}) : C.pas; };
const ici = (S) => S.vue * 16 + S.pas;
const pasNeuf = (S, j) => { const q = piste(S); return q.type === 'DRUMS' ? { v: 100, c: 100, r: 1 } : { v: 100, l: 1, c: 100, r: 1, ...(q.type === 'MELODY' ? { n: 4 } : q.type === 'LOOP' ? { s: j % 16 } : {}) }; };
export const A = {
  onglet: (S, i) => { S.page[S.mode] = i; S.feuille = null; S.croix = null; S.degre = false; },
  mode: (S, m) => { if (S.mode === m) return; S.mode = m; S.feuille = null; S.croix = null; oublier(S); },
  lecture: (S) => { S.joue = !S.joue; S.t = 0; S.mesure0 = 0; S.attente = null; S.attenteClips = {}; if (!S.joue) S.moment = null; dire({ joue: S.joue }); },
  choisir: (S, i) => { if (!Mo.M.pistes[i]) { S.i = i; S.feuille = 'neuf'; return; } if (S.essai && S.essai.i !== i) { oublier(S); syncTout(S); } S.i = i; S.k[i] = Math.max(0, S.attenteClips[i] ?? Mo.M.joue[i]); S.croix = null; S.vue = 0; if (S.feuille === 'neuf') S.feuille = null; if (S.groupe === 'FX' || S.groupe in GROUPES) S.slot = 0; if (Mo.M.pistes[i].type === 'DRUMS' && S.groupe !== 'FX') S.groupe = 'KIT'; else if (S.groupe === 'KIT') S.groupe = 'FILTER'; },
  couper: (S, i) => { const q = Mo.M.pistes[i]; if (!q) return; garder(); q.coupe = !q.coupe; sync(S, i); if (q.coupe && !S.joue) moment(S, 'pieuvre-chut', { piste: q.nom }); },
  seul: (S, i) => { S.seul = S.seul === i ? -1 : i; syncTout(S); if (S.seul >= 0) moment(S, 'pieuvre-seule', { piste: Mo.M.pistes[i].nom, bpm: Mo.M.tempo }); },
  type: (S, t) => { garder(); oublier(S); Mo.changerType(S.i, t); S.croix = null; if (t === 'DRUMS') S.groupe = 'KIT'; else if (S.groupe === 'KIT') S.groupe = 'FILTER'; sync(S); if (t === 'LOOP' && !son(piste(S)).forme) A.attraper(S); },
  neuf: (S, t) => { garder(); const i = Mo.ajouter(t, S.i); if (i < 0) { moment(S, 'annonce-plateau', { quoi: 'TRACKS' }); return; } S.i = i; S.k[i] = 0; S.feuille = null; S.groupe = t === 'DRUMS' ? 'KIT' : 'FILTER'; for (const s of Mo.M.scenes) s.clips[i] = s.clips.some((c) => c >= 0) ? 0 : -1; sync(S); moment(S, Mo.nb() === 8 ? 'annonce-plateau' : 'annonce-pousse', { rang: i + 1, quoi: 'TRACKS' }); if (t === 'LOOP') A.attraper(S); },
  oter: (S) => { garder(); const i = S.i; Mo.M.pistes[i] = null; if (S.seul === i) S.seul = -1; sync(S, i); S.feuille = null; moment(S, 'annonce-balai', { quoi: 'TRACK' }); S.i = Math.max(0, Mo.M.pistes.findIndex(Boolean)); },
  doubler: (S) => { const j = Mo.M.pistes.indexOf(null); if (j < 0) { moment(S, 'annonce-plateau', { quoi: 'TRACKS' }); return; } garder(); const q = copie(piste(S)); q.nom = Mo.nomLibre(q.type); Mo.M.pistes[j] = q; Mo.M.joue[j] = Mo.M.joue[S.i]; for (const s of Mo.M.scenes) s.clips[j] = s.clips[S.i]; S.k[j] = S.k[S.i]; dire({ copier: [S.i, j] }); S.i = j; S.feuille = null; sync(S, j); moment(S, 'annonce-copie', { quoi: 'TRACK' }); },
  /** Les deux dernières mesures entendues deviennent ce bras. À l'arrêt, elle attend que quelque chose passe. */
  attraper: (S) => { const q = piste(S); q.sons.LOOP = { nom: S.joue ? 'LISTENING' : 'PRESS PLAY', forme: null }; dire({ capturer: S.i }); },
  /** Une variation : on la montre, et le bras y passe à la mesure. */
  variation: (S, k) => { oublier(S); S.k[S.i] = k; S.vue = 0; if (S.joue) { S.attenteClips[S.i] = k; dire({ aller: { clips: { [S.i]: k } } }); } else Mo.M.joue[S.i] = k; sync(S); },
  poser: (S, i, k) => { if (S.joue) { S.attenteClips[i] = k; dire({ aller: { clips: { [i]: k } } }); } else { Mo.M.joue[i] = k; sync(S, i); } },
  scene: (S, k) => { const s = Mo.M.scenes[k]; if (S.joue) { S.attente = k; S.attenteClips = {}; dire({ aller: { scene: k, clips: Object.fromEntries(s.clips.map((c, i) => [i, c])) } }); } else { S.scene = k; Mo.M.joue = [...s.clips]; syncTout(S); } },
  pas: (S, j) => { garder(); const L = table(S), q = S.vue * 16 + j; if (L[q]) delete L[q]; else { L[q] = pasNeuf(S, q); if (!S.joue) A.entendre(S, q); } S.pas = j; if (S.croix?.startsWith?.('pas.') === false) S.croix = null; sync(S); },
  /** Faire entendre un pas, à l'arrêt. */
  entendre: (S, j) => { const q = piste(S), C = Mo.compiler(q.type === 'DRUMS' ? { ...q, clips: [{ n: clip(S).n, pas: {}, futs: { [S.fut]: { [j]: table(S)[j] } } }] } : { ...q, clips: [{ n: clip(S).n, futs: {}, pas: { [j]: table(S)[j] } }] }, 0), e = C.ev.find((x) => Math.abs(x.p - j) < 1); if (e) toucher(S, e); },
  defaire: (S) => { oublier(S); if (Mo.defaire()) apres(S); }, refaire: (S) => { oublier(S); if (Mo.refaire()) apres(S); },
  idee: (S) => { const q = piste(S), k = S.k[S.i]; S.graine++; const de = S.essai?.de ?? q.clips[k]; S.essai = { i: S.i, k, de, clip: Mo.varier(q, de, S.graine) }; sync(S); },
  garde: (S) => { const { i, k, clip: C } = S.essai; garder(); Mo.M.pistes[i].clips[k] = C; oublier(S); sync(S, i); }, retour: (S) => { const { i } = S.essai; oublier(S); sync(S, i); },
};
function apres(S) { if (!Mo.M.pistes[S.i]) S.i = Math.max(0, Mo.M.pistes.findIndex(Boolean)); S.croix = null; S.feuille = null; syncTout(S); dire({ aller: { clips: Object.fromEntries(Mo.M.joue.map((c, i) => [i, c])) } }); }
let bruits = 0;
/** Une note à la main, d'une courte durée. */
function toucher(S, e, i = S.i) { const q = Mo.M.pistes[i]; if (q.type === 'DRUMS') { dire({ frappe: { i, f: e.fut, force: e.f } }); taper(e.fut, e.f); } else if (q.type === 'LOOP') dire({ tranche: { i, ...e } }); else { bruits++; for (const n of e.n) dire({ note: { i, n, f: e.f } }); setTimeout(() => { for (const n of e.n) dire({ lacher: { i, n } }); }, 260); } }

/** Un réglage du son : il écrit dans le son ; un pas tenu, ou l'enregistrement pendant la lecture, l'écrit dans ce pas seul. */
function duSon(S, q) {
  const s = son(piste(S)), verrou = () => { const L = clip(S).pas; if (S.tient !== null) return L[S.tient]; if (S.rec && S.joue) { const p = Math.floor(mod(S.t, clip(S).n)); for (let j = p; j >= 0; j--) if (L[j]) return L[j]; } return null; };
  return { ...q, id: q.id, get v() { return (S.tient !== null ? clip(S).pas[S.tient]?.verr?.[q.id] : undefined) ?? s.p[q.id]; }, set v(x) { const y = Math.round(x), V = verrou(); if (V) (V.verr ??= {})[q.id] = y; else s.p[q.id] = y; }, get tenu() { return S.tient !== null && clip(S).pas[S.tient]?.verr?.[q.id] !== undefined; } };
}
const lie = (nom, o, cle, r = {}) => ({ nom, de: 0, a: 100, ...r, get v() { return r.choix ? Math.max(0, (r.vals ?? r.choix.map((_, i) => i)).indexOf(o[cle])) : o[cle]; }, set v(x) { o[cle] = r.choix ? (r.vals ?? r.choix.map((_, i) => i))[x] : x; } });

// --- Un réglage ------------------------------------------------------------------------------------------------------
function regl(X, x, y, l, h, r, { teinte = null, id, vain = false, apres: fin } = {}) {
  const { E, S } = X, cx = x + l / 2, y0 = y + (h - 39) / 2, la = S.croix === id, dit = r.choix ? r.choix[r.v] ?? '-' : r.dit ? r.dit(r.v) : String(Math.round(r.v)), encre = vain ? FAIBLE : BLANC;
  if (la) forme(E, x + 1, y0 - 1, l - 2, 40, BLANC, { r: 5 }); lib(E, cx, y0 + 3, r.nom, { n: la ? BLANC : MOT, a: 'c' }); if (r.tenu) rond(E, x + l - 7, y0 + 6.5, 1.8, BLANC);
  if (largeurNombre(dit, 2) <= l - 8) nombre(E, cx, y0 + 12, dit, { r: 2, n: encre, a: 'c' }); else { const z = largeurMot(dit) <= l - 8 ? 2 : 1.5; mot(E, cx, y0 + 17, dit, { n: encre, a: 'c', z }); }
  const a = x + 9, b = x + l - 9, yj = y0 + 36; if (vain) teinte = null;
  if (r.choix && r.choix.length <= 6) { const w = (b - a) / r.choix.length; r.choix.forEach((_, i) => trait(E, [[a + i * w + 1, yj], [a + (i + 1) * w - 1, yj]], i === r.v ? encre : 3, { gras: i === r.v ? 0.9 : 0.6, teinte: i === r.v ? teinte : null })); }
  else { const de = r.choix ? 0 : r.de, au = r.choix ? r.choix.length - 1 : r.a, k = (r.v - de) / (au - de), m = de < 0 ? (a + b) / 2 : a, v = a + (b - a) * k; trait(E, [[a, yj], [b, yj]], 3, { gras: 0.6 }); if (Math.abs(v - m) > 1) trait(E, [[m, yj], [v, yj]], encre, { gras: 0.9, teinte }); trait(E, [[v, yj - 2], [v, yj + 1]], encre, { gras: 0.9 }); }
  if (vain) return; const de = r.choix ? 0 : r.de, au = r.choix ? r.choix.length - 1 : r.a, suite = () => (fin ? fin() : sync(S));
  X.cible(x, y, l, h, { nom: `réglage ${id}`, reglage: true, faire: () => { if (la && r.choix) { garder(); r.v = (r.v + 1) % r.choix.length; suite(); } S.croix = id; }, glisser: (d, v0) => { garder(`r${id}`); const y1 = borne(v0 + (d * (au - de)) / 90, de, au); r.v = r.continu ? y1 : Math.round(y1); S.croix = id; suite(); }, valeur: () => r.v });
}

// --- Les morceaux de l'écran -----------------------------------------------------------------------------------------
function etat(X) {
  const { E, S } = X, M = Mo.M, p = S.joue ? S.t : 0, w = mot(E, 6, 4, M.nom, { n: BLANC }); trait(E, [[w + 13, 7], [w + 17, 11.5], [w + 21, 7]], CLAIR);
  X.cible(0, -4, Math.max(70, w + 28), 26, { nom: 'le morceau', faire: () => { S.feuille = S.feuille === 'morceau' ? null : 'morceau'; S.croix = null; } });
  if (S.joue) lib(E, 250, 6, `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, { n: CLAIR, a: 'd' }); lib(E, S.joue ? 214 : 250, 6, `${M.tempo} BPM`, { n: MOT, a: 'd' });
}
/** Entre le dessin et la page : défaire, refaire, enregistrer ses gestes ; COMPO, LIVE. */
function charniere(X, y, h) {
  const { E, S } = X, m = y + h / 2; for (const [x, sens, peut, f] of [[18, -1, Mo.peutDefaire(), A.defaire], [48, 1, Mo.peutRefaire(), A.refaire]]) { const n = peut ? CLAIR : 3; trait(E, [[x + sens * 6.5, m - 3], [x - sens * 2, m - 3], ...arc(x - sens * 2, m + 1.2, 4.2, 4.2, 0, 0.5).map(([a, b]) => (sens > 0 ? [2 * (x - 2) - a, b] : [a, b])), [x + sens * 2, m + 5.4]], n); trait(E, [[x + sens * 3, m - 6.4], [x + sens * 6.5, m - 3], [x + sens * 3, m + 0.4]], n); X.cible(x - 15, y, 30, h, { nom: sens < 0 ? 'défaire' : 'refaire', faire: () => f(S) }); }
  if (S.mode === 'compo') { rond(E, 82, m, 5, S.rec ? BLANC : MOT, { teinte: S.rec ? t5(31, 12, 14) : null }); if (S.rec) grain(E, 82, m, BLANC, 2.6, t5(31, 12, 14)); lib(E, 92, m - 4, 'REC', { n: S.rec ? BLANC : MOT }); X.cible(66, y, 54, h, { nom: 'REC', faire: () => { S.rec = !S.rec; if (S.rec) { if (!S.joue) A.lecture(S); moment(S, 'pieuvre-enregistre', { piste: S.i, mesures: 0 }, 10); } } }); }
  [['COMPO', 'compo', 176], ['LIVE', 'live', 230]].forEach(([nom, k, x]) => { mot(E, x, m - 5, nom, { n: S.mode === k ? BLANC : FAIBLE, a: 'c' }); X.cible(x - 27, y, 53, h, { nom, faire: () => A.mode(S, k) }); });
}
/** Les huit bras, d'un bord à l'autre. Un toucher choisit ; tenir coupe. */
function bras(X, y, h, { vise = null } = {}) {
  const { E, S } = X; for (let i = 0; i < 8; i++) {
    const x = 4 + i * 31, cx = x + 15.5, q = Mo.M.pistes[i], m = y + h / 2 - 5; if (!q) { if (vise) continue; if (i === Mo.M.pistes.indexOf(null)) plus(E, cx, m + 4, MOT, 4); else grain(E, cx, m + 4, 3, 1); if (!vise) X.cible(x, y, 31, h, { nom: `bras ${i + 1}`, faire: () => A.choisir(S, i) }); continue; }
    const la = vise ? vise[i] : i === S.i, muet = q.coupe || (S.seul >= 0 && S.seul !== i), n = la ? BLANC : muet ? FAIBLE : MOT, nom = court(q.nom, 28, 1.32); (muet ? barre : mot)(E, cx, m + 0.6, nom, { z: 1.32, a: 'c', n });
    const v = borne((S.niveaux[i] ?? 0) * 3), w = 10; if (la) sous(E, cx - 11, cx + 11, y + h - 5, { n: BLANC, teinte: COUL[i] }); else trait(E, [[cx - w * Math.max(0.12, v), y + h - 5], [cx + w * Math.max(0.12, v), y + h - 5]], muet ? 3 : 9, { teinte: muet ? null : COUL[i], gras: 0.9 });
    X.cible(x, y, 31, h, { nom: `bras ${i + 1}`, faire: () => (vise ? (vise[i] = vise[i] ? 0 : 1, dire({ piste: i, vise: !!vise[i] })) : i === S.i && !S.feuille ? (S.feuille = 'bras') : A.choisir(S, i)), long: vise ? null : () => A.couper(S, i) });
  }
}
const court = (s, l, z = 1.5) => { while (largeurMot(s, z) > l && s.length > 1) s = s.slice(0, -1).trim(); return s; };
function barreDuBas(X, y, h) {
  const { E, S } = X, page = S.page[S.mode]; ONGLETS[S.mode].forEach(([nom, picto], i) => { const x = 4 + i * 49, n = i === page && S.feuille !== 'morceau' ? BLANC : MOT; PICTOS[picto](E, x + 16.5, y + h / 2 - 13, n); lib(E, x + 24.5, y + h / 2 + 4, nom, { n, a: 'c' }); X.cible(x, y, 49, h, { nom: `onglet ${nom}`, faire: () => A.onglet(S, i) }); });
  const x = 226, m = y + h / 2; if (S.joue) forme(E, x - 7, m - 7, 14, 14, BLANC, { r: 2 }); else trait(E, [[x - 6, m - 9], [x + 9, m], [x - 6, m + 9], [x - 6, m - 9]], BLANC); X.cible(200, y, 52, h, { nom: 'lecture', faire: () => A.lecture(S) });
}

// --- La bande : jouer ------------------------------------------------------------------------------------------------
/** Écrire ce qu'on joue, quand on enregistre : au pas le plus proche. */
function ecrire(S, x, fut = null) { if (!S.rec || !S.joue || S.mode !== 'compo') return null; garder('rec'); const C = clip(S), j = mod(Math.round(S.t), C.n), L = fut === null ? C.pas : (C.futs[fut] ??= {}); L[j] = { ...pasNeuf(S, j), v: 104, ...x }; sync(S); return { L, j, de: S.t }; }
const finir = (S, e) => { if (!e) return; e.L[e.j].l = borne(Math.round(S.t - e.de), 1, 16); sync(S); };
function tenirNotes(S, cle, N, x) { return (b) => { S.doigts[cle] = b ? { n: N, i: S.i, e: ecrire(S, x) } : null; for (const n of N) dire(b ? { note: { i: S.i, n, f: 0.85, v: 0 } } : { lacher: { i: S.i, n } }); if (!b) S.doigts[cle] = null; }; }
function bande(X, y, h) {
  const { E, S } = X, bas = y + h - 4, D = S.doigts;
  if (S.mode === 'live') {
    const G = [['BREAK', 'NO LOW END', { casse: true }, { casse: false }], ['ROLL', 'SNARE 1/16', { roule: 1 }, { roule: 0 }], ['STUTTER', 'ONE BEAT', { geste: ['flocon', [Math.round(15000 / Mo.M.tempo), 0, 0, 100]], tout: true }, { lache: 'flocon' }], ['WASH', 'BIG ECHO', { geste: ['ricochets', [Math.round(45000 / Mo.M.tempo), 88, 20, 70]], tout: true }, { lache: 'ricochets' }]], l = 62;
    G.forEach(([nom, quoi, on, off], k) => { const x = 4 + k * l, la = S.tenus[nom], m = y + h / 2; mot(E, x + l / 2, m - 11, nom, { n: la ? BLANC : CLAIR, a: 'c', z: nom.length > 5 ? 1.5 : 2 }); lib(E, x + l / 2, m + 4, quoi, { n: FAIBLE, a: 'c', z: 1.2 }); sous(E, x + 5, x + l - 5, bas, la ? { n: BLANC } : {}); X.cible(x, y, l, h, { nom: `tenir ${nom}`, tenir: (b) => { S.tenus[nom] = b; dire(b ? on : off); } }); }); return;
  }
  const q = piste(S), teinte = COUL[S.i]; if (!q) return;
  if (q.type === 'DRUMS') {
    const H = h / 2; FUTS.forEach((nom, f) => { const x = 4 + (f % 4) * 62, yy = y + Math.floor(f / 4) * H, on = D[`f${f}`] || (S.joue && FRAPPE(S, f)), m = yy + H / 2, r = Math.min(9, H / 2 - 4); trait(E, arc(x + 14, m, r, r), on ? BLANC : MOT, { teinte: on ? teinte : null }); trait(E, arc(x + 14, m, r * 0.45, r * 0.45), on ? BLANC : FOND, { teinte: on ? teinte : null }); lib(E, x + 27, m - 4, nom, { n: on || f === S.fut ? BLANC : MOT, z: 1.35 }); if (f === S.fut) sous(E, x + 27, x + 27 + largeurMot(nom, 1.35), m + 8, { n: BLANC, teinte });
      X.cible(x, yy, 62, H, { nom: `jouer ${nom}`, tenir: (b) => { D[`f${f}`] = b ? { i: S.i } : null; if (b) { S.fut = f; dire({ frappe: { i: S.i, f, force: 0.85 } }); taper(f, 0.85); ecrire(S, {}, f); } } }); }); return;
  }
  if (q.type === 'LOOP') { const s = son(q); for (let k = 0; k < 16; k++) { const l = 15.5, x = 4 + k * l, F = s.forme ?? Array(64).fill(0.04), on = D[`s${k}`]; for (let z = 0; z < 4; z++) { const v = Math.max(0.06, F[k * 4 + z]) * (h * 0.36); trait(E, [[x + 2.6 + z * 3.4, y + h / 2 - v], [x + 2.6 + z * 3.4, y + h / 2 + v]], on ? BLANC : k % 4 === 0 ? CLAIR : MOT, { teinte: on ? teinte : null }); } if (k && k % 4 === 0) trait(E, [[x, y + 6], [x, bas]], 3, { gras: 0.7 }); X.cible(x, y, l, h, { nom: `tranche ${k + 1}`, tenir: (b) => { D[`s${k}`] = b ? { i: S.i } : null; if (b && s.forme) { dire({ tranche: { i: S.i, s: k, l: 4, f: 0.9 } }); ecrire(S, { s: k }); } } }); } return; }
  const Ac = Mo.M.accords[S.page.compo === 3 && !S.joue ? S.accord : accordAu(S.t).rang];
  if (q.type === 'CHORDS' && S.page.compo !== 3) {
    ROMAINS.forEach((r, d) => { const l = 248 / 7, x = 4 + d * l, a = { d, q: Ac.q, inv: 0, l: 16 }, on = D[`d${d}`], sien = Ac.d === d, s = nomAccord({ ...a, q: 'TRIAD' }), m = y + h / 2, z = Math.min(1.6, (l - 7) / largeurNombre(s, 2, 1)); lib(E, x + l / 2, m - 19, r, { n: on || sien ? BLANC : FAIBLE, a: 'c' }); nombre(E, x + l / 2, m + 2 - 4.5 * z, s, { r: 2, z, n: on || sien ? BLANC : CLAIR, a: 'c' }); sous(E, x + 5, x + l - 5, bas, on || (S.joue && sien) ? { n: BLANC, teinte } : {}); X.cible(x, y, l, h, { nom: `jouer ${s}`, tenir: tenirNotes(S, `d${d}`, Mo.plaque(a, q.oct), {}) }); }); return;
  }
  // un piano d'une octave et sa tonique ; un point sur les notes de l'accord
  const l = 31, BL = [0, 2, 4, 5, 7, 9, 11, 12], base = { BASS: 36, MELODY: 60 + 12 * q.oct, ARP: 60 + 12 * q.oct }[q.type] ?? 60, dans = Mo.composer(Ac).map((n) => mod(n + Mo.M.tonique, 12)), H = h - 3, hn = H * 0.6, G = GAMMES[Mo.M.gamme];
  const x0 = 4, x_ = (n) => { let b = 0, d = 99; for (let k = -4; k < 14; k++) { const e = Math.abs(Mo.melodie(k, q.oct) - n); if (e < d) { d = e; b = k; } } return q.type === 'MELODY' ? { n: b } : q.type === 'BASS' ? { deg: Math.max(0, Mo.composer(Ac).findIndex((c) => mod(c + Mo.M.tonique, 12) === mod(n, 12))) % 4 } : {}; }; void G;
  forme(E, x0, y, 8 * l, H, MOT, { r: 4 });
  BL.forEach((n, i) => { const x = x0 + i * l, on = D[`n${n}`]; if (i) trait(E, [[x, [2, 6].includes(i - 1) || i === 3 || i === 7 ? y + 2 : y + hn + 1], [x, y + H - 2]], FAIBLE, { gras: 0.7 }); if (on) forme(E, x + 2, y + 2, l - 4, H - 4, BLANC, { r: 3, teinte }); if (dans.includes(mod(n, 12))) grain(E, x + l / 2, y + H - 9, BLANC, 1.5, teinte); if (i === 0) lib(E, x + 9, y + H - 14, Mo.nomDeNote(base), { n: FAIBLE, a: 'c' }); X.cible(x, y, l, h, { nom: `touche ${n}`, piano: true, tenir: tenirNotes(S, `n${n}`, S.page.compo === 3 && q.type === 'DRUMS' ? [] : [base + n], x_(base + n)) }); });
  [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]].forEach(([n, i]) => { const x = x0 + i * l - 9.5, on = D[`n${n}`]; E.vider(x, y + 1, 19, hn); forme(E, x, y, 19, hn, on ? BLANC : MOT, { r: 3, teinte: on ? teinte : null }); if (dans.includes(n)) grain(E, x + 9.5, y + hn - 7, BLANC, 1.5, teinte); X.cible(x - 1, y, 21, hn, { nom: `touche ${n}`, piano: true, tenir: tenirNotes(S, `n${n}`, [base + n], x_(base + n)) }); });
}
const FRAPPE = (S, f) => { const C = piste(S).clips[Mo.M.joue[S.i]]; return !!C?.futs[f]?.[mod(Math.floor(S.t), C.n)]; };

// --- Ce que jouent les bras, pour les dessins --------------------------------------------------------------------------
const FRAIS = new Map(), MUET = [{ p: 0, n: 66, l: 0, f: 0 }];   // un bras qui se tait : les dessins veulent toujours une note
const cycle = (i) => { const q = Mo.M.pistes[i], k = Mo.M.joue[i]; if (!q || k < 0) return null; const la = FRAIS.get(i); if (la?.k === k) return la.C; const C = Mo.compiler(q, k); FRAIS.set(i, { k, C }); return C; };
function raconter(S) {
  const M = Mo.M, notes = {}, m0 = Math.floor(S.t / 16) * 16, R = Array.from({ length: 8 }, () => Array(16).fill('.')); let kit = false;
  M.pistes.forEach((q, i) => { if (!q) return; const C = cycle(i), L = []; if (C) { const a = mod(m0, C.c); for (const e of C.ev) { const p = mod(e.p - a, C.c); if (p >= 16) continue; if (q.type === 'DRUMS') { if (!q.coupe && !kit) { const s = Math.min(15, Math.round(p)); R[e.fut][s] = String(Math.max(+(R[e.fut][s] === '.' ? 1 : R[e.fut][s]), Math.ceil(e.f * 9))); } L.push({ p, n: 60, l: 0.6, f: e.f }); } else L.push({ p, n: e.n?.[0] ?? 60, l: e.l, f: e.f }); } } if (q.type === 'DRUMS') kit = true; notes[q.nom] = L.length ? L : MUET; }); notes[''] = MUET;
  // les vues cherchent les pistes d'autrefois par leur nom : la première de ce type répond
  for (const t of ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS', 'VOICE']) notes[t] ??= notes[M.pistes.find((q) => q?.type === t)?.nom] ?? MUET;
  lire({ pistes: M.pistes.map((q) => ({ nom: q?.nom ?? '', son: q ? son(q).nom : '', kit: q?.type === 'DRUMS' })), notes, rythme: R.map((r) => r.join('')), bat: S.joue, niveaux: S.niveaux, scenes: M.scenes.map((s) => ({ nom: s.nom, mesures: s.mesures, energie: s.energie, jouent: s.clips.map((c) => +(c >= 0)) })) }); return notes;
}

// --- Les pages -------------------------------------------------------------------------------------------------------
/** TRACKS : une ligne par bras. Son signe (toucher : ce qu'il est), son nom, ses pas, l'entend-on. Le trait dessous est son volume. */
function pageBras(X, y, h) {
  const { E, S } = X, M = Mo.M, r = Math.min(34, (h - 32) / 8); for (let i = 0; i < 8; i++) {
    const yy = y + i * r, m = yy + r / 2, q = M.pistes[i], t = COUL[i], libre = i === M.pistes.indexOf(null);
    if (!q) { if (libre) { plus(E, 17, m, CLAIR, 5); lib(E, 36, m - 4, 'ADD A TRACK', { n: MOT }); X.cible(4, yy, 248, r, { nom: 'ajouter un bras', faire: () => { S.i = i; S.feuille = 'neuf'; } }); } continue; }
    const la = i === S.i, muet = q.coupe || (S.seul >= 0 && S.seul !== i), C = cycle(i), attend = S.attenteClips[i] !== undefined; SIGNES[q.type](E, 17, m - 1, muet ? FAIBLE : BLANC, muet ? null : t);
    (muet ? barre : mot)(E, 36, m - 12, q.nom, { n: la ? BLANC : muet ? FAIBLE : CLAIR }); lib(E, 36, m + 1.4, court(son(q).nom, 70, 1.25), { n: la ? CLAIR : FAIBLE, z: 1.25 }); const v = q.vol / 100; trait(E, [[36, yy + r - 2.5], [228, yy + r - 2.5]], 2, { gras: 0.6 }); trait(E, [[36, yy + r - 2.5], [36 + 192 * v, yy + r - 2.5]], la ? BLANC : muet ? 3 : 7, { gras: la ? 1.1 : 0.8, teinte: muet ? null : t });
    // les pas de la variation qui joue, et sa lettre
    const k = M.joue[i], n = 16, base = C ? Math.floor(mod(S.t, C.c) / 16) * 16 : 0, tete = S.joue && k >= 0 ? Math.floor(mod(S.t, 16)) : -1, haut_ = Array(n).fill(0); if (C) for (const e of C.ev) { const p = e.p - base; if (p >= 0 && p < 16) haut_[Math.min(15, Math.round(p))] = Math.max(haut_[Math.min(15, Math.round(p))], e.f); }
    for (let j = 0; j < n; j++) { const x = 112 + j * 5.8, hh = haut_[j]; if (hh) trait(E, [[x, m + 5], [x, m + 5 - 3 - 9 * hh]], j === tete ? BLANC : muet ? FAIBLE : 11, { teinte: j === tete || muet ? null : t, gras: 1.1 }); else grain(E, x, m + 5, j === tete ? BLANC : 3, 0.8); }
    lib(E, 213, m - 4, k < 0 ? '-' : LETTRES[k], { n: attend ? BLANC : MOT, a: 'c', teinte: attend ? AMBRE : null });
    rond(E, 239, m, 5, muet ? MOT : BLANC, { teinte: null }); if (!muet) grain(E, 239, m, BLANC, 2.2, t);
    X.cible(4, yy, 28, r, { nom: `type du bras ${i + 1}`, faire: () => { A.choisir(S, i); S.feuille = 'bras'; } });
    X.cible(32, yy, 74, r, { nom: `ligne ${i + 1}`, faire: () => { if (la) { S.page.compo = 2; S.croix = null; } else A.choisir(S, i); }, glisser: (d, v0) => { garder(`vol${i}`); S.i = i; q.vol = Math.round(borne(v0 + d * 0.5, 0, 100)); sync(S, i); }, valeur: () => q.vol });
    X.cible(106, yy, 116, r, { nom: `pas du bras ${i + 1}`, faire: () => { A.choisir(S, i); S.k[i] = Math.max(0, k); S.page.compo = 1; } }); X.cible(222, yy, 32, r, { nom: `couper ${i + 1}`, faire: () => A.couper(S, i) });
  }
  const ya = y + 8 * r + 1, ha = h - 8 * r - 1; [['TYPE', () => { S.feuille = 'bras'; }], ['SOLO', () => A.seul(S, S.i)], ['COPY', () => A.doubler(S)], ['REMOVE', () => A.oter(S)]].forEach(([nom, f], k) => { choix(E, 35 + k * 62, ya + ha / 2 - 5, nom, nom === 'SOLO' && S.seul === S.i, { n: CLAIR, teinte: COUL[S.i] }); X.cible(4 + k * 62, ya, 62, ha, { nom, faire: f }); });
}
const QUOI = { CHORDS: 'THE WHOLE CHORD', BASS: 'ITS LOWEST NOTE', ARP: 'NOTE AFTER NOTE', MELODY: 'YOUR OWN NOTES', DRUMS: 'EIGHT PADS', LOOP: 'WHAT JUST PLAYED' }, INSTRUMENT = { CHORDS: 'joue-piano', BASS: 'joue-contrebasse', ARP: 'joue-harpe', MELODY: 'joue-trompette', DRUMS: 'joue-batterie', LOOP: 'joue-platine' };
/** Ce qu'est un bras : six types. En changer garde ses pas. */
function feuilleBras(X, y, h) {
  const { E, S } = X, neuf_ = S.feuille === 'neuf', q = neuf_ ? null : piste(S), r = Math.min(62, (h - 34) / 3), teinte = COUL[S.i];
  TYPES.forEach((t, k) => { const x = 4 + (k % 2) * 124, yy = y + Math.floor(k / 2) * r, la = q?.type === t, m = yy + r / 2; SIGNES[t](E, x + 16, m, la ? BLANC : MOT, la ? teinte : null); mot(E, x + 32, m - 13, t, { n: la ? BLANC : CLAIR, z: 2.4 }); lib(E, x + 32, m + 5, QUOI[t], { n: la ? CLAIR : FAIBLE, z: 1.25 }); if (la) sous(E, x + 32, x + 32 + largeurMot(t, 2.4), m + 18, { n: BLANC, teinte }); X.cible(x, yy, 124, r, { nom: `type ${t}`, faire: () => (neuf_ ? A.neuf(S, t) : A.type(S, t)) }); });
  const ya = y + 3 * r, ha = h - 3 * r; (neuf_ ? [['CLOSE', () => { S.feuille = null; }]] : [['DONE', () => { S.feuille = null; }], ['SOLO', () => A.seul(S, S.i)], ['COPY', () => A.doubler(S)], ['REMOVE', () => A.oter(S)]]).forEach(([nom, f], k, L) => { const l = 248 / L.length; choix(E, 4 + (k + 0.5) * l, ya + ha / 2 - 5, nom, nom === 'SOLO' && S.seul === S.i, { n: k ? CLAIR : BLANC, teinte }); X.cible(4 + k * l, ya, l, ha, { nom, faire: f }); });
}
/** La ligne d'une variation : A à D, une idée, les pages. Une idée se garde ou se rend. */
function ligneClip(X, y, h) {
  const { E, S } = X, m = y + h / 2 - 5, teinte = COUL[S.i], C = clip(S), n = Math.ceil(C.n / 16);
  if (S.essai) { lib(E, 8, m + 1, 'LIKE THIS ?', { n: CLAIR }); [['AGAIN', 134, A.idee], ['KEEP', 184, A.garde], ['BACK', 229, A.retour]].forEach(([nom, x, f]) => { choix(E, x, m + 1, nom, false, { n: nom === 'KEEP' ? BLANC : CLAIR }); X.cible(x - 24, y, 48, h, { nom, faire: () => f(S) }); }); return; }
  LETTRES.forEach((l, k) => { const q = piste(S).clips[k], plein = Object.keys(q.pas).length || Object.values(q.futs).some((f) => Object.keys(f).length), joue = Mo.M.joue[S.i] === k; choix(E, 19 + k * 29, m, l, k === S.k[S.i], { z: 2, teinte, n: plein ? CLAIR : FAIBLE, attend: S.attenteClips[S.i] === k }); if (joue && S.joue) grain(E, 28 + k * 29, m + 1, BLANC, 1, teinte); X.cible(4 + k * 29, y, 29, h, { nom: `variation ${l}`, faire: () => A.variation(S, k) }); });
  lib(E, 146, m + 1, 'IDEA', { n: CLAIR, a: 'c' }); trait(E, [[133, m + 13], [159, m + 13]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); X.cible(126, y, 42, h, { nom: 'IDEA', faire: () => A.idee(S) });
  for (let p = 0; p < 2; p++) { const x = 188 + p * 29, a = p < n; if (a) { choix(E, x, m, String(p + 1), p === S.vue, { z: 2, teinte }); if (S.joue && Mo.M.joue[S.i] === S.k[S.i] && Math.floor(mod(S.t, C.n) / 16) === p) grain(E, x + 9, m + 1, BLANC, 1); X.cible(x - 14.5, y, 29, h, { nom: `page ${p + 1}`, faire: () => { S.vue = p; }, long: p ? () => { garder(); C.n = 16; S.vue = 0; sync(S); } : null }); } else { plus(E, x, m + 4, MOT, 4); X.cible(x - 14.5, y, 29, h, { nom: 'une page de plus', faire: () => { garder(); const c = piste(S).clips[S.k[S.i]]; c.n = 32; for (const [j, v] of Object.entries(c.pas)) c.pas[+j + 16] ??= copie(v); for (const L of Object.values(c.futs)) for (const [j, v] of Object.entries(L)) L[+j + 16] ??= copie(v); S.vue = 1; sync(S); moment(S, 'annonce-copie', { quoi: 'BAR 2' }); } }); } }
  corbeille(E, 238, m + 4, MOT); X.cible(231, y, 23, h, { nom: 'vider', faire: () => { garder(); const c = piste(S).clips[S.k[S.i]]; c.pas = {}; c.futs = {}; sync(S); moment(S, 'annonce-balai', { quoi: LETTRES[S.k[S.i]] }); } });
}
/** STEPS, une piste qui suit les accords, ou une boucle : seize pas. Tenir un pas, et tourner le dessin : le réglage n'est qu'à lui. */
function pagePas(X, y, h) {
  const { E, S } = X, q = piste(S), C = clip(S), teinte = COUL[S.i], avant = S.essai ? S.essai.de.pas : null, hl = 29, reste = h - hl, hp = Math.max(28.7, Math.min(40, reste * 0.205)), ph = Math.min(48, (reste - 2 * hp) / 2), tete = S.joue && Mo.M.joue[S.i] === S.k[S.i] ? Math.floor(mod(S.t, C.n)) : -1;
  for (let j = 0; j < 16; j++) {
    const i = S.vue * 16 + j, x = 4 + (j % 8) * 31, yy = y + Math.floor(j / 8) * hp, a = C.pas[i], la = j === S.pas && !S.feuille, neuf_ = avant && a && !avant[i], bas = yy + hp / 2 + 8;
    if (S.tient === i) forme(E, x + 1, yy + hp / 2 - 14, 29, 28, BLANC, { r: 5, teinte }); else if (la) forme(E, x + 1, yy + hp / 2 - 14, 29, 28, BLANC, { r: 5 });
    const dit = a && q.type === 'BASS' ? ['', '3RD', '5TH', 'OCT'][a.deg ?? 0] : a && q.type === 'LOOP' ? String((a.s ?? i % 16) + 1) : ''; if (dit) nombre(E, x + 15.5, yy + hp / 2 - 7, dit, { r: 2, z: q.type === 'LOOP' ? 1.3 : 0.95, a: 'c' }); else lib(E, x + 6, yy + hp / 2 - 10, String(i + 1), { n: a || i === tete ? BLANC : j % 4 === 0 ? MOT : FAIBLE });
    if (a) { const l = Math.min(a.l, 8 - (j % 8)); trait(E, [[x + 6, bas], [x + 25 + (l - 1) * 31, bas]], 6 + (9 * a.v) / 127, { gras: 1.5, teinte: q.coupe ? null : teinte, ...(neuf_ || a.c < 100 ? { tirets: [2.4, 2.4] } : {}) }); if (a.verr && Object.keys(a.verr).length) rond(E, x + 25, yy + hp / 2 - 7.5, 1.8, BLANC); if (a.r > 1) for (let z = 0; z < a.r; z++) grain(E, x + 8 + z * 4, bas + 4, CLAIR, 0.8, teinte); } else sous(E, x + 7, x + 24, bas);
    if (i === tete) grain(E, x + 15.5, yy + hp / 2 - 12.5, BLANC, 1.3);
    X.cible(x, yy, 31, hp, { nom: `pas ${j + 1}`, faire: () => A.pas(S, j), long: () => { S.pas = j; if (!table(S)[i]) { garder(); table(S)[i] = pasNeuf(S, i); sync(S); } S.tient = i; }, lacher: () => { S.tient = null; } });
  }
  ligneClip(X, y + 2 * hp, hl); panneau(X, y + 2 * hp + hl, ph, h - 2 * hp - hl >= ph * 2 - 1 && ph >= 26 ? 2 : 1);
}
/** Les réglages du pas choisi, puis ceux de la piste. */
function panneau(X, y, ph, rangs) {
  const { E, S } = X, q = piste(S), teinte = COUL[S.i], a = table(S)[ici(S)], o = a ?? { v: 100, l: 1, c: 100, r: 1 }, R = (nom, cle, r = {}) => [lie(nom, o, cle, r), `pas.${cle}`, !a]; o.dec ??= 0;
  const un = [R('VEL', 'v', { de: 1, a: 127 }), q.type === 'DRUMS' ? R('NUDGE', 'dec', { de: -25, a: 25, dit: (v) => (v > 0 ? `+${v}` : String(v)) }) : R('LENGTH', 'l', { de: 1, a: 16 }), R('CHANCE', 'c'), R('ROLL', 'r', { choix: ['X1', 'X2', 'X3', 'X4'], vals: [1, 2, 3, 4] })];
  const oct = [lie('OCTAVE', q, 'oct', { de: -2, a: 2, dit: (v) => (v > 0 ? `+${v}` : String(v)) }), 'piste.oct'], pousse = R('NUDGE', 'dec', { de: -25, a: 25, dit: (v) => (v > 0 ? `+${v}` : String(v)) }), deux = { CHORDS: [[lie('STRUM', q, 'strum'), 'piste.strum'], oct, pousse], BASS: [R('NOTE', 'deg', { choix: ['ROOT', '3RD', '5TH', 'OCT'] }), oct, pousse], ARP: [[lie('ORDER', q, 'ordre', { choix: ['UP', 'DOWN', 'BOTH', 'RANDOM'] }), 'piste.ordre'], [lie('RANGE', q, 'etendue', { de: 1, a: 3 }), 'piste.etendue'], [lie('RATE', q, 'vite', { choix: ['1/16', '1/32'] }), 'piste.vite'], oct], LOOP: [R('SLICE', 's', { de: 0, a: 15, dit: (v) => String((v ?? 0) + 1) }), R('PITCH', 'ton', { de: -12, a: 12, dit: (v) => (v > 0 ? `+${v}` : String(v ?? 0)) }), R('WAY', 'sens', { choix: ['FORWARD', 'BACK'] })] }[q.type] ?? [];
  if (q.type === 'LOOP') { o.ton ??= 0; o.sens ??= 0; o.s ??= ici(S) % 16; } if (q.type === 'BASS') o.deg ??= 0;
  un.forEach(([r, id, vain], k) => regl(X, 4 + k * 62, y, 62, ph, r, { teinte, id, vain })); if (rangs > 1) { deux.forEach(([r, id, vain], k) => regl(X, 4 + k * 62, y + ph, 62, ph, r, { teinte, id, vain })); if (q.type === 'LOOP') { mot(E, 221, y + ph + ph / 2 - 9, 'CATCH', { n: BLANC, a: 'c' }); lib(E, 221, y + ph + ph / 2 + 5, 'LAST 2 BARS', { n: FAIBLE, a: 'c', z: 1.1 }); X.cible(190, y + ph, 62, ph, { nom: 'CATCH', faire: () => A.attraper(S) }); } }
}
/** STEPS, une mélodie ou un kit : une grille. On peint du doigt ; partir d'une note l'efface. */
function pageGrille(X, y, h) {
  const { E, S } = X, q = piste(S), C = clip(S), kit = q.type === 'DRUMS', teinte = COUL[S.i], hl = 29, ph = kit ? 40 : 42, nb = kit ? 8 : 10, x0 = 30, w = 222 / 16, r = (h - hl - ph) / nb, tete = S.joue && Mo.M.joue[S.i] === S.k[S.i] ? mod(S.t, C.n) - S.vue * 16 : -1, base = -1;
  for (let k = 0; k <= 16; k += 4) trait(E, [[x0 + k * w, y + 1], [x0 + k * w, y + nb * r - 1]], k % 16 ? 3 : 4, { gras: 0.6 }); if (tete >= 0 && tete < 16) trait(E, [[x0 + tete * w, y + 1], [x0 + tete * w, y + nb * r - 1]], CLAIR, { gras: 0.7 });
  const deg = (l) => base + nb - 1 - l, G = GAMMES[Mo.M.gamme]; void G;
  for (let l = 0; l < nb; l++) {
    const m = y + (l + 0.5) * r, f = kit ? l : deg(l), L = kit ? C.futs[l] ?? {} : C.pas, A0 = S.essai ? (kit ? S.essai.de.futs[l] ?? {} : S.essai.de.pas) : null, la = kit ? l === S.fut : table(S)[ici(S)]?.n === f, ton = !kit && mod(f, 7) === 0;
    lib(E, 4, m - 3.5, kit ? FUTS[l].slice(0, 5) : Mo.nomDeNote(Mo.melodie(f, q.oct)), { n: la ? BLANC : ton ? CLAIR : kit ? MOT : FAIBLE, z: kit ? 1.05 : 1.2 });
    for (let j = 0; j < 16; j++) {
      const i = S.vue * 16 + j, a = L[i], cx = x0 + (j + 0.5) * w; if (!a || (!kit && a.n !== f)) { grain(E, cx, m, ton ? 5 : j % 4 === 0 ? 4 : 3, 0.7); continue; } const neuf_ = A0 && !(A0[i] && (kit || A0[i].n === f)), n = 7 + (8 * a.v) / 127;
      if (kit) { const R = 2 + (a.v / 127) * Math.min(3.4, r / 2 - 2.2); trait(E, arc(cx, m, R, R), n, { teinte, ...(neuf_ || a.c < 100 ? { tirets: [1.6, 1.8] } : {}) }); if (a.r > 1) for (let z = 0; z < a.r; z++) grain(E, cx - (a.r - 1) * 1.4 + z * 2.8, m, BLANC, 0.8, teinte); else if (!neuf_) grain(E, cx, m, n, R * 0.45, teinte); }
      else trait(E, [[cx - w / 2 + 3, m], [cx - w / 2 + Math.max(3.4, a.l * w - 3), m]], n, { gras: 2.6, teinte, ...(neuf_ ? { tirets: [2, 3.2] } : {}) }); if (a.verr && Object.keys(a.verr).length) grain(E, cx, m - r / 2 + 1.6, BLANC, 1);
    }
  }
  const lieu = (u, v) => [borne(Math.floor((u - x0) / w), 0, 15), borne(Math.floor((v - y) / r), 0, nb - 1)]; let efface = false;
  X.cible(0, y, x0, nb * r, { nom: 'noms de la grille', tenirA: (u, v, debut) => { const l = lieu(x0, v)[1]; if (kit) { if (debut || S.fut !== l) { S.fut = l; dire({ frappe: { i: S.i, f: l, force: 0.8 } }); taper(l, 0.8); } } } });
  X.cible(x0, y, 226, nb * r, { nom: 'grille', tenirA: (u, v, debut) => {
    const [j, l] = lieu(u, v), i = S.vue * 16 + j; if (debut) { garder(); if (kit) S.fut = l; const L = table(S), a = L[i]; X.S.gomme = !!a && (kit || a.n === deg(l)); } efface = X.S.gomme; const L = kit ? (C.futs[S.fut] ??= {}) : C.pas; S.pas = j;
    if (efface) { if (kit ? L[i] : L[i]?.n === deg(l) || (!debut && L[i])) { delete L[i]; sync(S); } return; } const n = deg(l); if (kit) { if (!L[i]) { L[i] = pasNeuf(S, i); sync(S); if (!S.joue) A.entendre(S, i); } } else if (L[i]?.n !== n) { L[i] = { ...(L[i] ?? pasNeuf(S, i)), n }; sync(S); if (!S.joue) A.entendre(S, i); }
  } });
  ligneClip(X, y + nb * r, hl); panneau(X, y + nb * r + hl, ph, 1);
}
/** SOUND : le son, ses pages, huit réglages ; FX, deux effets, chacun son dessin. */
function pageSon(X, y, h) {
  const { E, S } = X, q = piste(S), s = son(q), teinte = COUL[S.i], kit = q.type === 'DRUMS', boucle = q.type === 'LOOP', hl = Math.min(34, h * 0.21), L = kit ? KITS.map((k) => [k]) : FAMILLES[q.type] ?? [], n = L.findIndex((f) => f[0] === s.nom), aller = (d) => { garder(); const k = mod(n + d, L.length); if (kit) q.sons.DRUMS = { nom: KITS[k], kit: k }; else q.sons[q.type] = { nom: L[k][0], p: [...Mo_SONS[L[k][1]]] }; S.croix = null; sync(S); if (!S.joue) essayer(S); };
  if (!boucle) { chevron(E, 14, y + hl / 2, -1); chevron(E, 242, y + hl / 2, 1); X.cible(4, y, 44, hl, { nom: 'son d’avant', faire: () => aller(-1) }); X.cible(208, y, 44, hl, { nom: 'son d’après', faire: () => aller(1) }); } const w = mot(E, 124, y + hl / 2 - 5, s.nom, { n: BLANC, a: 'c' }); if (!boucle) { trait(E, [[124 + w / 2 + 7, y + hl / 2 - 2], [124 + w / 2 + 11, y + hl / 2 + 2.5], [124 + w / 2 + 15, y + hl / 2 - 2]], CLAIR); X.cible(48, y, 160, hl, { nom: 'la liste des sons', faire: () => { S.feuille = 'sons'; } }); }
  const T = kit ? ['KIT', 'FX'] : boucle ? ['LOOP', 'FX'] : [...Object.keys(GROUPES), 'FX']; if (!T.includes(S.groupe)) S.groupe = T[0]; const l = 248 / T.length, y1 = y + hl;
  T.forEach((g, k) => { choix(E, 4 + (k + 0.5) * l, y1 + hl / 2 - 5, g, g === S.groupe, { teinte }); if (g === 'FX' && q.fx.some(Boolean) && g !== S.groupe) grain(E, 4 + (k + 0.5) * l, y1 + hl / 2 + 8, CLAIR, 0.9, teinte); X.cible(4 + k * l, y1, l, hl, { nom: `groupe ${g}`, faire: () => { S.groupe = g; S.croix = null; } }); });
  const y2 = y1 + hl, r = (h - 2 * hl) / 2;
  if (S.groupe === 'FX') {
    q.fx.forEach((f, k) => { const x = 4 + k * 112, la = k === S.slot, nom = f ? EFFETS.find((e) => e[0] === f.nom)[1] : 'EMPTY', m = y2 + r / 2; lib(E, x + 8, m - 4, String(k + 1), { n: la ? BLANC : FAIBLE }); mot(E, x + 20, m - 6, nom, { n: la ? BLANC : f ? CLAIR : FAIBLE }); if (la) sous(E, x + 20, x + 20 + largeurMot(nom), m + 9, { n: BLANC, teinte }); X.cible(x, y2, 112, r, { nom: `effet ${k + 1}`, faire: () => { if (la || !f) { S.slot = k; S.feuille = 'effets'; } else { S.slot = k; S.croix = null; } } }); }); chevron(E, 238, y2 + r / 2, 1); X.cible(228, y2, 26, r, { nom: 'changer d’effet', faire: () => { S.feuille = 'effets'; } });
    const f = q.fx[S.slot]; if (f) FICHES[f.nom].molettes.forEach((m, i) => regl(X, 4 + i * 62, y2 + r, 62, r, molette(m, f.v, i), { teinte, id: `fx.${i}` })); else { plus(E, 100, y2 + r * 1.5, CLAIR); mot(E, 112, y2 + r * 1.5 - 5, 'EFFECT', { n: CLAIR }); X.cible(4, y2 + r, 248, r, { nom: 'choisir un effet', faire: () => { S.feuille = 'effets'; } }); } return;
  }
  const VP = [lie('VOLUME', q, 'vol'), lie('PAN', { get x() { return Math.round(q.pan * 100); }, set x(v) { q.pan = v / 100; } }, 'x', { de: -100, a: 100, dit: (v) => (v ? (v < 0 ? `L${-v}` : `R${v}`) : 'C') })];
  if (kit) { const l1 = 62; KITS.forEach((k, i) => { const x = 4 + (i % 4) * l1, yy = y2 + Math.floor(i / 4) * (r / 2 + 3); choix(E, x + l1 / 2, yy + (r / 2 + 3) / 2 - 5, k, i === s.kit, { teinte, n: CLAIR }); X.cible(x, yy, l1, r / 2 + 3, { nom: `kit ${k}`, faire: () => { garder(); q.sons.DRUMS = { nom: k, kit: i }; sync(S); if (!S.joue) essayer(S); } }); }); VP.forEach((v, i) => regl(X, 4 + i * 62, y2 + r + 6, 62, r - 6, v, { teinte, id: `piste.${i}` })); return; }
  if (boucle) { mot(E, 66, y2 + r / 2 - 10, 'CATCH', { n: BLANC, a: 'c' }); lib(E, 66, y2 + r / 2 + 4, 'THE LAST 2 BARS', { n: FAIBLE, a: 'c', z: 1.2 }); X.cible(4, y2, 124, r, { nom: 'CATCH', faire: () => A.attraper(S) }); mot(E, 190, y2 + r / 2 - 10, 'SHUFFLE', { n: CLAIR, a: 'c' }); lib(E, 190, y2 + r / 2 + 4, 'SLICES', { n: FAIBLE, a: 'c', z: 1.2 }); X.cible(128, y2, 124, r, { nom: 'SHUFFLE', faire: () => { garder(); const P = clip(S).pas; for (const j of Object.keys(P)) P[j].s = Math.floor(Math.random() * 16); sync(S); } }); VP.forEach((v, i) => regl(X, 4 + i * 62, y2 + r, 62, r, v, { teinte, id: `piste.${i}` })); return; }
  GROUPES[S.groupe].forEach((g, i) => regl(X, 4 + (i % 4) * 62, y2 + Math.floor(i / 4) * r, 62, r, duSon(S, g), { teinte, id: g.id }));
}
let Mo_SONS = {}; export const donnerSons = (s) => { Mo_SONS = s; };
/** À l'arrêt, faire entendre le son qu'on vient de prendre. */
function essayer(S) { const q = piste(S), a = Mo.M.accords[0]; if (q.type === 'DRUMS') [0, 1, 2].forEach((f, k) => setTimeout(() => { dire({ frappe: { i: S.i, f, force: 0.9 } }); taper(f, 0.9); }, k * 170)); else if (q.type !== 'LOOP') toucher(S, { n: q.type === 'CHORDS' ? Mo.plaque(a, q.oct) : q.type === 'BASS' ? [Mo.basse(a, 0, q.oct)] : [Mo.melodie(4, q.oct)], f: 0.85 }); }
function feuilleSons(X, y, h) {
  const { E, S } = X, q = piste(S), s = son(q), teinte = COUL[S.i], L = q.type === 'DRUMS' ? KITS.map((k) => [k]) : FAMILLES[q.type] ?? [], n = Math.ceil(L.length / 2), r = Math.min(44, (h - 30) / n); L.forEach(([nom, de], i) => { const x = 4 + (i >= n ? 126 : 0), yy = y + (i % n) * r, la = nom === s.nom, w = mot(E, x + 10, yy + r / 2 - 6, nom, { n: la ? BLANC : CLAIR }); if (la) sous(E, x + 10, x + 10 + w, yy + r / 2 + 9, { n: BLANC, teinte }); X.cible(x, yy, 122, r, { nom: `son ${nom}`, faire: () => { if (la) { S.feuille = null; return; } garder(); if (q.type === 'DRUMS') q.sons.DRUMS = { nom, kit: i }; else q.sons[q.type] = { nom, p: [...Mo_SONS[de]] }; sync(S); if (!S.joue) essayer(S); } }); });
  mot(E, 128, y + h - 20, 'DONE', { n: BLANC, a: 'c' }); X.cible(4, y + h - 30, 248, 30, { nom: 'DONE', faire: () => { S.feuille = null; } });
}
function feuilleEffets(X, y, h) {
  const { E, S } = X, q = piste(S), la = q.fx[S.slot]?.nom, r = h / 7; [...EFFETS, [null, 'NONE']].forEach(([id, nom], k) => { const x = 4 + (k % 4) * 62, yy = y + Math.floor(k / 4) * r; choix(E, x + 31, yy + r / 2 - 5, nom, id === (la ?? null) && (id !== null || !la), { teinte: COUL[S.i], n: id ? CLAIR : MOT }); X.cible(x, yy, 62, r, { nom: `prendre ${nom}`, faire: () => { if (id === la) { S.feuille = null; return; } garder(); q.fx[S.slot] = id ? { nom: id, v: [...FICHES[id].repos.v] } : null; S.croix = null; if (!id) S.feuille = null; sync(S); if (!S.joue) essayer(S); } }); });
  mot(E, 4 + 2.5 * 62, y + 6.5 * r - 5, 'DONE', { n: BLANC, a: 'c' }); X.cible(128, y + 6 * r, 124, r, { nom: 'DONE', faire: () => { S.feuille = null; } });
}
/** CHORDS : la suite que tous les bras suivent. En pointillé, ce qui viendrait bien après. */
function pageAccords(X, y, h) {
  const { E, S } = X, M = Mo.M, L = M.accords, A0 = L[(S.accord = Math.min(S.accord, L.length - 1))], T = Mo.longueur(), joue = S.joue ? accordAu(S.t).rang : -1, r = [0.2, 0.225, 0.155, 0.235, 0.185].map((k) => k * h), Y = r.reduce((a, k) => [...a, a.at(-1) + k], [y]), tout = () => syncTout(S);
  let x = 4; const large = L.length < 8 ? 220 : 248; L.forEach((a, i) => { const w = (large * a.l) / T, la = i === S.accord, nom = nomAccord(a), z = largeurNombre(nom, 2) <= w - 8 ? 2 : 1.3, m = Y[0] + r[0] / 2; if (largeurNombre(nom, 2, z) <= w - 4) nombre(E, x + 5, m - 4.5 * z - 2, nom, { r: 2, z, n: la || i === joue ? BLANC : MOT }); else lib(E, x + 4, m - 5, court(nom, w - 6), { n: la || i === joue ? BLANC : MOT }); trait(E, [[x + 1, Y[1] - 9], [x + 1, Y[1] - 5], [x + w - 4, Y[1] - 5]], la ? BLANC : i === joue ? CLAIR : FOND, { gras: la ? 1.1 : 0.8 }); if (i === joue) grain(E, x + 1 + (w - 6) * (accordAu(S.t).fait / a.l), Y[1] - 5, BLANC, 1.4); X.cible(x, Y[0], w, r[0], { nom: `accord ${i + 1}`, faire: () => { S.accord = i; S.degre = false; S.croix = null; if (!S.joue) entendreAccord(S); }, glisser: (d, v0) => { garder(`acc${i}`); S.accord = i; a.l = borne(Math.round((v0 + d * 0.25) / 4) * 4, 4, 32); tout(); }, valeur: () => a.l }); x += w; });
  if (L.length < 8) { plus(E, 240, Y[0] + r[0] / 2, CLAIR); X.cible(226, Y[0], 28, r[0], { nom: 'un accord de plus', faire: () => { garder(); L.splice(S.accord + 1, 0, { d: Mo.ensuite(A0)[0], q: A0.q, inv: 0, l: 16 }); S.accord++; S.degre = true; tout(); } }); }
  const suites = Mo.ensuite(L[mod(S.accord - 1, L.length)]); ROMAINS.forEach((ro, d) => { const l = 248 / 7, cx = 4 + (d + 0.5) * l, la = d === A0.d, dit = nomAccord({ d, q: 'TRIAD', inv: 0 }), z = Math.min(1.6, (l - 7) / largeurNombre(dit, 2, 1)), m = Y[1] + r[1] / 2; lib(E, cx, m - 15, ro, { n: la ? BLANC : FAIBLE, a: 'c' }); nombre(E, cx, m + 5 - 4.5 * z, dit, { r: 2, z, n: la ? BLANC : CLAIR, a: 'c' }); if (la) sous(E, cx - 11, cx + 11, m + 16, { n: BLANC, teinte: ROSE }); else if (suites.includes(d)) trait(E, [[cx - 11, m + 16], [cx + 11, m + 16]], CLAIR, { tirets: [2, 2.4], gras: 0.8 }); X.cible(4 + d * l, Y[1], l, r[1], { nom: `degré ${ro}`, faire: () => { garder(); A0.d = d; S.degre = true; S.croix = null; tout(); if (!S.joue) entendreAccord(S); } }); });
  COULEURS.forEach((c, k) => { const l = 248 / 5; choix(E, 4 + (k + 0.5) * l, Y[2] + r[2] / 2 - 6, c, A0.q === c, { teinte: ROSE, n: CLAIR }); X.cible(4 + k * l, Y[2], l, r[2], { nom: `couleur ${c}`, faire: () => { garder(); A0.q = c; S.degre = false; tout(); if (!S.joue) entendreAccord(S); } }); });
  [[lie('BEATS', { get x() { return A0.l / 4; }, set x(v) { A0.l = v * 4; } }, 'x', { de: 1, a: 8 }), 'accord.l'], [lie('INVERT', A0, 'inv', { de: 0, a: 3 }), 'accord.inv'], [lie('KEY', M, 'tonique', { choix: NOTES }), 'accord.ton'], [lie('SCALE', M, 'gamme', { choix: Object.keys(GAMMES), vals: Object.keys(GAMMES) }), 'accord.gamme']].forEach(([q, id], k) => regl(X, 4 + k * 62, Y[3], 62, r[3], q, { teinte: ROSE, id, apres: tout }));
  const m = Y[4] + r[4] / 2 - 5; [['MOVE LEFT', 46, () => { if (!S.accord) return; garder(); [L[S.accord - 1], L[S.accord]] = [L[S.accord], L[S.accord - 1]]; S.accord--; tout(); }], ['MOVE RIGHT', 128, () => { if (S.accord >= L.length - 1) return; garder(); [L[S.accord + 1], L[S.accord]] = [L[S.accord], L[S.accord + 1]]; S.accord++; tout(); }], ['REMOVE', 210, () => { if (L.length < 2) return; garder(); L.splice(S.accord, 1); S.accord = Math.max(0, S.accord - 1); tout(); }]].forEach(([nom, cx, f]) => { lib(E, cx, m, nom, { n: CLAIR, a: 'c' }); X.cible(cx - 41, Y[4], 82, r[4], { nom, faire: f }); });
}
const entendreAccord = (S) => { const i = Mo.M.pistes.findIndex((q) => q?.type === 'CHORDS'); if (i >= 0) toucher(S, { n: Mo.plaque(Mo.M.accords[S.accord], Mo.M.pistes[i].oct), f: 0.85 }, i); };
/** LIVE, SCENES : une ligne par scène, une colonne par bras. Le nom lance la ligne entière ; une case, ce bras seul. À la mesure. */
function pageScenes(X, y, h) {
  const { E, S } = X, M = Mo.M, he = 26, r = (h - he) / M.scenes.length, x0 = 58, w = 24.2; M.pistes.forEach((q, i) => { if (q) (q.coupe ? barre : mot)(E, x0 + (i + 0.5) * w, y + 8, court(q.nom, 21, 1.05), { z: 1.05, a: 'c', n: q.coupe ? FAIBLE : MOT }); X.cible(x0 + i * w, y, w, he, { nom: `couper ${i + 1}`, faire: () => A.couper(S, i) }); });
  M.scenes.forEach((s, k) => { const yy = y + he + k * r, m = yy + r / 2, la = S.scene === k, att = S.attente === k; mot(E, 6, m - 10, s.nom, { n: la ? BLANC : att ? BLANC : CLAIR, z: 1.7 }); lib(E, 6, m + 3, `${s.mesures} BARS`, { n: FAIBLE, z: 1.2 }); if (la || att) sous(E, 6, 6 + largeurMot(s.nom, 1.7), m + 14, { n: BLANC, attend: att }); X.cible(0, yy, x0, r, { nom: `scène ${s.nom}`, faire: () => A.scene(S, k) });
    s.clips.forEach((c, i) => { const q = M.pistes[i], cx = x0 + (i + 0.5) * w; if (!q) return; const joue = la && M.joue[i] === c && c >= 0, attend = S.attenteClips[i] !== undefined && la && S.attenteClips[i] === c; if (c < 0) { grain(E, cx, m, 3, 0.9); } else { mot(E, cx, m - 6, LETTRES[c], { a: 'c', n: joue ? BLANC : la ? MOT : FAIBLE }); if (joue || attend) sous(E, cx - 7, cx + 7, m + 9, { n: BLANC, teinte: COUL[i], attend }); }
      X.cible(x0 + i * w, yy, w, r, { nom: `case ${k + 1}.${i + 1}`, faire: () => { if (la) { garder(); s.clips[i] = c >= 3 ? -1 : c + 1; A.poser(S, i, s.clips[i]); } else A.poser(S, i, c); }, long: () => { garder(); s.clips[i] = c < 0 ? 0 : -1; if (la) A.poser(S, i, s.clips[i]); } }); }); });
}
/** LIVE, TOUCH : un doigt, deux axes, sur les bras qu'on vise. */
const AXES = { FILTER: ['DARK', 'BRIGHT', 'RESO'], ECHO: ['SHORT', 'LONG', 'REPEATS'], CRUSH: ['CLEAN', 'DIRTY', 'BITS'], SPACE: ['ROOM', 'ENDLESS', 'AMOUNT'] };
function pageTouch(X, y, h) {
  const { E, S } = X, hl = 30; Object.keys(AXES).forEach((g, k) => { choix(E, 35 + k * 62, y + hl / 2 - 6, g, g === S.geste, { n: CLAIR }); X.cible(4 + k * 62, y, 62, hl, { nom: `geste ${g}`, faire: () => { S.geste = g; S.xy = null; } }); });
  const y0 = y + hl, H = h - hl * 2, cx = 128, cy = y0 + H / 2 - 4, [a, b] = [116, H / 2 - 20], P = S.xy, [g, d, ha] = AXES[S.geste]; for (const [p, q] of [[[cx - a, cy], [cx + a, cy]], [[cx, cy - b], [cx, cy + b]]]) { trait(E, [p, q], FOND, { gras: 0.6 }); for (const [u, w] of [p, q]) trait(E, p[0] === q[0] ? [[u - 3, w], [u + 3, w]] : [[u, w - 3], [u, w + 3]], MOT, { gras: 0.6 }); }
  lib(E, 8, y0 + H - 13, g, { n: FAIBLE }); lib(E, 248, y0 + H - 13, d, { n: FAIBLE, a: 'd' }); lib(E, cx + 8, y0 + 5, ha, { n: FAIBLE }); if (P) { const x = cx - a + P[0] * 2 * a, yy = cy + b - P[1] * 2 * b; trait(E, [[cx, cy], [x, yy]], CLAIR, { gras: 0.6 }); for (const [R, n] of [[20, 4], [14, 7], [8, 15]]) { if (R === 8) E.vider(x - 8, yy - 8, 16, 16); rond(E, x, yy, R, n); } } else rond(E, cx, cy, 5, MOT);
  X.cible(0, y0, 256, H, { nom: 'surface', tenirA: (u, v) => { S.xy = [borne((u - cx + a) / (2 * a)), borne((cy + b - v) / (2 * b))]; dire({ geste: [S.geste, ...S.xy] }); }, lacher: () => { S.xy = null; dire({ lache: S.geste }); } }); bras(X, y + h - hl, hl, { vise: S.vise });
}
/** LIVE, MIX : une tranche par bras. */
function pageMix(X, y, h) {
  const { E, S } = X, M = Mo.M, w = 31, hb = 28, y0 = y + 42, y1 = y + h - hb * 2 - 8; for (let i = 0; i < 8; i++) {
    const q = M.pistes[i], cx = 4 + (i + 0.5) * w; if (!q) { grain(E, cx, y + 12, 3, 1); continue; } const muet = q.coupe || (S.seul >= 0 && S.seul !== i), t = muet ? null : COUL[i], yv = y1 - (q.vol / 100) * (y1 - y0), nv = borne((S.niveaux[i] ?? 0) * 2.4); (muet ? barre : mot)(E, cx, y + 7, court(q.nom, 29), { z: 1.5, a: 'c', n: muet ? FAIBLE : i === S.i ? BLANC : CLAIR }); lib(E, cx, y + 24, String(q.vol), { n: muet ? FAIBLE : BLANC, a: 'c' });
    trait(E, [[cx, y0], [cx, y1]], 3, { gras: 0.6 }); trait(E, [[cx, yv], [cx, y1]], muet ? FAIBLE : BLANC, { gras: 0.9, teinte: t }); if (nv > 0.02) trait(E, [[cx + 6, y1], [cx + 6, y1 - nv * (y1 - y0)]], CLAIR, { gras: 0.8, teinte: t }); E.vider(cx - 9, yv - 3, 18, 6); trait(E, [[cx - 8, yv], [cx + 8, yv]], muet ? MOT : BLANC, { gras: 1.5 });
    X.cible(4 + i * w, y, w, y1 - y + 6, { nom: `volume ${i + 1}`, tenirA: (u, v, debut) => { garder(debut ? null : `vol${i}`); S.i = i; q.vol = Math.round(borne((y1 - v) / (y1 - y0)) * 100); sync(S, i); } });
    choix(E, cx, y1 + 8 + hb / 2 - 5, 'M', q.coupe, { n: MOT }); X.cible(4 + i * w, y1 + 7, w, hb, { nom: `couper ${i + 1}`, faire: () => A.couper(S, i) }); choix(E, cx, y1 + 8 + hb * 1.5 - 5, 'S', S.seul === i, { n: MOT, teinte: COUL[i] }); X.cible(4 + i * w, y1 + 7 + hb, w, hb, { nom: `seul ${i + 1}`, faire: () => A.seul(S, i) });
  }
}
function pageVue(X, y, h) { const { E, S } = X, r = (h - 28) / 4; VUES.forEach(([, nom], k) => { const x = 4 + (k % 3) * 82.6, yy = y + Math.floor(k / 3) * r; choix(E, x + 41, yy + r / 2 - 6, nom, k === S.visuel, { z: 2, n: MOT }); X.cible(x, yy, 82.6, r, { nom: `vue ${nom}`, faire: () => { S.visuel = k; } }); }); lib(E, 128, y + h - 20, 'TURN YOUR PHONE', { n: CLAIR, a: 'c' }); }
/** Le morceau : son temps, sa tonalité ; en ouvrir un, le garder, le partager. */
function feuilleMorceau(X, y, h) {
  const { E, S } = X, M = Mo.M, r = Math.min(54, h * 0.26), tout = () => syncTout(S); [[lie('TEMPO', M, 'tempo', { de: 60, a: 200 }), 'm.tempo'], [lie('SWING', M, 'swing', { de: 50, a: 70 }), 'm.swing'], [lie('KEY', M, 'tonique', { choix: NOTES }), 'm.ton'], [lie('SCALE', M, 'gamme', { choix: Object.keys(GAMMES), vals: Object.keys(GAMMES) }), 'm.gamme']].forEach(([q, id], k) => regl(X, 4 + k * 62, y, 62, r, q, { id, apres: tout }));
  const L = [['TAP', 'THE TEMPO', () => { const t = performance.now(); S.tap = [...S.tap.filter((q) => t - q < 2400), t]; if (S.tap.length > 2) { garder('tap'); M.tempo = Math.round(borne(60000 / ((t - S.tap[0]) / (S.tap.length - 1)), 60, 200)); tout(); } }], ['NEW', 'AN EMPTY SONG', () => { garder(); Mo.vide(); S.seul = -1; S.scene = 0; S.i = 0; S.feuille = null; S.page.compo = 0; demarrer(S); dire({ aller: { clips: Object.fromEntries(Mo.M.joue.map((c, i) => [i, c])) } }); moment(S, 'annonce-pousse', { rang: 1 }); }], ['SAVE', 'ON THIS PHONE', () => { try { localStorage.setItem('takotakt-iphone-1', JSON.stringify(Mo.M)); moment(S, 'annonce-coffre', { nom: M.nom }, 12); } catch { moment(S, 'annonce-oups', { quoi: 'NOT SAVED' }, 10); } }], ['OPEN', 'THE SAVED ONE', () => { let x = null; try { x = JSON.parse(localStorage.getItem('takotakt-iphone-1')); } catch { /* rien de gardé */ } if (!x?.pistes) { moment(S, 'annonce-oups', { quoi: 'NO SONG' }, 10); return; } garder(); Mo.remettre(x); S.seul = -1; S.feuille = null; demarrer(S); moment(S, 'pieuvre-attend', { morceau: x.nom }, 8); }], ['SHARE', 'WAV, STEMS, MIDI', null], ['SETTINGS', 'MAC, DS, THE LAB', null]], y0 = y + r + 4, rr = (h - r - 4 - 30) / 3;
  L.forEach(([nom, quoi, f], k) => { const x = 4 + (k % 2) * 124, m = y0 + (Math.floor(k / 2) + 0.5) * rr; mot(E, x + 14, m - 11, nom, { n: f ? BLANC : MOT }); lib(E, x + 14, m + 4, quoi, { n: FAIBLE, z: 1.2 }); X.cible(x, m - rr / 2, 124, rr, { nom, faire: f ?? (() => {}) }); }); mot(E, 128, y + h - 20, 'DONE', { n: BLANC, a: 'c' }); X.cible(4, y + h - 30, 248, 30, { nom: 'DONE', faire: () => { S.feuille = null; } });
}

// --- Le dessin du haut -----------------------------------------------------------------------------------------------
/** Lequel, et ses valeurs. Il montre ce qu'on règle ; sinon, ce qui joue. Rend [nom, état, dossier, mots]. */
function lequel(S, notes) {
  const M = Mo.M, t = S.joue ? secondes(S.t) : secondes(8.2), q = piste(S), s = q && son(q), page = S.page[S.mode], N = q ? (notes[q.nom] ?? MUET) : MUET, P = 'pupitre', vit = { t };
  if (S.moment) return [S.moment.nom, { ...S.moment.etat, t: secondes(S.horloge - S.moment.de) }, P];
  if (S.feuille === 'morceau') return ['metronome', { v: [M.tempo, M.swing, M.tonique, Object.keys(GAMMES).indexOf(M.gamme) === 1 ? 0 : 1], actif: { 'm.tempo': 0, 'm.swing': 1, 'm.ton': 2, 'm.gamme': 3 }[S.croix] ?? -1, ...vit }, P];
  if (S.feuille === 'neuf') return ['annonce-pousse', { rang: S.i + 1, t: secondes(4) }, P];
  if (S.feuille === 'bras') return [INSTRUMENT[q.type], { piste: q.nom, son: s.nom, notes: N, ...vit }, P];
  if (S.feuille === 'sons' && q.type !== 'DRUMS') { const k = (FAMILLES[q.type] ?? []).findIndex((f) => f[0] === s.nom); return ['ciel', { v: [TYPES.indexOf(q.type), Math.max(0, k) % 10, 0, 0], nom: s.nom, famille: q.type, piste: q.nom, sons: Array(9).fill(10), t: 0.3 }, 'dessins-ds']; }
  const fx = (f) => [f.nom, { v: f.v, piste: q.nom, actif: +(String(S.croix).match(/^fx\.(\d)/)?.[1] ?? -1), nom: q.nom, ...vit }, P];
  if (S.feuille === 'effets') return q.fx[S.slot] ? fx(q.fx[S.slot]) : ['lampions', { v: [S.slot + 1, 0, 0, 0], chaine: Array(8).fill([0, 0, 0, 1]), piste: 0, nom: q.nom, ...vit }, P];
  if (S.mode === 'live') {
    if (page === 0) { const sc = M.scenes[S.scene], a = S.attente !== null; return ['roue', { v: [a ? S.attente : mod(S.scene + 1, M.scenes.length), 0, sc.mesures, sc.energie - 50], noms: M.scenes.map((x) => x.nom), joue: S.scene, fait: S.joue ? mod((S.t - S.mesure0) / 16, sc.mesures) : 0, t }, P]; }
    if (page === 1) { const p = S.xy ?? { FILTER: [0.5, 0.2], ECHO: [0.4, 0.5], CRUSH: [0, 0], SPACE: [0.3, 0.3] }[S.geste], [nom, v] = { FILTER: ['cafe', [p[0] < 0.5 ? 1 : 2, Math.round(p[0] < 0.5 ? 120 * 110 ** (p[0] * 2) : 30 * 160 ** (p[0] * 2 - 1)), Math.round(12 + 70 * p[1]), 12]], ECHO: ['ricochets', [Math.round((15000 / M.tempo) * [1, 2, 3, 4, 6, 8][Math.min(5, Math.floor(p[0] * 6))]), Math.round(30 + 66 * p[1]), 0, 85]], CRUSH: ['colline', [Math.round(12 - 9 * p[1]), Math.round(30000 * 0.045 ** p[0]), 0, 100]], SPACE: ['cathedrale', [4, 100, Math.round(1 + 14 * p[0]), Math.round(25 + 75 * p[1])]] }[S.geste]; return [nom, { v, actif: S.xy ? -1 : -1, piste: '', ...vit }, P]; }
    if (page === 2) return ['bras-mixage', { v: [Math.max(0, M.pistes.filter(Boolean).indexOf(q)), Math.round(40 * Math.log10(Math.max(0.03, (q?.vol ?? 80) / 80))), Math.round((q?.pan ?? 0) * 100), 0], noms: M.pistes.filter(Boolean).map((x) => x.nom), volumes: M.pistes.filter(Boolean).map((x) => Math.max(-60, Math.round(40 * Math.log10(Math.max(0.03, x.vol / 80))))), panos: M.pistes.filter(Boolean).map((x) => Math.round(x.pan * 100)), coupees: M.pistes.filter(Boolean).map((x) => +x.coupe), ...vit }, P];
    return vue(S, t);
  }
  if (page === 0) return ['tablette-joue', { noms: M.pistes.filter(Boolean).map((x) => x.nom), coupees: M.pistes.map((x, i) => [x, i]).filter(([x]) => x).map(([x, i]) => +(x.coupe || M.joue[i] < 0 || (S.seul >= 0 && S.seul !== i))), choisie: Math.max(0, M.pistes.filter(Boolean).indexOf(q)), joue: +S.joue, ...vit }, P];
  if (page === 3) {
    const k = S.joue ? accordAu(S.t).rang : S.accord, a = M.accords[k], fond = (x) => mod(M.tonique + Mo.composer(x)[0], 12), sorte = (x) => { const n = nomAccord(x).slice(NOTES[fond(x)].length); return { '': 0, m: 1, 7: 2, MAJ7: 3, m7: 4, mMAJ7: 4, DIM: 5, DIM7: 5, SUS: 8, 9: 10, m9: 11, 5: 0 }[n] ?? 0; };
    if (S.degre) { const A0 = M.accords[S.accord], suites = Mo.ensuite(A0).map((d) => [nomAccord({ d, q: 'TRIAD', inv: 0 }), ROMAINS[d]]), apr = M.accords[(S.accord + 1) % M.accords.length]; return ['poteau', { accord: nomAccord(A0), degre: ROMAINS[A0.d], suites, vient: Mo.ensuite(A0).indexOf(apr.d), ...vit }, 'dessins-neufs']; }
    return ['flute', { v: [k + 1, fond(a), sorte(a), a.inv], actif: { 'accord.inv': 3, 'accord.ton': 1 }[S.croix] ?? -1, suite: M.accords.map((x) => [fond(x), sorte(x), x.inv]), coups: [], ...vit }, P];
  }
  if (!q) return ['annonce-pousse', { rang: S.i + 1, t: secondes(4) }, P];
  const duSon_ = typeof S.croix === 'number' && s.p, p = duSon_ || page === 2 ? s.p : null, entendu = p && S.tient !== null ? p.map((v, k) => clip(S).pas[S.tient]?.verr?.[k] ?? v) : p;
  if (page === 1) {
    if (S.tient !== null && p === null && s.p) { /* un pas tenu : le réglage qu'on tournera */ const v = s.p.map((x, k) => clip(S).pas[S.tient]?.verr?.[k] ?? x); return dessinDuSon('FILTER', v, 9); }
    if (duSon_) return dessinDuSon(Object.keys(GROUPES).find((g) => GROUPES[g].some((x) => x.id === S.croix)), entendu, S.croix);
    const C = clip(S), n = ici(S), a = table(S)[n], b = S.vue * 16;
    if (q.type === 'DRUMS') return ['vague', { v: [S.pas + 1, S.fut, a?.v ?? 100, a?.r ?? 1], actif: { 'pas.v': 2, 'pas.r': 3 }[S.croix] ?? -1, motif: FUTS.map((_, f) => Array.from({ length: 16 }, (_, j) => { const x = C.futs[f]?.[b + j]; return x ? String(Math.max(1, Math.round((x.v / 127) * 9))) : '.'; }).join('')), rolls: Object.fromEntries(FUTS.flatMap((_, f) => Object.entries(C.futs[f] ?? {}).filter(([j, x]) => x.r > 1 && j >= b && j < b + 16).map(([j, x]) => [`${f}-${j - b}`, x.r]))), mesure: [S.vue, C.n / 16], t: S.joue ? secondes(mod(S.t, 16)) : secondes(14) }, P];
    if (q.type === 'ARP') return ['grenouille', { v: [q.ordre, q.etendue, [3, 4][q.vite], 0], actif: { 'piste.ordre': 0, 'piste.etendue': 1, 'piste.vite': 2 }[S.croix] ?? -1, tenues: Mo.plaque(M.accords[accordAu(S.t).rang], q.oct), ...vit }, P];
    if (q.type === 'LOOP') { const F = s.forme ? Array.from({ length: 56 }, (_, k) => s.forme[Math.floor((k * 64) / 56)]) : Array(56).fill(0.03), sl = a?.s ?? 0; return ['ciseaux', { v: [Math.round((sl / 16) * 100), Math.round(((sl + 1) / 16) * 100), a?.sens ?? 0, Math.round((a?.v ?? 100) / 1.27)], actif: { 'pas.s': 0, 'pas.sens': 2, 'pas.v': 3 }[S.croix] ?? -1, forme: F, lecture: -1, ...vit }, P]; }
    if (q.type === 'CHORDS') return ['tulipes', { v: [S.pas + 1, a?.v ?? 100, a?.l ?? 1, a?.c ?? 100], actif: { 'pas.v': 1, 'pas.l': 2, 'pas.c': 3 }[S.croix] ?? -1, coups: Object.entries(C.pas).filter(([j]) => j >= b && j < b + 16).map(([j, x]) => ({ p: j - b, f: x.v / 127, l: x.l, c: x.c })), mesure: S.vue + 1, mesures: C.n / 16, t: S.joue ? secondes(mod(S.t, C.n)) : secondes(14) }, 'dessins-neufs', null, S.joue ? 0 : 1];
    const L = Object.entries(C.pas).filter(([j]) => j >= b && j < b + 16).map(([j, x]) => ({ p: j - b, n: q.type === 'BASS' ? Mo.basse(M.accords[accordAu(+j).rang], x.deg ?? 0, q.oct) : Mo.melodie(x.n ?? 0, q.oct), l: x.l, f: x.v / 127 })), rang = L.findIndex((x) => +x.p === S.pas); L.forEach((x) => { x.p = +x.p; });
    return ['oiseaux', { v: [S.pas + 1, L[rang]?.n ?? L[0]?.n ?? 60, L[rang]?.l ?? 1, Math.round((L[rang]?.f ?? 0.79) * 127)], actif: { 'pas.deg': 1, 'pas.l': 2, 'pas.v': 3 }[S.croix] ?? -1, notes: L, rang, mesure: S.vue + 1, mesures: C.n / 16, gamme: GAMMES[M.gamme].map((x) => mod(x + M.tonique, 12)), t: S.joue ? secondes(mod(S.t, C.n)) : secondes(14) }, P];
  }
  if (S.groupe === 'FX') return q.fx[S.slot] ? fx(q.fx[S.slot]) : ['lampions', { v: [S.slot + 1, 0, 0, 0], chaine: q.fx.map((f) => (f ? [1, 80, 60, 1] : [0, 0, 0, 1])).concat(Array(6).fill([0, 0, 0, 1])), piste: 0, nom: q.nom, ...vit }, P];
  if (!s.p) return [INSTRUMENT[q.type], { piste: q.nom, son: s.nom, notes: N, ...vit }, P];
  const R = dessinDuSon(S.groupe, entendu, S.croix); if (S.joue) R[1].t = t; return R;
}
const vue = (S, t) => { const M = Mo.M; return [VUES[S.visuel][0], { nb: Math.max(1, Mo.nb()), jouent: M.pistes.map((q, i) => +(!!q && !q.coupe && M.joue[i] >= 0)), energie: M.scenes[S.scene].energie / 100, scenes: [M.scenes[S.scene].nom, M.scenes[mod(S.scene + 1, M.scenes.length)].nom], t }, 'pupitre']; };
/** Ce que fait un doigt sur le dessin. */
function surLeDessin(S, R) {
  if (S.moment && S.horloge - S.moment.de > 3) return { nom: 'dessin', faire: () => { S.moment = null; } }; if (S.feuille && !['effets', 'morceau'].includes(S.feuille)) return null; const page = S.page[S.mode], q = piste(S);
  if (S.mode === 'live') return page === 3 ? { nom: 'dessin', faire: () => { S.visuel = (S.visuel + 1) % VUES.length; } } : null;
  if (page === 0 && !S.feuille) { const L = Mo.M.pistes.map((x, i) => (x ? i : -1)).filter((i) => i >= 0), n = L.length, l = n > 4 ? (n > 6 ? 102 : 98) / (n - 1) : 31; return { nom: 'dessin', faire: null, tenirA: (x) => { const k = borne(Math.round((x * 128 - 64) / l + (n - 1) / 2), 0, n - 1); if (L[k] !== S.i) A.choisir(S, L[k]); } }; }
  // un pas tenu (ou un réglage déjà pris dans SOUND) : on tourne le son de ce pas
  if (page === 1 && !S.feuille && q && son(q).p && (S.tient !== null || typeof S.croix === 'number')) { const id = typeof S.croix === 'number' ? S.croix : 9, r = duSon(S, PAR_ID[id]), au = r.choix ? r.choix.length - 1 : r.a; return { nom: 'dessin', glisser: (d, v0) => { garder(`v${id}`); r.v = borne(Math.round(v0 + (d * au) / 180), 0, au); sync(S); }, valeur: () => r.v }; }
  if (page === 1 && !S.feuille && q && !S.croix && ['CHORDS', 'BASS', 'MELODY', 'DRUMS'].includes(q.type)) { const [x0, l] = q.type === 'CHORDS' ? [8, 7.5] : q.type === 'DRUMS' ? [4, 8] : [12, 7]; return { nom: 'dessin', tenirA: (x) => { S.pas = borne(Math.round((x * 128 - x0) / l), 0, 15); } }; }
  const c = R.find((o) => o.nom === `réglage ${S.croix}`) ?? R.find((o) => o.reglage); return c ? { nom: 'dessin', glisser: (d, v0) => c.glisser(d * 0.5, v0), valeur: c.valeur } : null;
}

// --- Tout ------------------------------------------------------------------------------------------------------------
const PAGES = { compo: [pageBras, (X, y, h) => (['MELODY', 'DRUMS'].includes(piste(X.S)?.type) ? pageGrille : pagePas)(X, y, h), pageSon, pageAccords], live: [pageScenes, pageTouch, pageMix, pageVue] }, FEUILLES = { bras: feuilleBras, neuf: feuilleBras, sons: feuilleSons, effets: feuilleEffets, morceau: feuilleMorceau };
/** Ce que demande chaque page : sa place à elle (elle prend ce qui reste), la bande, les bras. */
function besoins(S) { const f = S.feuille; if (f === 'morceau') return [190, 0, 0]; if (f) return [f === 'effets' ? 200 : 190, 0, 1]; const p = S.page[S.mode]; if (S.mode === 'live') return [[206, 170, 206, 150][p], 46, 0]; const q = piste(S); if (p === 0) return [272, 0, 0]; if (p === 3) return [196, 58, 0]; if (!q) return [190, 0, 1]; if (p === 1) return q.type === 'MELODY' ? [226, 0, 1] : q.type === 'DRUMS' ? [196, 54, 1] : [172, q.type === 'CHORDS' ? 54 : 58, 1]; return [150, 58, 1]; }
/** Il y a toujours un bras choisi ; quand il n'en reste aucun, on en demande un. */
function presente(S) { if (piste(S) || S.feuille === 'neuf') return; const k = Mo.M.pistes.findIndex(Boolean); if (k >= 0) { S.i = k; S.vue = 0; S.croix = null; if (S.feuille && S.feuille !== 'morceau') S.feuille = null; } else if (S.feuille !== 'morceau') { S.mode = 'compo'; S.i = 0; S.feuille = 'neuf'; } }
/** Dessine tout sur `c`, `w` × `h` points, `d` pixels par point ; rend ce qui se touche, en points. Couché : la scène, rien d'autre. */
export function composer(c, S, { w, h, d = 2, marges = { h: 0, b: 0, g: 0, d: 0 } }) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w * d, h * d); presente(S); const C = [], notes = raconter(S);
  if (w > h) { const z = Math.min((w - marges.g - marges.d) / 128, (h - 8) / 64), E = new Ecran(c, { x: 0, y: 0, s: 1, d }), [nom, e, dos] = S.moment ? lequel(S, notes) : vue(S, S.joue ? secondes(S.t) : secondes(8.2)); dessin(E, nom, (w - 128 * z) / 2, (h - 64 * z) / 2, e, { z, dossier: dos }); C.push({ x: 0, y: 0, l: w, h, nom: 'la scène', faire: () => { S.visuel = (S.visuel + 1) % VUES.length; } }); return { cibles: C, s: 1 }; }
  const s = Math.min(w / 256, (h - marges.h - marges.b) / 420), x0 = (w / s - 256) / 2, y0 = marges.h / s, H = (h - marges.h - marges.b) / s, mini = DOIGT / s, E = new Ecran(c, { x: x0, y: y0, s, d }), [bp, bb, br] = besoins(S), hc = Math.max(28, mini), hr = br ? Math.max(28, mini) : 0, ho = Math.max(36, mini);
  const reste = H - 20 - hc - hr - ho - bb - (bb ? 5 : 0), q0 = Math.min(1, Math.max(0.62, (reste - bp) / 128)), z = 1.9375 * q0, hd = 64 * z, AIR = borne((reste - bp - 126) / 6, 0, 7), yc = 20 + AIR + hd + 2, yr = yc + hc, yp = yr + hr, yo = H - ho, hb = bb ? Math.min(bb + 10, bb + Math.max(0, reste - bp - 128) * 0.3) : 0, yb = yo - hb - 2, hp = yb - (hb ? 3 : 0) - yp;
  const X = { E, S, cible(x, y, l, k, o) { C.push({ ...o, x: (x0 + x) * s, y: (y0 + y) * s, l: l * s, h: k * s, vers: (u, v) => [u / s - x0, v / s - y0] }); } };
  etat(X); charniere(X, yc, hc); if (hr) bras(X, yr, hr); (S.feuille ? FEUILLES[S.feuille] : PAGES[S.mode][S.page[S.mode]])(X, yp, hp); if (hb) bande(X, yb, hb); barreDuBas(X, yo, ho);
  // le dessin vient en dernier : la page a pu changer ce qu'il montre
  const [nom, e, dossier, mots, cache] = lequel(S, notes), xd = (256 - 128 * z) / 2, yd = 20 + AIR; if (nom.startsWith('vue-') || nom.startsWith('joue-') || S.moment) pour(-1); if (['pupitre'].includes(dossier) && EFFETS.some((x) => x[0] === nom)) pour(S.i); dessin(E, nom, xd, yd, e, { z, dossier, mots, cachette: cache ?? 0 }); pour(-1);
  const D = surLeDessin(S, C); if (D) { const [gx, gy, l, k] = [(x0 + xd) * s, (y0 + yd) * s, 128 * z * s, hd * s]; C.push({ ...D, x: gx, y: gy, l, h: k, vers: (u, v) => (D.tenirA ? [(u - gx) / l, (v - gy) / k] : [u / s, v / s]) }); }
  return { cibles: C, s, q0 };
}
/** Ce que le moteur annonce : une scène posée, une boucle attrapée. */
export function nouvelle(S, n) {
  if (n.pose) { if (n.pose.scene !== undefined) { S.scene = n.pose.scene; S.attente = null; S.mesure0 = Math.round(S.t / 16) * 16; } for (const [i, k] of Object.entries(n.pose.clips ?? {})) { Mo.M.joue[i] = k; delete S.attenteClips[i]; if (n.pose.scene !== undefined && k >= 0 && S.essai?.i !== +i) S.k[i] = k; } }
  if (n.capture !== undefined) { const q = Mo.M.pistes[n.capture]; if (q?.type === 'LOOP') { q.sons.LOOP = { nom: `${Mo.M.scenes[S.scene].nom} LOOP`, forme: n.forme }; moment(S, 'bocal', { quoi: 'CAPTURED', nom: '2 BARS' }, 10); } }
}
/** Le temps passe : la position vient du son ; sans lui, de la page. */
export function avancer(S, dt, la) {
  S.horloge += (dt * Mo.M.tempo) / 15; if (S.moment && S.horloge - S.moment.de > S.moment.dure) S.moment = null; if (!S.joue) { S.niveaux = la ? la.niveaux : S.niveaux; return; }
  if (la?.joue) { S.t = la.p; S.niveaux = la.niveaux; S.mesure0 = la.mesure0; } else S.t += (dt * Mo.M.tempo) / 15; const sc = Mo.M.scenes[S.scene]; if (S.mode === 'live' && S.attente === null && S.scene + 1 < Mo.M.scenes.length && (S.t - S.mesure0) / 16 >= sc.mesures - 0.9 && (S.t - S.mesure0) / 16 < sc.mesures) A.scene(S, S.scene + 1);
}
export const demarrer = (S) => { S.scene = Math.min(S.scene, Mo.M.scenes.length - 1); Mo.M.joue = [...Mo.M.scenes[S.scene].clips].map((c, i) => (Mo.M.pistes[i] ? Math.max(c, 0) : -1)); S.k = Mo.M.joue.map((c) => Math.max(0, c)); syncTout(S); Mo.M.pistes.forEach((q, i) => { if (q?.type === 'LOOP') { q.sons.LOOP = { nom: 'LISTENING', forme: null }; dire({ capturer: i }); } }); S.vise.forEach((v, i) => dire({ piste: i, vise: !!v })); };
export const sousDoigt = (cibles, x, y) => cibles.findLast((c) => x >= c.x && x < c.x + c.l && y >= c.y && y < c.y + c.h);
export const APPAREIL = { debout: { w: 393, h: 852, marges: { h: 59, b: 34, g: 0, d: 0 } }, couche: { w: 852, h: 393, marges: { h: 0, b: 0, g: 59, d: 59 } } };
void direId;
