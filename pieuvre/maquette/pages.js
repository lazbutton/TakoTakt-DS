// Les pages de TakoTakt DS, à leur place (la géométrie est celle de l'interface d'avant), au trait des dessins.
// `rendre(S)` dessine les deux écrans d'un état et rend ses cibles : { haut, bas, cibles } ; rien n'attend, rien n'est gardé.
//
// Les règles, les mêmes partout :
//  - l'écran du haut : la ligne d'état, UN dessin (248 × 124, blanc), une bande, le pied ;
//  - blanc : ce qui est choisi, ce qui joue ; gris : le reste ;
//  - la couleur dit QUI : une teinte par piste, toujours en trait fin (le souligné, les pas allumés, les jauges, un pad qui
//    sonne, ses voix) ; l'ambre dit ce qui ATTEND la mesure ; rien d'autre n'est en couleur ;
//  - souligné : celui qu'on a choisi parmi ses voisins (une piste, un fût, une page) ; l'onglet où l'on est : en blanc, sans trait ;
//  - un cadre : la croix est ici. Rien d'autre n'est encadré (un seul par écran au plus) : un bouton est son mot ou son icône ;
//  - un trait dessous : allumé (de la teinte de la piste) ; ambre, en tirets : ce qui attend la mesure ;
//  - barré : ce qui est coupé ;
//  - trois tailles de lettres : les libellés (7 pixels et demi), les noms (10), les valeurs en trait fin (18).
import { Ecran } from './ecran.js';
import { arc } from './dessins/toile.js';
import { bref } from './dessins/lettres.js';
import { secondes } from './dessins/musique.js';
import { AMBRE, AQUA, BLANC, BLEU, CLAIR, FAIBLE, FOND, LILAS, MENTHE, MOT, PICTOS, ROSE, barre, cadre, charger, dessin, forme, grain, largeurMot, largeurNombre, mot, nombre, rond, trait, vider } from './outils.js';
import { CARTE, DEGRES, GAMME_MAJEURE, KICK, MORCEAUX, NB_PAGES_SONS, NOTES, PISTES, RESEAUX, SONS, SOUS_PAGES, TEMPOS, TYPES, accordAu, casesDuSon, nomSousPage, sousPageSert, nomAccord, nomDeNote, notesAccord, sonnent } from './morceau.js';

// La géométrie du jeu (ui.c)
const BARRE_Y = 162, GRILLE_Y = 28, PAS_H = 27, LIGNE_Y = 89, PANNEAU_Y = 115, PANNEAU_H = 42;
const X8 = [4, 35, 66, 97, 130, 161, 192, 223], LARG5 = [50, 49, 50, 49, 50];
export const COUL = [ROSE, BLEU, MENTHE, LILAS, AQUA];
const ONGLETS = { compo: [['pas', 'STEPS'], ['accords', 'CHORD'], ['son', 'SOUND'], ['reglages', 'SETUP']], live: [['jouer', 'PLAY'], ['scenes', 'SCENES'], ['gestes', 'HOLD'], ['mixage', 'MIX']] };
// L'écran du haut a les marges de l'écran du bas : 4 pixels pour les traits (le dessin fait 248 × 124), 6 pour les mots (G_HAUT,
// D_HAUT), et son pied est à la hauteur des noms d'onglets
const DESSIN_X = 4, DESSIN_Y = 18, BANDE_Y = 147, PIED_Y = 180, G_HAUT = 6, D_HAUT = 250;
const CIBLES = ['CHORDS', 'BASS', 'ARP', 'MELODY', 'DRUMS', 'KICK', 'SNARE', 'HAT'];
const CARTONS = { INTRO: 'carton-intro', VERSE: 'carton-verse', CHORUS: 'carton-drop', BRIDGE: 'carton-break', OUTRO: 'carton-outro' };

/** Les dessins dont la maquette se sert : à charger avant le premier `rendre`. */
const DESSINS = [['pieuvre'], ['oiseaux'], ['grenouille'], ['flute'], ['escargot'], ['spirographe'], ['joue-piano'], ['goutte'], ['metronome'], ['coucou'], ['annonce-casque'], ['pieuvre-noeud'], ['vue-chef'], ['ficelle'],
  ['annonce-coffre'], ['annonce-carillon'], ['annonce-balai'], ['annonce-etire'], ['annonce-copie'], ['annonce-oups'], ['annonce-oeuf'], ['pieuvre-enregistre'], ['pieuvre-attend'], ['pieuvre-chut'], ['pieuvre-tape'], ['bouteille'], ['bocal'], ['yoyo'],
  ['carton-intro'], ['carton-verse'], ['carton-drop'], ['carton-break'], ['carton-outro'], ['vague', 'dessins-ds'], ['roue', 'dessins-ds'], ['iris', 'dessins-ds'], ['ciel', 'dessins-ds'], ['montagnes', 'dessins-ds'], ['ricochets', 'dessins-ds'], ['disques', 'dessins-ds'],
  ['tulipes', 'dessins-neufs'], ['poteau', 'dessins-neufs'], ['balance', 'dessins-neufs'], ['coquillages', 'dessins-neufs'], ['crayons', 'dessins-neufs'], ['canetons', 'dessins-neufs'], ['tenus', 'dessins-neufs'],
  ['bateau', 'dessins-ds'], ['patineur', 'dessins-ds'], ['colline', 'dessins-ds'], ['ampoule', 'dessins-ds'], ['plume', 'dessins-ds'], ['ciseaux', 'dessins-ds'], ['cactus', 'dessins-ds'], ['annonce-loupe'], ['kaleidoscope', 'dessins-ds'], ['phare', 'dessins-ds']];
let PLUME = null;   // ses minuscules : le clavier écrit avec
export const preparer = async () => { await Promise.all(DESSINS.map(([n, d]) => charger(n, d))); PLUME = await charger('plume', 'dessins-ds'); };

/** Un libellé (7 pixels et demi). */
const lib = (E, x, y, s, o = {}) => mot(E, x, y, s, { z: 1.5, ...o });
/** Un mot choisi parmi ses voisins : blanc et souligné (de la teinte de sa piste) ; sinon gris. `x` : son milieu. */
function choix(E, x, y, s, choisi, { z = 1.5, coupe = false, teinte = null } = {}) {
  const w = (coupe ? barre : mot)(E, x, y, s, { n: choisi ? BLANC : coupe ? FAIBLE : MOT, z, a: 'c' });
  if (choisi) trait(E, [[x - w / 2, y + 5 * z + 4], [x + w / 2, y + 5 * z + 4]], BLANC, { teinte });
  return w;
}
/** Le trait sous une chose : éteint (à peine visible), allumé d'une teinte, ou ambre et en tirets quand elle attend la mesure. */
const dessous = (E, x0, x1, y, { n = 3, teinte = null, attend = false } = {}) => trait(E, [[x0, y], [x1, y]], attend ? BLANC : n, { gras: n > 3 || attend ? 0.8 : 0.6, teinte: attend ? AMBRE : teinte, tirets: attend ? [3, 3] : null });
/** Un mot qu'on touche et qui mène ailleurs : le mot, puis un chevron. `x` : sa droite. */
const mene = (E, x, y, s, n = CLAIR) => { const w = largeurMot(s, 1.5); lib(E, x - 9, y, s, { n, a: 'd' }); trait(E, [[x - 5, y], [x - 1.5, y + 3.75], [x - 5, y + 7.5]], n, { gras: 0.8 }); return w; };
/** Une icône et son mot, calés à droite sur `x`. */
const aDroite = (E, x, y, s, icone, n = CLAIR) => { const w = largeurMot(s, 1.5); lib(E, x, y, s, { n, a: 'd' }); icone(E, x - w - 12, y + 4, n); };
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const position = (t) => `${Math.floor(t / 16) + 1}.${(Math.floor(t / 4) % 4) + 1}.${(Math.floor(t) % 4) + 1}`;

// --- Ce qu'on fait ---------------------------------------------------------------------------------------------------

/** Couper ou rétablir une cible (les quatre pistes, la batterie, les trois fûts). */
function basculer(S, k) { const o = k < 4 ? S.M.pistes[k] : k === 4 ? S.M.batterie : S.M.batterie.futs[k - 5]; o.coupe = !o.coupe; }
const coupee = (S, k) => (k < 4 ? S.M.pistes[k] : k === 4 ? S.M.batterie : S.M.batterie.futs[k - 5]).coupe;
/** Un dessin qui passe sur l'écran du haut, `dure` pas : une annonce, un carton de scène. Puis le dessin de la page revient.
 *  `etat` : ce qu'il montre, ou une fonction de son avancée (de 0 à 1) qui le rend. */
function moment(S, nom, etat = {}, dure = 8, dossier = 'dessins') { S.moment = { nom, etat, de: S.horloge, dure, dossier }; }
/** Quelque chose bouge : le morceau joue, un dessin passe, une recherche dure. */
export const vivant = (S) => S.joue || !!S.moment || S.wifi.cherche > 0 || S.ensemble.cherche > 0;
/** Une scène part : son carton passe une mesure sur l'écran du haut. */
function partir(S, k) { S.scene = k; S.debut = Math.floor(S.t / 16) * 16; S.ecarts = 0; const nom = S.M.scenes[k].nom; if (CARTONS[nom]) moment(S, CARTONS[nom], { nom }, 16); }
/** Le temps passe (en pas). Au premier temps d'une mesure, ce qui attendait se fait. */
export function avancer(S, d) {
  S.horloge += d; const W = S.wifi, G = S.ensemble;
  if (S.moment && S.horloge >= S.moment.de + S.moment.dure) S.moment = null;
  if (W.cherche > 0) W.cherche = Math.max(0, W.cherche - d);                                        // la recherche des réseaux finit
  if (G.cherche > 0) { G.cherche = Math.max(0, G.cherche - d); if (!G.cherche) { if (G.role === 'LEAD') G.nb = 2; else G.trouves = [['LAZ', 0], ['CAMILLE', 1]]; } }           // les autres du groupe arrivent
  if (!S.joue) return;
  const avant = Math.floor(S.t / 16); S.t += d;
  if (Math.floor(S.t / 16) === avant) return;
  S.attentes.forEach((a, k) => { if (a) { basculer(S, k); S.attentes[k] = 0; S.ecarts++; } });
  if (S.attente === -2) { S.joue = false; S.attente = -1; S.scene = 0; S.t = 0; S.debut = 0; } else if (S.attente >= 0) { partir(S, S.attente); S.attente = -1; }
}
/** Ce que font les touches et le stylet. Chaque geste change l'état ; on redessine après. */
export const A = {
  onglet: (S, i) => { S.clavier = null; S.panneau = null; S.page[S.mode] = i; S.liste = false; S.croix = null; S.tenu = -1; },
  ongletSuivant: (S) => A.onglet(S, (S.page[S.mode] + 1) % 4),
  mode: (S) => { S.clavier = null; S.mode = S.mode === 'compo' ? 'live' : 'compo'; S.croix = null; S.liste = false; },
  lecture: (S) => { if (S.joue && S.mode === 'live' && S.attente !== -2) { S.attente = -2; return; } S.joue = !S.joue; S.attente = -1; S.t = 0; S.debut = 0; if (S.joue && S.mode === 'live') partir(S, S.scene); if (!S.joue) { S.attentes.forEach((a, k) => { if (a) basculer(S, k); }); S.attentes.fill(0); S.moment = null; } },
  piste: (S, t) => { if (S.piste === t) { basculer(S, t); if (!S.joue && coupee(S, t)) moment(S, 'pieuvre-chut', { piste: PISTES[t] }, 10); } else { S.piste = t; S.vue = 0; S.croix = null; S.tenu = -1; } },
  pisteSuivante: (S) => { S.piste = (S.piste + 1) % 5; S.vue = 0; S.croix = null; },
  pas: (S, j) => { const i = S.vue * 16 + j, P = S.piste === 4 ? S.M.batterie.futs[S.fut] : S.M.pistes[S.piste]; if (S.pas === j || !P.pas[i]) { if (P.pas[i]) delete P.pas[i]; else P.pas[i] = S.piste === 4 ? { v: 100, c: 100, f: 1 } : { v: 100, l: 1, c: 100, ...(S.piste === 3 ? { n: 90 } : {}) }; } S.pas = j; S.croix = null; },
  fut: (S, k) => { if (S.fut === k) S.M.batterie.futs[k].coupe = !S.M.batterie.futs[k].coupe; else S.fut = k; },
  cible: (S, k) => { if (S.joue) S.attentes[k] = S.attentes[k] ? 0 : 1; else { basculer(S, k); if (coupee(S, k)) moment(S, 'pieuvre-chut', { piste: CIBLES[k] }, 10); } },
  suivante: (S) => { const n = S.M.scenes.length; if (!S.joue) { S.scene = (S.scene + 1) % n; return; } S.attente = S.attente !== -1 ? -1 : S.scene + 1 < n ? S.scene + 1 : -2; },
  rejouer: (S) => { if (S.joue) S.attente = S.scene; },
  scene: (S, k) => { if (S.joue) S.attente = S.attente === k ? -1 : k; else S.scene = k; },
  revenir: (S, dit = true) => { const defait = S.ecarts + S.attentes.filter(Boolean).length + [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => coupee(S, k)).length; [0, 1, 2, 3, 4, 5, 6, 7].forEach((k) => { if (coupee(S, k)) basculer(S, k); }); S.attentes.fill(0); S.ecarts = 0; if (dit && defait) moment(S, 'yoyo', { sens: -1, quoi: 'SCENE' }, 10); },
  son: (S, i, nom) => { if (S.tenu === i) { S.M.pistes[S.piste].son.nom = nom; } S.tenu = i; },
  enregistrer: (S) => { S.M.enregistre = true; if (!S.morceaux.some((q) => q.nom === S.M.nom)) S.morceaux.unshift({ nom: S.M.nom, tempo: S.M.tempo, ton: `${NOTES[S.M.tonique]} MAJ`, minutes: 2 }); moment(S, 'annonce-coffre', { nom: S.M.nom }, 12); },
};

// --- Ce qui est sur toutes les pages ---------------------------------------------------------------------------------

/** L'écran du haut : la ligne d'état, petite, et un filet. Le dessin est dessous. */
function entete(E, { joue = false, tempo = '124.0', position: pos = '', cpu = 62, horloge = 'INT' } = {}) {
  let x = G_HAUT + mot(E, G_HAUT, 5, tempo, { n: BLANC });
  x += 5 + lib(E, x + 5, 7, 'BPM', { n: FAIBLE });
  if (joue) { trait(E, [[x + 9, 7], [x + 14, 10.5], [x + 9, 14], [x + 9, 7]], BLANC, { gras: 0.8 }); lib(E, x + 19, 7, pos, { n: CLAIR }); }
  lib(E, D_HAUT, 7, `CPU ${cpu}`, { n: FAIBLE, a: 'd' });
  rond(E, 202, 10.5, 3.5, FAIBLE);                                                           // le MIDI
  for (const r of [2.5, 5.5, 8.5]) trait(E, arc(186, 15, r, r, -0.125, 0.125), FAIBLE);    // le Wi-Fi
  lib(E, 171, 7, horloge, { n: horloge === 'INT' ? MOT : BLANC, a: 'd' });                                               // l'horloge
}
/** L'écran du haut : le pied. Les voix (chacune de la teinte de la piste qui la tient), les niveaux, le mode. */
function pied(E, { voix = [], max = 12, niveau = 0, live = false, message = null } = {}) {
  const y0 = PIED_Y;
  if (message) { grain(E, G_HAUT + 2, y0 + 4, BLANC, 1.1, message.attend ? AMBRE : null); lib(E, G_HAUT + 9, y0, message.texte, { n: BLANC, teinte: message.attend ? AMBRE : null }); return; }   // ce qu'elle a à dire, à la place du reste
  for (let i = 0; i < max; i++) { const x = G_HAUT + 1 + i * 4; if (i < voix.length) trait(E, [[x, y0 + 0.5], [x, y0 + 6.5]], BLANC, { teinte: COUL[voix[i]] }); else grain(E, x, y0 + 4, FAIBLE, 0.8); }
  lib(E, 59, y0, `${voix.length}/${max}`, { n: voix.length ? CLAIR : MOT });
  for (const y of [y0 + 2, y0 + 6]) { trait(E, [[92, y], [138, y]], 3, { tirets: [1, 2], gras: 0.6 }); if (niveau > 0) trait(E, [[92, y], [92 + 46 * niveau * (y === y0 + 2 ? 1 : 0.9), y]], BLANC, { gras: 0.8 }); }
  lib(E, 160, y0, 'R', { n: FAIBLE });
  lib(E, 171, y0, 'COMPO', { n: live ? MOT : BLANC }); lib(E, D_HAUT, y0, 'LIVE', { n: live ? BLANC : MOT, a: 'd' });
}
/** L'écran du bas : la barre d'onglets, R ⇅ et la lecture. */
function onglets(X) {
  const { S, bas: E } = X, page = S.page[S.mode], finDuSet = S.attente === -2, y = BARRE_Y + 2;
  ONGLETS[S.mode].forEach(([picto, nom], i) => {
    const x = 2 + i * 44, n = i === page ? BLANC : MOT;
    PICTOS[picto](E, x + 14, y, n); lib(E, x + 22, y + 16, nom, { n, a: 'c' });   // l'onglet où l'on est : en blanc, c'est tout
    X.cible(x, BARRE_Y, 44, 30, () => A.onglet(S, i), { nom: `onglet ${nom}` });
  });
  lib(E, 188, y + 7, 'R', { n: MOT });
  for (const [x, s] of [[200, -1], [206, 1]]) { trait(E, [[x, y + 4], [x, y + 16]], CLAIR); const b = y + (s < 0 ? 4 : 16); trait(E, [[x - 3, b - s * 3], [x, b], [x + 3, b - s * 3]], CLAIR); }
  X.cible(180, BARRE_Y, 36, 30, () => A.mode(S), { nom: 'R' });
  if (S.joue) forme(E, 230, y + 5, 11, 11, BLANC, { r: 1, teinte: finDuSet ? AMBRE : null }); else trait(E, [[231, y + 4], [241, y + 10], [231, y + 16], [231, y + 4]], CLAIR);
  if (finDuSet) dessous(E, 226, 245, y + 21, { attend: true });
  X.cible(216, BARRE_Y, 40, 30, () => A.lecture(S), { nom: 'lecture' });
}
/** L'écran du bas : le rail des pistes. Sous chacune, un point de sa teinte ; sous la piste choisie, un trait. Coupée : barrée. */
function rail(X) {
  const { S, M, bas: E } = X; let x = 4;
  PISTES.forEach((nom, t) => {
    const l = LARG5[t], coupe = t < 4 ? M.pistes[t].coupe : M.batterie.coupe, x0 = x;
    choix(E, x + l / 2, 7, nom, t === S.piste, { coupe, teinte: COUL[t] });
    if (t !== S.piste) grain(E, x + l / 2, 18.5, coupe ? FAIBLE : CLAIR, 0.8, coupe ? null : COUL[t]);
    X.cible(x0, 0, l, 26, () => A.piste(S, t), { nom: `piste ${nom}` });
    x += l;
  });
}
/** La valeur d'un réglage, comme elle s'écrit. */
const dire = (r) => { const v = r.choix ? r.choix[r.v] : r.v; return r.dit ? r.dit(v) : String(v); };
/** Un réglage : son nom, sa valeur, sa jauge (de la teinte de la piste) ; dans un cadre blanc quand la croix est dessus.
 *  On le touche (un choix passe au suivant) ou on glisse dessus (vers la droite ou vers le haut : plus). */
function reglage(X, x, y, l, h, r, { teinte = null, petit = false, id = r.nom, nom = r.nom, vain = false } = {}) {
  const { S, bas: E } = X, cx = x + l / 2, valeur = dire(r), choisi = S.croix === id, grand = !petit && largeurNombre(valeur, 2) <= l - 10, encre = vain ? FAIBLE : BLANC;   // vain : ce son ne l'entend pas
  if (choisi) cadre(E, x + 1, y - 1, l - 2, petit ? h : h + 1, BLANC, { r: 5 });
  if (nom) lib(E, cx, y + 3, nom, { n: choisi ? BLANC : MOT, a: 'c' });
  if (grand) nombre(E, cx, y + h - 27, valeur, { r: 2, n: encre, a: 'c' }); else { const z = largeurMot(valeur) <= l - 10 ? 2 : 1.5; mot(E, cx, y + (petit ? (nom ? 13 : 5) : h - 22) + (z < 2 ? 1 : 0), valeur, { n: encre, a: 'c', z }); }
  const d = l < 56 ? 6 : 9, a = x + d, b = x + l - d, yj = y + h - 3; if (vain) teinte = null;
  if (r.choix && r.choix.length < 2) ;   // rien à choisir : pas de jauge
  else if (r.choix && r.choix.length <= 6) { const w = (b - a) / r.choix.length; for (let i = 0; i < r.choix.length; i++) trait(E, [[a + i * w + 1, yj], [a + (i + 1) * w - 1, yj]], i === r.v ? encre : 3, { gras: i === r.v ? 0.8 : 0.6, teinte: i === r.v ? teinte : null }); }
  else { const de = r.choix ? 0 : r.de, au = r.choix ? r.choix.length - 1 : r.a, k = (r.v - de) / (au - de), m = de < 0 ? (a + b) / 2 : a, v = a + (b - a) * k; trait(E, [[a, yj], [b, yj]], 3, { gras: 0.6 }); if (Math.abs(v - m) > 1) trait(E, [[m, yj], [v, yj]], encre, { gras: 0.8, teinte }); trait(E, [[v, yj - 2], [v, yj + 1]], encre, { gras: 0.8 }); }
  X.cible(x, y, l, h, () => { if (S.croix === id && r.choix) r.v = (r.v + 1) % r.choix.length; S.croix = id; }, { nom: `réglage ${id}`, glisser: (d, v0) => { const de = r.choix ? 0 : r.de, au = r.choix ? r.choix.length - 1 : r.a; r.v = borne(Math.round(v0 + (d * (au - de)) / 90), de, au); S.croix = id; }, valeur: () => r.v });
}
/** Un réglage qui lit et écrit ailleurs (un pas, une piste). */
const lie = (nom, o, cle, r = {}) => ({ nom, de: 0, a: 100, ...r, get v() { return r.choix ? Math.max(0, r.choix.indexOf(o[cle])) : o[cle]; }, set v(x) { o[cle] = r.choix ? r.choix[x] : x; } });
/** Un pas : son numéro (ou sa note, qui prend sa place), et le trait où se pose la note ; la croix dessus, un cadre ; la lecture dessus, un point. `fil` : la hauteur du trait. */
function casePas(E, j, { allume = false, croix = false, hors = false, tete = false, fil = 22, numero = true } = {}) {
  const x = X8[j % 8], y = GRILLE_Y + Math.floor(j / 8) * (PAS_H + 2);
  if (croix) cadre(E, x, y, 29, PAS_H, BLANC, { r: 5 });
  if (hors) grain(E, x + 14.5, y + fil, 3, 0.6); else if (!allume) dessous(E, x + 6, x + 23, y + fil);
  if (!hors && numero) lib(E, x + 5, y + 4, String(j + 1), { n: allume || tete ? BLANC : j % 4 === 0 ? MOT : FAIBLE });
  if (tete) grain(E, x + 23, y + 7, BLANC, 0.9);
  return [x, y];
}
/** Les pages d'une piste, à droite sous les pas : celle qu'on voit soulignée, un point sous celle qui joue ; « + » en ajoute une. */
function pagesDePas(X, P, teinte, nom) {
  const { S, bas: E } = X, nb = Math.ceil(P.longueur / 16), n = nb + (nb < 4 ? 1 : 0), ici = S.joue ? Math.floor((S.t % P.longueur) / 16) : -1;
  for (let k = 0; k < n; k++) {
    const x = 228 - 27 * (n - 1 - k);
    if (k < nb) { choix(E, x + 12, LIGNE_Y + 3, String(k + 1), k === S.vue, { z: 2, teinte }); if (k === ici) grain(E, x + 21, LIGNE_Y + 6, BLANC, 0.8); X.cible(x, LIGNE_Y, 24, 22, () => { S.vue = k; }, { nom: `page ${k + 1}` }); }
    else { plus(E, x + 12, LIGNE_Y + 8); X.cible(x, LIGNE_Y, 24, 22, () => { for (const pas of P.futs ? P.futs.map((f) => f.pas) : [P.pas]) for (let i = 0; i < 16; i++) if (pas[i + (nb - 1) * 16] && !pas[i + nb * 16]) pas[i + nb * 16] = { ...pas[i + (nb - 1) * 16] }; P.longueur = (nb + 1) * 16; S.vue = nb; if (nb === 1) moment(S, 'annonce-etire', { mesures: 2, piste: nom }, 16); }, { nom: 'page +' }); }
  }
}
/** La corbeille : elle efface. */
function corbeille(E, cx, cy, n = MOT) {
  trait(E, [[cx - 6, cy - 5], [cx + 6, cy - 5]], n); trait(E, [[cx - 2, cy - 5], [cx - 2, cy - 8], [cx + 2, cy - 8], [cx + 2, cy - 5]], n);
  trait(E, [[cx - 5, cy - 5], [cx - 4, cy + 8], [cx + 4, cy + 8], [cx + 5, cy - 5]], n);
}
const plus = (E, cx, cy, n = MOT) => { trait(E, [[cx - 5, cy], [cx + 5, cy]], n); trait(E, [[cx, cy - 5], [cx, cy + 5]], n); };
const chevron = (E, cx, cy, s, n = CLAIR) => trait(E, [[cx - s * 3, cy - 6], [cx + s * 3, cy], [cx - s * 3, cy + 6]], n);

// --- Compo › Pas -----------------------------------------------------------------------------------------------------

function basPas(X) {
  const { S, M, bas: E } = X, t = S.piste, teinte = COUL[t];
  rail(X);
  if (t === 4) { basPasBatterie(X); return; }
  const P = M.pistes[t], tete = S.joue ? Math.floor(S.t) % P.longueur : -1, ici = S.vue * 16 + S.pas;
  for (let j = 0; j < 16; j++) {
    const i = S.vue * 16 + j, q = P.pas[i], hors = i >= P.longueur, dit = q?.n ? nomDeNote(q.n) : q?.choix ?? '', [x, y] = casePas(E, j, { allume: !!q && !hors, croix: j === S.pas && !S.croix, hors, tete: i === tete, numero: !dit });
    if (q && !hors) {
      trait(E, [[x + 6, y + 22], [x + 23 + (Math.min(q.l, 16 - j) - 1) * 31, y + 22]], P.coupe ? FAIBLE : 6 + (9 * q.v) / 127, { gras: 1.3, teinte: P.coupe ? null : teinte });   // la note, et sa durée
      if (dit) nombre(E, x + 15, y + 8, dit, { r: 2, z: 1, n: BLANC, a: 'c' });   // en trait fin : le dièse s'y lit
      if (q.c < 100) lib(E, x + 24, y + 4, '?', { n: CLAIR, a: 'd' });
    }
    if (!hors) X.cible(x, y, 29, PAS_H, () => A.pas(S, j), { nom: `pas ${j + 1}` });
  }
  choix(E, 30, LIGNE_Y + 5, `STEP ${ici + 1}`, S.segment === 0, { teinte }); X.cible(4, LIGNE_Y, 52, 22, () => { S.segment = 0; }, { nom: 'STEP' });
  choix(E, 82, LIGNE_Y + 5, 'TRACK', S.segment === 1, { teinte }); X.cible(56, LIGNE_Y, 52, 22, () => { S.segment = 1; }, { nom: 'TRACK' });
  if (S.segment === 0) {
    pagesDePas(X, P, teinte, PISTES[t]);
    const q = P.pas[ici] ?? { v: 100, l: 1, c: 100 }, note = P.pas[ici]?.n ? { nom: 'NOTE', v: q.n, de: 36, a: 108, dit: nomDeNote, set: null } : { nom: 'NOTE', v: 0, de: 0, a: 1, dit: () => P.pas[ici]?.choix ?? (P.pas[ici] && t === 1 ? 'ROOT' : '-') };
    if (P.pas[ici]?.n) Object.defineProperty(note, 'v', { get: () => q.n, set: (v) => { q.n = v; } });
    // quatre réglages ; un cinquième quand le son se lit à une place (une table, un nuage) : celle de ce pas, ou celle de la piste
    const cinq = P.table !== undefined, l = cinq ? 49.6 : 62; q.place ??= -1;
    [[note, 'pas.note'], [lie('VEL', q, 'v', { de: 1, a: 127 }), 'pas.vel'], [lie('LENGTH', q, 'l', { de: 1, a: 16 }), 'pas.duree'], [lie('CHANCE', q, 'c'), 'pas.chance'], ...(cinq ? [[lie('PLACE', q, 'place', { de: -1, a: 100, dit: (v) => (v < 0 ? 'TRACK' : String(v)) }), 'pas.place']] : [])].forEach(([r, id], k) => reglage(X, 4 + k * l, PANNEAU_Y, l, PANNEAU_H, r, { teinte, id }));
    return;
  }
  aDroite(E, 248, LIGNE_Y + 5, 'ERASE', corbeille, CLAIR);
  X.cible(172, LIGNE_Y, 80, 22, () => { P.pas = {}; moment(S, 'annonce-balai', { quoi: PISTES[t] }, 14); }, { nom: 'ERASE' });
  reglage(X, 4, PANNEAU_Y, 62, PANNEAU_H, lie('LENGTH', P, 'longueur', { de: 1, a: 64 }), { teinte, id: 'piste.longueur' });
  reglage(X, 66, PANNEAU_Y, 62, PANNEAU_H, lie('OCTAVE', P, 'octave', { de: -3, a: 3, dit: (v) => (v > 0 ? `+${v}` : String(v)) }), { teinte, id: 'piste.octave' });
  if (t === 2) { reglage(X, 128, PANNEAU_Y, 62, PANNEAU_H, lie('ORDER', P, 'sens', { choix: [0, 1, 2, 3], dit: (v) => ['UP', 'DOWN', 'BOTH', 'RANDOM'][v] }), { teinte, id: 'piste.sens' }); reglage(X, 190, PANNEAU_Y, 62, PANNEAU_H, lie('RANGE', P, 'etendue', { de: 1, a: 4 }), { teinte, id: 'piste.etendue' }); }
  else { reglage(X, 128, PANNEAU_Y, 62, PANNEAU_H, (P.canal ??= { nom: 'CHANNEL', v: t + 1, de: 1, a: 16 }), { teinte, id: 'piste.canal' }); reglage(X, 190, PANNEAU_Y, 62, PANNEAU_H, (P.sortie ??= { nom: 'OUTPUT', v: 2, choix: ['SYNTH', 'MIDI', 'BOTH'] }), { teinte, id: 'piste.sortie' }); }
}
function basPasBatterie(X) {
  const { S, M, bas: E } = X, B = M.batterie, F = B.futs[S.fut], teinte = COUL[4], tete = S.joue ? Math.floor(S.t) % B.longueur : -1, ici = S.vue * 16 + S.pas, eteint = F.coupe || B.coupe;
  for (let j = 0; j < 16; j++) {
    const i = S.vue * 16 + j, q = F.pas[i], hors = i >= B.longueur, [x, y] = casePas(E, j, { allume: !!q && !hors, croix: j === S.pas && !S.croix, hors, tete: i === tete, fil: 18 });
    if (q && !hors) for (let k = 0; k < q.f; k++) { const r = (3.5 + (q.v / 127) * 5.5) / q.f, cx = x + 14.5 + (2 * k - q.f + 1) * r; trait(E, arc(cx, y + 18, r, 4), eteint ? FAIBLE : BLANC, { teinte: eteint ? null : teinte, tirets: q.c < 100 ? [2, 2] : null }); }   // un coup : un rond, comme sur l'eau
    if (!hors) X.cible(x, y, 29, PAS_H, () => A.pas(S, j), { nom: `pas ${j + 1}` });
  }
  B.futs.forEach((f, k) => { choix(E, 27 + k * 46, LIGNE_Y + 5, f.nom, k === S.fut, { teinte, coupe: f.coupe }); X.cible(4 + k * 46, LIGNE_Y, 46, 22, () => A.fut(S, k), { nom: `fût ${f.nom}` }); });
  pagesDePas(X, B, teinte, 'DRUMS');
  const q = F.pas[ici] ?? { v: 100, c: 100, f: 1 };
  reglage(X, 4, PANNEAU_Y, 54, PANNEAU_H, lie('VEL', q, 'v', { de: 1, a: 127 }), { teinte, id: 'pas.vel' });
  reglage(X, 58, PANNEAU_Y, 54, PANNEAU_H, lie('CHANCE', q, 'c'), { teinte, id: 'pas.chance' });
  reglage(X, 112, PANNEAU_Y, 54, PANNEAU_H, lie('ROLLS', q, 'f', { choix: [1, 2, 3], dit: (v) => `×${v}` }), { teinte, id: 'pas.frappes' });
  reglage(X, 166, PANNEAU_Y, 54, PANNEAU_H, lie('LENGTH', B, 'longueur', { de: 1, a: 64 }), { teinte, id: 'batterie.longueur' });
  corbeille(E, 238, PANNEAU_Y + 21, CLAIR); X.cible(224, PANNEAU_Y, 28, PANNEAU_H, () => { F.pas = {}; moment(S, 'annonce-balai', { quoi: F.nom }, 14); }, { nom: 'corbeille' });
}

// --- Compo › Accords -------------------------------------------------------------------------------------------------

const VOICINGS = ['CLOSE', 'OPEN', 'DROP 2', 'WIDE'], COURT = { MAJ: '', MIN: 'MI', MAJ7: 'MA7', MIN7: 'MI7', DIM: 'DIM', AUG: 'AUG', SUS2: 'SUS2', SUS4: 'SUS4', ADD9: 'ADD9' };
const G0 = 78;
/** La scène dont on écrit les accords : son nom et un chevron. Souligné de la teinte des accords : elle a les siens. */
function signeDeLaScene(X) {
  const { S, M, bas: E } = X, sc = M.scenes[S.scene], w = lib(E, G0, 9, sc.nom, { n: BLANC });
  if (sc.suite > 0 || S.scenes) dessous(E, G0, G0 + w, 20, { n: BLANC, teinte: COUL[0] });
  const x = G0 + w + 7, h = S.scenes ? [14, 10.5] : [10.5, 14];
  trait(E, [[x, h[0]], [x + 3.5, h[1]], [x + 7, h[0]]], CLAIR);
  X.cible(74, 0, 72, 26, () => { S.scenes = !S.scenes; S.tonalite = false; }, { nom: 'la scène' });
}
/** Ouvert : les scènes, chacune sa progression. Toucher une scène montre ses accords ; OWN CHORDS lui donne les siens. */
function panneauDesScenes(X) {
  const { S, M, bas: E } = X, sc = M.scenes[S.scene], L = 'ABCDEFGH', y = PANNEAU_Y - 3;
  const w = lib(E, 6, y + 2, `${sc.nom} PLAYS`, { n: MOT });
  chevron(E, 6 + w + 11, y + 6, -1); mot(E, 6 + w + 25, y + 1, L[sc.suite], { n: BLANC, a: 'c' }); chevron(E, 6 + w + 39, y + 6, 1);
  const ecrites = [...new Set(M.scenes.map((q) => q.suite))].sort(), passer = (d) => { sc.suite = ecrites[(ecrites.indexOf(sc.suite) + d + ecrites.length) % ecrites.length]; };
  X.cible(w + 5, 106, 26, 22, () => passer(-1), { nom: 'les accords ‹' }); X.cible(w + 31, 106, 26, 22, () => passer(1), { nom: 'les accords ›' });
  const seule = M.scenes.filter((q) => q.suite === sc.suite).length === 1;
  X.cible(171, 106, 81, 22, () => { if (!seule) { sc.suite = [0, 1, 2, 3, 4, 5, 6, 7].find((g) => !ecrites.includes(g)); moment(S, 'annonce-copie', { quoi: 'OWN CHORDS' }, 12); } }, { nom: 'les siens' });
  lib(E, 248, y + 2, 'OWN CHORDS', { n: seule ? FOND : BLANC, a: 'd' });
  for (let i = 0; i < 8; i++) {
    const q = M.scenes[i], x = X8[i], yy = y + 16;
    if (!q) { grain(E, x + 14.5, yy + 13, 3, 0.7); continue; }
    const ici = i === S.scene;
    lib(E, x + 5, yy + 1, String(i + 1), { n: ici ? CLAIR : FAIBLE });
    mot(E, x + 5, yy + 12, L[q.suite], { n: ici ? BLANC : q.suite ? CLAIR : MOT });
    dessous(E, x + 5, x + 24, yy + 26.5, ici ? { n: BLANC, teinte: COUL[0] } : {});
    X.cible(x, yy, 29, 28, () => { S.scene = i; }, { nom: `les accords de la scène ${i + 1}` });
  }
}
function basAccords(X) {
  const { S, M, bas: E } = X, teinte = COUL[0], nb = M.accords.length, joue = S.joue ? accordAu(M, S.t).rang : -1, A0 = M.accords[S.accord];
  // la tonalité (un bouton), puis apprendre, insérer, supprimer
  const wt = M.suites ? lib(E, 6, 9, `${NOTES[M.tonique]} MAJOR`, { n: BLANC }) : mot(E, 6, 7, `${NOTES[M.tonique]} MAJOR`, { n: BLANC }); if (S.tonalite) dessous(E, 6, 6 + wt, 21, { n: BLANC, teinte }); trait(E, S.tonalite ? [[wt + 13, 14], [wt + 17, 9.5], [wt + 21, 14]] : [[wt + 13, 10], [wt + 17, 14.5], [wt + 21, 10]], CLAIR);
  X.cible(4, 0, M.suites ? 70 : 92, 26, () => { S.tonalite = !S.tonalite; S.scenes = false; }, { nom: 'tonalité' });
  if (M.suites) signeDeLaScene(X); else lib(E, 102, 9, String(nb), { n: FAIBLE });
  lib(E, 160, 9, 'LINK', { n: CLAIR, a: 'c' });
  rond(E, 188, 12.5, 4.5, CLAIR); grain(E, 188, 12.5, CLAIR, 1); X.cible(176, 0, 24, 26, () => moment(S, 'pieuvre-enregistre', { mesures: 4, piste: 0 }, 16), { nom: 'apprendre' });
  plus(E, 214, 12.5, CLAIR); X.cible(202, 0, 24, 26, () => { if (nb < 16) { M.accords.splice(S.accord + 1, 0, { ...A0 }); S.accord++; moment(S, 'annonce-copie', { quoi: nomAccord(A0) }, 12); } }, { nom: 'insérer' });
  corbeille(E, 240, 13, CLAIR); X.cible(228, 0, 24, 26, () => { if (nb > 1) { M.accords.splice(S.accord, 1); S.accord = Math.min(S.accord, nb - 2); moment(S, 'annonce-balai', { quoi: nomAccord(A0) }, 14); } }, { nom: 'supprimer' });
  // la progression : seize places
  for (let i = 0; i < 16; i++) {
    const x = X8[i % 8], y = 28 + Math.floor(i / 8) * 25, a = M.accords[i];
    if (a) {
      if (i === S.accord && !S.croix && !S.tonalite && !S.scenes) cadre(E, x, y - 1, 29, 25, BLANC, { r: 4 });
      dessous(E, x + 5, x + 24, y + 21.5, i === joue ? { n: BLANC, teinte } : i === S.accord && (S.croix || S.tonalite || S.scenes) ? { n: BLANC } : {});   // celui qui joue, de la teinte des accords ; celui qu'on a choisi, blanc
      mot(E, x + 5, y + 1, NOTES[a.fond], { n: i === S.accord || i === joue ? BLANC : CLAIR }); lib(E, x + 5, y + 12, COURT[TYPES[a.type]] ?? TYPES[a.type], { n: MOT });
      X.cible(x, y, 29, 23, () => { S.accord = i; S.croix = null; S.tonalite = S.scenes = false; }, { nom: `accord ${i + 1}` });
    } else if (i === nb) { plus(E, x + 14.5, y + 11.5); X.cible(x, y, 29, 23, () => { M.accords.push({ ...A0, temps: 4 }); S.accord = nb; }, { nom: 'accord +' }); }
    else grain(E, x + 14.5, y + 11.5, 3, 0.7);
  }
  // les degrés de la tonalité, pour l'écrire
  DEGRES.forEach(([nom, demi, type], d) => {
    const x = X8[d], fond = (M.tonique + demi) % 12, ici = A0.fond === fond;
    if (S.croix === `degre.${d}`) cadre(E, x, 80, 29, 27, BLANC, { r: 4 }); lib(E, x + 14.5, 83, nom, { n: ici ? BLANC : MOT, a: 'c' }); nombre(E, x + 14.5, 92, NOTES[fond] + (type === 1 ? 'm' : type === 5 ? '-' : ''), { r: 2, z: 1, n: ici ? BLANC : FAIBLE, a: 'c' });
    if (ici) dessous(E, x + 7, x + 22, 103.5, { n: BLANC, teinte });
    X.cible(x, 82, 29, 23, () => { A0.fond = fond; A0.type = type; S.croix = `degre.${d}`; S.tonalite = S.scenes = false; }, { nom: `degré ${nom}` });
  });
  const sept = [2, 3, 4].includes(A0.type); lib(E, X8[7] + 14.5, 92, '7TH', { n: sept ? BLANC : MOT, a: 'c' }); if (sept) dessous(E, X8[7] + 5, X8[7] + 24, 103.5, { n: BLANC, teinte });
  X.cible(X8[7], 82, 29, 23, () => { A0.type = { 0: 3, 1: 4, 3: 0, 4: 1 }[A0.type] ?? A0.type; }, { nom: 'septième' });
  if (S.scenes) return panneauDesScenes(X);
  if (S.tonalite) { nombre(E, 8, PANNEAU_Y + 2, `${NOTES[M.tonique]} MAJOR`, { r: 2, n: BLANC }); mot(E, 8, PANNEAU_Y + 28, GAMME_MAJEURE.map((d) => NOTES[(M.tonique + d) % 12]).join(' '), { n: CLAIR }); return; }
  const cols = [[4, 46], [50, 46], [96, 50], [146, 50], [196, 56]];
  [lie('ROOT', A0, 'fond', { choix: [...NOTES.keys()], dit: (v) => NOTES[v] }), lie('TYPE', A0, 'type', { choix: [...TYPES.keys()], dit: (v) => TYPES[v] }), lie('INVERT', A0, 'renv', { de: 0, a: 3 }), (A0.voicing ??= { nom: 'VOICING', v: 0, choix: VOICINGS }), lie('LENGTH', A0, 'temps', { de: 1, a: 32 })]
    .forEach((r, i) => reglage(X, cols[i][0], PANNEAU_Y, cols[i][1], PANNEAU_H, r, { teinte, id: `accord.${i}` }));
}

// --- Compo › Son -----------------------------------------------------------------------------------------------------

const GROUPES = ['OSC', 'FILTER', 'ENV', 'LFO', 'MORE'], XG = [4, 45, 86, 128, 169, 210, 252];
const nomDuSon = (i) => SONS[i]?.[0] ?? `SOUND ${i + 1}`;
/** ‹, le nom du son (il ouvre la liste), › ; la liste ouverte : sa page, le tri, la recherche. */
function ligneDuSon(X, P) {
  const { S, bas: E } = X, ici = Math.max(0, SONS.findIndex(([n]) => n === P.son.nom));
  for (const [x, s] of [[4, -1], [222, 1]]) { chevron(E, s < 0 ? 12 : 244, 39, s); X.cible(x, 26, 30, 26, () => { if (S.liste) { S.pageSons = (S.pageSons + s + NB_PAGES_SONS) % NB_PAGES_SONS; S.panneau = null; } else P.son.nom = nomDuSon((ici + s + SONS.length) % SONS.length); }, { nom: s < 0 ? '‹' : '›' }); }
  if (S.liste) {
    const w = mot(E, 37, 34, S.recherche ? `${S.recherche} · 1/1` : S.pageSons === NB_PAGES_SONS - 1 ? 'CARD' : `SOUNDS ${S.pageSons + 1}/${NB_PAGES_SONS}`, { n: BLANC }); trait(E, [[w + 44, 41], [w + 48, 36.5], [w + 52, 41]], BLANC);
    X.cible(37, 26, 122, 26, () => { S.liste = false; S.tenu = -1; }, { nom: 'fermer la liste' });
    lib(E, 176, 35, S.tri ? 'DATE' : 'A-Z', { n: MOT, a: 'c' }); X.cible(162, 26, 28, 26, () => { S.tri = 1 - S.tri; }, { nom: 'tri' });
    rond(E, 205, 38, 4, S.recherche ? BLANC : CLAIR); trait(E, [[208, 41], [212, 45]], S.recherche ? BLANC : CLAIR); if (S.recherche) dessous(E, 199, 213, 49, { n: BLANC, teinte: COUL[S.piste] }); X.cible(192, 26, 28, 26, () => { if (S.recherche) S.recherche = ''; else ecrire(S, 'SEARCH'); }, { nom: 'chercher un son' });
  } else { const w = mot(E, 128, 34, P.son.nom, { n: BLANC, a: 'c' }) / 2; trait(E, [[w + 135, 37], [w + 139, 41.5], [w + 143, 37]], CLAIR); X.cible(37, 26, 182, 26, () => { S.liste = true; S.pageSons = Math.floor(ici / 8); }, { nom: 'ouvrir la liste' }); }
}
/** Une étoile : un favori. */
const etoile = (E, x, y, n, teinte = null) => trait(E, Array.from({ length: 11 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 2.6 : 6; return [x + r * Math.sin(a), y - r * Math.cos(a)]; }), n, { gras: 0.7, teinte });
function basSon(X) {
  const { S, M, bas: E } = X, t = S.piste, teinte = COUL[t];
  rail(X);
  if (t === 4) { basSonBatterie(X); return; }
  const P = M.pistes[t];
  ligneDuSon(X, P);
  if (S.liste) {
    // la vue des sons : huit par page ; un toucher fait entendre, le second donne. La dernière page : ceux du Lab, sur la carte
    const laCarte = S.pageSons === NB_PAGES_SONS - 1, C = laCarte ? (S.carte === 'pleine' ? CARTE : []) : [];
    if (S.panneau) {
      // ranger un son de la carte
      const N = S.panneau, tenir = (q) => () => { S.croix = `panneau.${q}`; }; chevron(E, 12, 65, -1); mot(E, 24, 60, N.nom, { n: BLANC }); X.cible(4, 54, 248, 24, () => { S.panneau = null; S.message = null; S.croix = null; }, { nom: 'fermer le panneau' });
      [['FAVOURITE', 0, 0], [`TAG · ${N.tag || 'NONE'}`, 1, 0], ['RENAME', 0, 1], ['DUPLICATE', 1, 1], ['DELETE', 0, 2]].forEach(([q, cx, cy], k) => {
        const x = 4 + cx * 126, y = 80 + cy * 26, ici = S.croix === `panneau.${k}`; if (ici) cadre(E, x, y, 122, 24, BLANC, { r: 5 }); lib(E, x + 24, y + 9, q, { n: ici || (k === 0 && N.favori) ? BLANC : CLAIR, teinte: k === 4 && N.sur ? AMBRE : null }); if (k === 0) etoile(E, x + 11, y + 12, N.favori ? BLANC : MOT, N.favori ? teinte : null); if (k === 4 && N.sur) dessous(E, x + 24, x + 24 + largeurMot('DELETE', 1.5), y + 19, { attend: true });
        X.cible(x, y, 122, 24, () => { S.croix = `panneau.${k}`; if (k === 0) N.favori = !N.favori; if (k === 1) N.tag = { '': 'KICK', KICK: 'PAD', PAD: '' }[N.tag] ?? ''; if (k === 2) ecrire(S, 'RENAME', N.nom[0] + N.nom.slice(1).toLowerCase()); if (k === 4) { N.sur = !N.sur; S.message = N.sur ? { texte: 'DELETE FROM THE CARD ? PRESS AGAIN', attend: true } : null; } }, { nom: `ranger ${q}` });
      });
      return;
    }
    if (laCarte && !C.length) return;   // l'écran du haut le dit
    for (let k = 0; k < 8; k++) {
      const i = S.pageSons * 8 + k, x = k < 4 ? 4 : 130, y = 54 + (k % 4) * 26, q = C[k], nom = laCarte ? q[0] : nomDuSon(i), sien = nom === P.son.nom, tenu = i === S.tenu, x1 = laCarte ? x + 17 : x + 8, etiquette = laCarte ? q[2] : SONS[i]?.[1];
      if (tenu) cadre(E, x, y, 122, 24, BLANC, { r: 5 }); if (laCarte) { if (q[1]) grain(E, x + 9, y + 12, tenu ? BLANC : MOT, 1.6, tenu ? teinte : null); else rond(E, x + 9, y + 12, 1.8, tenu ? BLANC : MOT, { gras: 0.6 }); }
      const court = tenu && laCarte, dit = court ? bref(nom, 34) : nom, w = mot(E, x1, y + 7, dit, { n: tenu || sien ? BLANC : CLAIR }); if (sien) trait(E, [[x1, y + 20.5], [x1 + w, y + 20.5]], BLANC, { gras: 0.6, teinte });
      if (court) { const F = S.favoris.includes(nom); etoile(E, x + 90, y + 12, F ? BLANC : MOT, F ? teinte : null); for (const dx of [-5, 0, 5]) grain(E, x + 109 + dx, y + 12, CLAIR, 0.9); } else if (etiquette && largeurMot(dit) + largeurMot(etiquette, 1.5) < (laCarte ? 94 : 104)) lib(E, x + 116, y + 9, etiquette, { n: FAIBLE, a: 'd' });
      X.cible(x, y, court ? 74 : 122, 24, () => A.son(S, i, nom), { nom: `son ${nom}` });
      if (court) { X.cible(x + 74, y, 24, 24, () => { S.favoris = S.favoris.includes(nom) ? S.favoris.filter((f) => f !== nom) : [...S.favoris, nom]; }, { nom: 'favori' }); X.cible(x + 98, y, 24, 24, () => { S.panneau = { nom, tag: '', favori: S.favoris.includes(nom) }; }, { nom: 'ranger' }); }
    }
    return;
  }
  GROUPES.forEach((nom, g) => { choix(E, (XG[g] + XG[g + 1]) / 2, 59, g === 0 && P.son.sample ? 'SMPL' : nom, g === S.groupe, { teinte }); X.cible(XG[g], 52, XG[g + 1] - XG[g], 26, () => { S.groupe = g; S.croix = null; }, { nom: `groupe ${nom}` }); });
  const cle = S.groupe === 5 ? BLANC : MOT; rond(E, 228.5, 66, 2.6, cle); trait(E, [[231, 66], [231, 56], [236, 58.5], [236, 61]], cle);   // une note : le clavier
  if (S.groupe === 5) trait(E, [[224, 70.5], [239, 70.5]], BLANC, { teinte });
  X.cible(210, 52, 42, 26, () => { S.groupe = 5; S.croix = null; }, { nom: 'groupe piano' });
  if (S.groupe === 5) { piano(X, teinte); return; }
  // les huit réglages ; à leur gauche, les sous-pages du groupe s'il en a (les enveloppes, les LFO, ce qu'il y a de plus)
  const n = SOUS_PAGES[S.groupe].length, k = S.sous[S.groupe], x0 = n > 1 ? 52 : 4, l = (252 - x0) / 4;
  if (n > 1) for (let i = 0; i < n; i++) {
    const h = 78 / n, y = 80 + i * h, cy = y + h / 2; choix(E, 27, Math.round(cy - 5), nomSousPage(P.son, S.groupe, i), i === k, { teinte }); if (i !== k && sousPageSert(P.son, S.groupe, i)) grain(E, 27, Math.round(cy - 5) + 11.5, CLAIR, 0.8, teinte);
    X.cible(4, y, 46, h, () => { S.sous[S.groupe] = i; S.croix = null; }, { nom: `sous-page ${nomSousPage(P.son, S.groupe, i)}` });
  }
  casesDuSon(P.son, S.groupe, k).forEach(({ cle, r, vain, nom }, i) => reglage(X, x0 + (i % 4) * l, i < 4 ? 80 : 120, l, 39, r, { teinte, id: `son.${cle}`, nom, vain }));
}
/** Le sixième onglet du son : deux octaves pour l'essayer, et leur octave. */
function piano(X, teinte) {
  const { S, bas: E } = X;
  lib(E, 6, 86, 'OCTAVE', { n: MOT });
  trait(E, [[58, 89], [68, 89]], CLAIR); X.cible(48, 78, 30, 24, () => { S.octave = Math.max(0, S.octave - 1); }, { nom: 'octave −' });
  mot(E, 97, 85, `C${S.octave}`, { n: BLANC, a: 'c' });
  plus(E, 129, 89, CLAIR); X.cible(114, 78, 30, 24, () => { S.octave = Math.min(6, S.octave + 1); }, { nom: 'octave +' });
  const x0 = 8, l = 16, y0 = 105, h = 53, NOIRES = [0, 1, 3, 4, 5], BLANCHES = [0, 2, 4, 5, 7, 9, 11];
  forme(E, x0 - 1, y0 - 1, 15 * l + 2, h + 2, MOT, { r: 3 });
  for (let i = 1; i < 15; i++) trait(E, [[x0 + i * l, y0 + 1], [x0 + i * l, y0 + h - 1]], FAIBLE, { gras: 0.7 });
  for (let i = 0; i < 15; i++) { const n = 12 * (S.octave + 2 + Math.floor(i / 7)) + BLANCHES[i % 7]; if (S.touche === n) forme(E, x0 + i * l, y0, l, h, BLANC, { r: 2, teinte }); X.cible(x0 + i * l, y0, l, h, () => { S.touche = S.touche === n ? null : n; }, { nom: `touche ${nomDeNote(n)}`, piano: true }); }
  for (let i = 0; i < 14; i++) if (NOIRES.includes(i % 7)) { const x = x0 + (i + 1) * l - 5, n = 12 * (S.octave + 2 + Math.floor(i / 7)) + BLANCHES[i % 7] + 1; vider(E, x, y0, 10, 32); forme(E, x, y0 - 1, 10, 33, S.touche === n ? BLANC : MOT, { r: 2, teinte: S.touche === n ? teinte : null }); X.cible(x, y0, 10, 32, () => { S.touche = S.touche === n ? null : n; }, { nom: `touche ${nomDeNote(n)}`, piano: true }); }
}
function basSonBatterie(X) {
  const { S, M, bas: E } = X, B = M.batterie, F = B.futs[S.fut], teinte = COUL[4];
  B.futs.forEach((f, k) => { choix(E, 45 + k * 83, 33, f.nom, k === S.fut, { teinte, coupe: f.coupe }); X.cible(4 + k * 83, 26, 82, 26, () => A.fut(S, k), { nom: `fût ${f.nom}` }); });
  // La ligne de son son, celle d'une piste : ‹ et › le changent, le nom ouvre ses trente-deux sons (la vue des sons, `son-liste`), SMPL ceux de la
  // carte. La maquette n'en a que les premiers, tous de la première famille.
  const joue = F.sample, tourner = (d) => () => { if (joue) F.sample = null; else F.modele = (F.modele + d + F.modeles.length) % F.modeles.length; };
  chevron(E, 12, 65, -1); X.cible(4, 54, 30, 22, tourner(-1), { nom: 'modèle précédent' });
  chevron(E, 198, 65, 1); X.cible(176, 54, 30, 22, tourner(1), { nom: 'modèle suivant' });
  const dit = joue ? F.sample.nom : F.modeles[F.modele], lf = joue ? 0 : largeurMot('BASIC', 1.5) + 6, w = largeurMot(dit), x = 37 + (122 - w - lf) / 2;
  mot(E, x, 60, dit, { n: BLANC }); if (lf) lib(E, x + w + 6, 62, 'BASIC', { n: FAIBLE }); trait(E, [[x + w + lf + 5, 63], [x + w + lf + 9, 67.5], [x + w + lf + 13, 63]], CLAIR);
  choix(E, 231, 59, 'SMPL', !!joue, { teinte }); X.cible(210, 54, 42, 22, () => { F.sample = joue ? null : KICK; }, { nom: 'modèle SMPL' });
  F.reglages.slice(0, 4).forEach((r, i) => reglage(X, 4 + i * 62, 80, 62, 39, joue && i < 3 ? { nom: r.nom, v: 0, choix: ['-'] } : r, { teinte, id: `fut.${i}`, vain: !!joue && i < 3 }));
  reglage(X, 4, 120, 93, 39, F.reglages[4], { teinte, id: 'fut.4' }); reglage(X, 98, 120, 93, 39, F.reglages[5], { teinte, id: 'fut.5' });
  lib(E, 223, 123, 'MUTE', { n: F.coupe ? BLANC : MOT, a: 'c' }); curseur(E, 212, 137, F.coupe);
  X.cible(194, 120, 58, 39, () => { F.coupe = !F.coupe; }, { nom: 'MUTE' });
}

// --- Compo › Réglages ------------------------------------------------------------------------------------------------

const SECTIONS = [['PLAY', 34], ['TRACKS', 51], ['MIDI', 30], ['SONG', 38], ['SCREEN', 50], ['GROUP', 45]];
const reglagesDe = (M) => (M.reglages ??= {
  lecture: [{ nom: 'TEMPO', de: 40, a: 240, get v() { return M.tempo; }, set v(x) { M.tempo = x; } }, { nom: 'SWING', de: 50, a: 75, get v() { return M.swing; }, set v(x) { M.swing = x; } }, { nom: 'CLOCK', v: 0, choix: ['INT', 'EXT'] }, { nom: 'SEND', v: 1, choix: ['OFF', 'ON'] },
    { nom: 'ECHO', v: 6, de: 1, a: 16, dit: (v) => `${v}/16` }, { nom: 'RETURN', v: 50, de: 0, a: 100 }, { nom: 'LEVEL', v: 70, de: 0, a: 100 }, { nom: 'VOLUME', v: 100, de: 0, a: 100 },
    { nom: 'PHONES', v: 0, choix: ['STEREO', 'CLICK', 'SPLIT'] }, { nom: 'SOUNDS', v: 0, choix: ['TRACK', 'ONE'] }, { nom: 'CPU', v: 1, choix: ['LIGHT', 'NORMAL'] }],
  pistes: [0, 1, 2, 3, 4].map((t) => [{ nom: 'CH', v: t === 4 ? 10 : t + 1, de: 1, a: 16 }, { nom: 'OUT', v: 2, choix: ['SYNTH', 'MIDI', 'BOTH'] }]),
  adresse: [192, 168, 1, 10].map((v, i) => ({ nom: i ? '' : 'IP', v, de: 0, a: 255 })).concat([{ nom: 'PORT', v: 5004, de: 5000, a: 5099 }]),
  accent: 0, fixe: false, box: false,
});
function basReglages(X) {
  const { S, M, bas: E } = X, G = reglagesDe(M), teinte = COUL[0]; let x = 4;
  if (S.section === 2 && S.reseaux) { basReseaux(X); return; }
  SECTIONS.forEach(([nom, l], s) => { const x0 = x; choix(E, x + l / 2, 7, nom, s === S.section); X.cible(x0, 0, l, 26, () => { S.section = s; S.croix = null; }, { nom: `section ${nom}` }); x += l; });
  if (S.section === 0) {
    [['CLOCK', 0], ['ECHO AND OUT', 4], ['MACHINE', 8]].forEach(([titre, de], k) => { const y = 28 + k * 46; lib(E, 6, y, titre, { n: FAIBLE }); G.lecture.slice(de, de + 4).forEach((r, i) => reglage(X, 4 + i * 62, y + 10, 62, 32, r, { teinte, petit: true, id: `lecture.${de + i}` })); });
    lib(E, 221, 139, G.lecture[10].v ? '12 VOICES' : '8 VOICES', { n: MOT, a: 'c' });
  } else if (S.section === 1) {
    [['TRACK', 6], ['CHANNEL', 84], ['OUTPUT', 142], ['MUTE', 206]].forEach(([s, cx]) => lib(E, cx, 28, s, { n: FAIBLE }));
    PISTES.forEach((nom, t) => {
      const y = 38 + t * 24, o = t < 4 ? M.pistes[t] : M.batterie;
      grain(E, 10, y + 10, BLANC, 1, COUL[t]); (o.coupe ? barre : mot)(E, 18, y + 5, nom, { n: o.coupe ? MOT : BLANC });
      reglage(X, 80, y, 54, 22, G.pistes[t][0], { teinte: COUL[t], petit: true, nom: '', id: `pistes.${t}.0` }); reglage(X, 136, y, 60, 22, G.pistes[t][1], { teinte: COUL[t], petit: true, nom: '', id: `pistes.${t}.1` });
      reglage(X, 198, y, 54, 22, lie('', o, 'coupe', { choix: [false, true], dit: (v) => (v ? 'ON' : 'OFF') }), { teinte: COUL[t], petit: true, nom: '', id: `pistes.${t}.2` });
    });
  } else if (S.section === 2) {
    const W = S.wifi, joint = RESEAUX[W.rejoint], cherche = W.cherche > 0;
    for (const r of [3, 7, 11]) trait(E, arc(16, 48, r, r, -0.125, 0.125), W.allume ? BLANC : MOT); mot(E, 32, 31, 'WI-FI', { n: BLANC }); lib(E, 32, 45, !W.allume ? 'OFF' : cherche ? 'SEARCHING' : joint ? joint.nom : 'NOT JOINED', { n: joint && W.allume && !cherche ? CLAIR : FAIBLE, teinte: cherche ? AMBRE : null });
    X.cible(4, 26, 184, 34, () => { W.allume = !W.allume; W.cherche = W.allume ? 24 : 0; W.choisi = -1; W.rejoint = -1; S.session = false; }, { nom: 'Wi-Fi' });
    mene(E, 250, 37, 'NETWORKS'); X.cible(188, 26, 64, 34, () => { S.reseaux = true; S.croix = null; if (!W.allume) { W.allume = true; W.cherche = 24; } }, { nom: 'réseaux' });
    lib(E, 6, 65, 'MAC SESSION', { n: FAIBLE });
    G.adresse.forEach((r, i) => { reglage(X, 4 + i * 46 + (i === 4 ? 18 : 0), 74, i === 4 ? 46 : 44, 32, r, { teinte, petit: true, id: `adresse.${i}`, nom: r.nom }); if (i < 3) grain(E, 49 + i * 46, 96, MOT, 0.8); });
    rond(E, 16, 121, 5, BLANC); if (S.session) grain(E, 16, 121, BLANC, 1.4); mot(E, 32, 116, S.session ? 'CONNECTED' : 'CONNECT', { n: BLANC });
    X.cible(4, 108, 160, 28, () => { if (S.session) S.session = false; else if (W.rejoint >= 0 && !cherche) S.session = true; else moment(S, 'annonce-oups', { quoi: 'NO WI-FI' }, 12); }, { nom: 'session' });
    lib(E, 176, 117, 'FIXED', { n: MOT }); interrupteur(X, 222, 115, G, 'fixe');
    grain(E, 16, 146, S.session ? BLANC : FAIBLE, 1); lib(E, 32, 142, S.session ? 'SESSION OPEN' : 'SESSION STOPPED', { n: S.session ? CLAIR : MOT });
  } else if (S.section === 3) {
    const L = S.morceaux, nb = L.length, sur = L.some((q) => q.nom === M.nom); S.morceau = borne(S.morceau, 0, Math.max(0, nb - 1)); S.decal = borne(S.decal, 0, Math.max(0, nb - 3));
    lib(E, 6, 28, 'CURRENT', { n: FAIBLE }); lib(E, 249, 28, `${nb} SONG${nb === 1 ? '' : 'S'} ON CARD`, { n: FAIBLE, a: 'd' });
    nombre(E, 6, 38, M.nom, { r: 2, n: BLANC }); lib(E, 12 + largeurNombre(M.nom), 49, sur ? 'SAVED' : 'NOT SAVED', { n: MOT });
    // ceux de la carte, trois à la fois ; un trait sous celui qu'on a choisi
    if (!nb) lib(E, 6, 74, 'NO SONG SAVED', { n: FAIBLE });
    L.slice(S.decal, S.decal + 3).forEach((q, k) => { const i = S.decal + k, y = 61 + k * 23, la = i === S.morceau, w = mot(E, 10, y + 5, q.nom, { n: la ? BLANC : CLAIR }); if (S.croix === `morceau.${i}`) cadre(E, 4, y, 216, 23, BLANC, { r: 5 }); else if (la) dessous(E, 10, 10 + w, y + 18, { n: BLANC }); lib(E, 214, y + 7, q.nom === M.nom ? 'OPEN NOW' : `${q.tempo} · ${q.ton}`, { n: q.nom === M.nom ? BLANC : FAIBLE, a: 'd' }); X.cible(4, y, 216, 23, () => { S.morceau = i; S.croix = `morceau.${i}`; }, { nom: `morceau ${i + 1}` }); });
    for (const [y, d] of [[60, -1], [96, 1]]) { const va = d < 0 ? S.decal > 0 : S.decal + 3 < nb; trait(E, [[232, y + 16 - d * 3], [238, y + 16 + d * 3], [244, y + 16 - d * 3]], va ? CLAIR : 3); X.cible(224, y, 28, 34, () => { S.decal += d; S.croix = null; }, { nom: d < 0 ? 'liste ↑' : 'liste ↓' }); }
    if (S.envoi >= 0) {
      // vers le Mac : on le cherche, puis le morceau part ; tout s'arrête d'un toucher
      const cherche = !S.envoi; for (const r of [2.5, 5.5, 8.5]) trait(E, arc(14, 151, r, r, -0.125, 0.125), BLANC, { teinte: cherche ? AMBRE : null }); lib(E, 28, 139, cherche ? 'LOOKING FOR THE MAC' : `TO THE MAC · ${S.envoi}`, { n: BLANC, teinte: cherche ? AMBRE : null });
      if (cherche) dessous(E, 28, 180, 152, { attend: true }); else { trait(E, [[28, 152], [180, 152]], 3, { gras: 0.6 }); trait(E, [[28, 152], [28 + 1.52 * S.envoi, 152]], BLANC, { gras: 0.9 }); }
      lib(E, 248, 142, 'STOP', { n: CLAIR, a: 'd' }); X.cible(196, 132, 56, 28, () => { S.envoi = -1; }, { nom: 'arrêter l’envoi' }); return;
    }
    const FAIT = { SAVE: () => A.enregistrer(S), OPEN: () => { const q = L[S.morceau]; if (q) { M.nom = q.nom; M.tempo = q.tempo; } moment(S, 'pieuvre-attend', { morceau: M.nom }, 12); }, COPY: () => ecrire(S, 'NEW COPY', 'My song'), MAC: () => { if (S.wifi.rejoint >= 0) S.envoi = 0; else moment(S, 'annonce-oups', { quoi: 'NO WI-FI' }, 12); }, NEW: () => moment(S, 'annonce-oeuf', { nom: 'UNTITLED' }, 12), DEMO: () => moment(S, 'pieuvre-attend', { morceau: 'DEMO' }, 12), RENAME: () => ecrire(S, 'RENAME', 'Demo'), DELETE: () => { L.splice(S.morceau, 1); moment(S, 'annonce-balai', { quoi: 'SONG' }, 14); } };
    if (S.suite) [['NEW', 4, 46], ['DEMO', 54, 46], ['RENAME', 104, 56], ['DELETE', 162, 54]].forEach(([q, bx, l], k) => { if (k) lib(E, bx + l / 2, 142, q, { n: CLAIR, a: 'c' }); else lib(E, 6, 142, q, { n: CLAIR }); X.cible(bx, 132, l, 28, FAIT[q], { nom: q }); });
    else { mot(E, 6, 141, 'SAVE', { n: BLANC }); X.cible(4, 132, 66, 28, FAIT.SAVE, { nom: 'SAVE' }); [['OPEN', 73, 44], ['COPY', 120, 44], ['MAC', 167, 48]].forEach(([q, bx, l]) => { lib(E, bx + l / 2, 142, q, { n: CLAIR, a: 'c' }); X.cible(bx, 132, l, 28, FAIT[q], { nom: q }); }); }
    for (const dx of [-6, 0, 6]) grain(E, 235 + dx, 146, S.suite ? BLANC : CLAIR, 0.9); if (S.suite) dessous(E, 226, 244, 152, { n: BLANC }); X.cible(220, 132, 32, 28, () => { S.suite = !S.suite; }, { nom: 'suite' });
  } else if (S.section === 4) {
    lib(E, 6, 28, 'ACCENT', { n: FAIBLE });
    [['ROSE', [ROSE, BLEU, MENTHE, LILAS, AQUA]], ['LILAC', [LILAS, BLEU, MENTHE, ROSE, AQUA]], ['MINT', [MENTHE, BLEU, LILAS, ROSE, AQUA]], ['AMBER', [AMBRE, BLEU, MENTHE, LILAS, AQUA]]].forEach(([nom, T], k) => {
      const cx = 4 + (k % 2) * 126, cy = 38 + Math.floor(k / 2) * 46, ici = G.accent === k;
      const w = mot(E, cx + 2, cy + 6, nom, { n: ici ? BLANC : MOT }); if (ici) dessous(E, cx + 2, cx + 2 + w, cy + 20, { n: BLANC, teinte: T[0] });
      T.forEach((c, i) => grain(E, cx + 5 + i * 11, cy + 31, ici ? BLANC : MOT, 1.5, c));   // sa palette : cinq points
      X.cible(cx, cy, 122, 42, () => { G.accent = k; }, { nom: `accent ${nom}` });
    });
    lib(E, 6, 142, 'TAKOTAKT LAB', { n: MOT }); mene(E, 250, 142, 'OPEN');
  } else {
    const Q = S.ensemble, seul = Q.role === 'ALONE', cherche = Q.cherche > 0, mene_ = Q.role === 'LEAD', quitter = () => { Object.assign(Q, { role: 'ALONE', nb: 0, cherche: 0, trouves: [], recu: '' }); }, texte = (y, a, b, n = CLAIR) => { mot(E, 32, y, a, { n }); if (b) lib(E, 248, y + 2, b, { n: MOT, a: 'd' }); };
    for (const r of [3, 7, 11]) trait(E, arc(16, 48, r, r, -0.125, 0.125), seul ? MOT : BLANC); mot(E, 32, 31, 'GROUP', { n: BLANC });
    lib(E, 32, 45, seul ? 'ALONE' : cherche ? 'SEARCHING' : mene_ ? `LEADING · ${Q.nb + 1} PLAYERS` : `${Q.role === 'MIRROR' ? 'MIRROR OF' : 'FOLLOWING'} ${Q.chef}`, { n: seul ? FAIBLE : CLAIR, teinte: cherche ? AMBRE : null });
    if (seul) {
      // seul : mener, rejoindre, ou se faire le miroir d'une autre ; sans box, ou par elle, à l'adresse de celle qui mène
      [['LEAD', 'LEAD', 0], ['JOIN', 'FOLLOW', 1], ['MIRROR', 'MIRROR', 2]].forEach(([nom, r, k]) => { const bx = 4 + k * 84; mot(E, bx + (k ? 40 : 28), 73, nom, { n: CLAIR, a: k ? 'c' : 'g' }); X.cible(bx, 62, 80, 30, () => { Q.role = r; Q.nb = 0; Q.cherche = 24; Q.trouves = []; }, { nom: `groupe ${r}` }); });
      lib(E, 32, 104, 'VIA THE BOX', { n: G.box ? BLANC : MOT }); interrupteur(X, 120, 102, G, 'box');
      if (G.box) { lib(E, 12, 134, 'LEADER', { n: FAIBLE }); (G.chef ??= [192, 168, 1, 20].map((v) => ({ nom: '', v, de: 0, a: 255 }))).forEach((r, i) => { reglage(X, 60 + i * 48, 126, 46, 30, r, { teinte, petit: true, id: `chef.${i}`, nom: '' }); if (i < 3) grain(E, 107 + i * 48, 144, MOT, 0.8); }); }
    } else if (cherche || Q.trouves.length) {
      const L = Q.trouves; lib(E, 248, 73, 'LEAVE', { n: CLAIR, a: 'd' }); X.cible(190, 62, 62, 30, quitter, { nom: 'quitter' }); lib(E, 32, 73, L.length ? `${L.length} LEADERS` : 'NO LEADER YET', { n: MOT }); if (cherche) dessous(E, 32, 110, 86, { attend: true });
      L.forEach(([nom, plein], k) => { const y = 92 + k * 24; if (S.croix === `chef-trouve.${k}`) cadre(E, 24, y, 228, 24, BLANC, { r: 5 }); mot(E, 32, y + 6, nom, { n: plein ? MOT : BLANC }); lib(E, 242, y + 8, plein ? 'FULL' : 'JOIN', { n: plein ? FAIBLE : MOT, a: 'd' }); X.cible(24, y, 228, 24, () => { S.croix = `chef-trouve.${k}`; if (!plein) { Q.chef = nom; Q.cherche = 0; Q.trouves = []; Q.nb = 1; } }, { nom: `chef ${nom}` }); });
    } else {
      if (mene_) { mot(E, 32, 73, 'SEND SONG', { n: BLANC }); if (Q.envoi) dessous(E, 32, 32 + largeurMot('SEND SONG'), 87, { attend: true }); X.cible(24, 62, 150, 30, () => { Q.envoi = !Q.envoi; S.message = Q.envoi ? { texte: `SENDING ${M.nom}`, attend: true } : null; }, { nom: 'envoyer le projet' }); }
      else if (Q.recu) { mot(E, 32, 73, 'OPEN', { n: BLANC }); lib(E, 104, 75, 'KEEP', { n: CLAIR }); lib(E, 150, 75, 'IGNORE', { n: CLAIR }); [['OPEN', 24, 66], ['KEEP', 92, 46], ['IGNORE', 140, 56]].forEach(([q, bx, l]) => X.cible(bx, 62, l, 30, () => { Q.recu = ''; S.message = null; }, { nom: q })); }
      else lib(E, 32, 75, 'YOUR STEPS AND SOUNDS STAY YOURS', { n: FAIBLE });
      if (mene_ || Q.recu) { lib(E, 248, 75, 'LEAVE', { n: CLAIR, a: 'd' }); X.cible(204, 62, 48, 30, quitter, { nom: 'quitter' }); } else { lib(E, 248, 45, 'LEAVE', { n: CLAIR, a: 'd' }); X.cible(196, 28, 56, 34, quitter, { nom: 'quitter' }); }
      const L = mene_ ? [['SAM', '1.2 MS'], ['ALIX', '2.4 MS'], ['NOE', '3.6 MS'], ['LOU', '2.0 MS']].slice(0, Q.nb).map(([a, b]) => [a, Q.envoi ? 'RECEIVING' : `IN TIME · ${b}`]) : [[Q.chef, 'LEADS'], ...(Q.recu ? [[Q.recu, 'RECEIVED']] : [])];
      if (mene_ && !L.length) lib(E, 32, 104, 'NOBODY YET', { n: FAIBLE }); L.slice(0, 3).forEach(([a, b], k) => texte(98 + k * 20, a, b));
    }
  }
}
/** Réglages › MIDI › Réseaux : ceux que la DS a trouvés. Un toucher choisit, le second rejoint ; Retour en haut à gauche. */
function basReseaux(X) {
  const { S, bas: E } = X, W = S.wifi, cherche = W.cherche > 0, liste = W.allume && !cherche ? RESEAUX : [];
  chevron(E, 9, 12.5, -1); lib(E, 18, 9, 'BACK', { n: CLAIR }); X.cible(4, 0, 60, 26, () => { S.reseaux = false; S.croix = null; }, { nom: 'retour' });
  lib(E, 124, 9, cherche ? 'SEARCHING' : `${liste.length} NETWORKS`, { n: cherche ? BLANC : MOT, a: 'c', teinte: cherche ? AMBRE : null }); if (cherche) dessous(E, 98, 150, 20.5, { attend: true });
  if (!cherche) lib(E, 248, 9, 'SEARCH', { n: CLAIR, a: 'd' });
  X.cible(184, 0, 68, 26, () => { W.allume = true; W.cherche = 24; W.choisi = -1; S.croix = null; }, { nom: 'chercher' });
  for (let k = 0; k < 4; k++) {
    const y = 30 + k * 32, r = liste[k];
    if (!r) continue;
    const la = W.choisi === k, joint = W.rejoint === k, w = mot(E, 14, y + 9, r.nom, { n: la || joint ? BLANC : CLAIR });
    if (la) cadre(E, 4, y, 248, 28, BLANC, { r: 5 }); if (joint) trait(E, [[14, y + 22.5], [14 + w, y + 22.5]], BLANC, { gras: 0.6, teinte: COUL[0] });
    lib(E, 204, y + 11, joint ? 'JOINED' : r.ouvert ? 'OPEN' : 'KEY', { n: joint ? BLANC : MOT, a: 'd' });
    for (let b = 0; b < 3; b++) trait(E, arc(228, y + 22, 4 + b * 4, 4 + b * 4, -0.125, 0.125), b < r.force ? (la || joint ? BLANC : CLAIR) : 3);
    X.cible(4, y, 248, 30, () => { if (W.choisi === k) { if (r.ouvert) W.rejoint = k; else ecrire(S, 'KEY', '', { max: 23, maj: false }); } W.choisi = k; S.croix = `reseau.${k}`; }, { nom: `réseau ${r.nom}` });
  }
}
/** Un interrupteur : un trait, un rond d'un côté ou de l'autre. */
function curseur(E, x, y, on) { trait(E, [[x, y + 6], [x + 22, y + 6]], FAIBLE); vider(E, on ? x + 16 : x - 1, y, 12, 12); rond(E, on ? x + 21 : x + 4, y + 6, 4.5, on ? BLANC : MOT); }
function interrupteur(X, x, y, o, cle) { curseur(X.bas, x, y, o[cle]); X.cible(x - 6, y - 6, 36, 24, () => { o[cle] = !o[cle]; }, { nom: `interrupteur ${cle}` }); }

// --- Le clavier ------------------------------------------------------------------------------------------------------

const LETTRES = ['azertyuiop', 'qsdfghjklm', '^wxcvbn\u00e9\u00e8<', ['123', '\u00e0', '\u00e7', ' ', '-', "'"]], SIGNES = ['1234567890', '\u00ea\u00f4\u00ee\u00fb\u00eb\u00ef\u00fc()?', '^#&+=!,.:<', ['abc', '/', '%', ' ', '_', '@']];
const ACCENTS = { '\u00e9': ['e', '\u00b4'], '\u00e8': ['e', '`'], '\u00e0': ['a', '`'], '\u00e7': ['c', '\u00b8'], '\u00ea': ['e', '^'], '\u00f4': ['o', '^'], '\u00ee': ['i', '^'], '\u00fb': ['u', '^'], '\u00eb': ['e', ':'], '\u00ef': ['i', ':'], '\u00fc': ['u', ':'] };
/** Une lettre telle qu'on l'écrit, majuscule ou minuscule, son accent compris ; (x, y) : son milieu, le haut des capitales. */
function lettre(E, x, y, c, n = BLANC, z = 1) {
  const T = E.vue(z, x, y, null, 1.9 / z), petit = c.toLowerCase() === c, [base, accent] = ACCENTS[c.toLowerCase()] ?? [c], q = petit ? base : base.toUpperCase(), h = petit ? 3 : -3;
  if (/[a-zA-Z0-9]/.test(base)) PLUME.lettre(T, 0, 0, base === 'i' && accent && petit ? 'i' : q, n); else if (base === '_') T.trait([[-3, 12], [3, 12]], n); else if (base === '@') { T.rond(0, 6.5, 5.5, n); T.rond(0, 6.5, 2, n); } else if (base !== ' ') { T.finir(); mot(E, x, y + 2 * z, base === '`' ? "'" : base, { n, a: 'c', z: z * 2 }); return; }
  if (accent === '\u00b4') T.trait([[-1, h], [1.5, h - 2.5]], n); if (accent === '`') T.trait([[1, h], [-1.5, h - 2.5]], n); if (accent === '^') T.trait([[-2, h], [0, h - 2.5], [2, h]], n); if (accent === ':') { T.pt(-2, h - 1, n); T.pt(2, h - 1, n); } if (accent === '\u00b8') T.trait([[0, 12], [1, 14], [-1, 15]], n);
  T.finir();
}
/** Écrire un nom, une clé, une recherche : le champ, et les touches à leur place d'aujourd'hui (AZERTY). */
function basClavier(X) {
  const { S, bas: E } = X, K = S.clavier, R = K.signes ? SIGNES : LETTRES;
  lib(E, 8, 9, 'CANCEL', { n: MOT }); X.cible(4, 0, 62, 26, () => { S.clavier = null; }, { nom: 'annuler' });
  if (K.supprime) { corbeille(E, 88, 13, CLAIR); lib(E, 100, 9, 'DELETE SCENE', { n: CLAIR }); X.cible(76, 0, 100, 26, () => { S.clavier = null; }, { nom: 'supprimer la scène' }); } else mot(E, 128, 7, K.quoi, { n: BLANC, a: 'c' });
  mot(E, 248, 7, 'OK', { n: BLANC, a: 'd' }); X.cible(190, 0, 62, 26, () => { S.clavier = null; if (K.quoi === 'KEY') S.wifi.rejoint = S.wifi.choisi; if (K.quoi === 'SEARCH') S.recherche = K.texte.toUpperCase().slice(0, 8); }, { nom: 'valider' });
  // ce qu'on écrit, son curseur, ce qui reste
  let x = 9; for (const c of K.texte) { const w = c === ' ' ? 7 : c === 'i' || c === 'l' ? 7 : 12; lettre(E, x + w / 2, 30, c, BLANC, 1.5); x += w; } if (K.texte.length < K.max) trait(E, [[x + 3, 30], [x + 3, 49]], BLANC, { teinte: COUL[0] });
  dessous(E, 6, 250, 53, { n: FOND }); lib(E, 250, 36, `${K.max - K.texte.length} LEFT`, { n: FAIBLE, a: 'd' });
  const taper = (c) => () => { if (c === '<') K.texte = K.texte.slice(0, -1); else if (c === '^') K.maj = !K.maj; else if (c === '123' || c === 'abc') K.signes = !K.signes; else if (K.texte.length < K.max) K.texte += K.maj ? c.toUpperCase() : c; };
  R.forEach((rang, r) => {
    const y = 56 + r * 26, large = typeof rang !== 'string', L = large ? [54, 24, 24, 92, 26, 28] : null; let kx = 4;
    [...rang].forEach((c, k) => {
      const l = large ? L[k] : 24.8, cx = kx + l / 2, ici = K.croix[0] === r && K.croix[1] === k, n = ici ? BLANC : CLAIR; if (ici) cadre(E, Math.round(kx), y, Math.round(l), 25, BLANC, { r: 5 });
      if (c === '^') { trait(E, [[cx - 5, y + 13], [cx, y + 7], [cx + 5, y + 13]], K.maj ? BLANC : MOT); trait(E, [[cx, y + 8], [cx, y + 18]], K.maj ? BLANC : MOT); if (K.maj) dessous(E, cx - 6, cx + 6, y + 21, { n: BLANC, teinte: COUL[0] }); }
      else if (c === '<') { trait(E, [[cx - 8, y + 12.5], [cx - 3, y + 7], [cx + 7, y + 7], [cx + 7, y + 18], [cx - 3, y + 18], [cx - 8, y + 12.5]], MOT); trait(E, [[cx - 1, y + 10], [cx + 4, y + 15]], MOT); trait(E, [[cx + 4, y + 10], [cx - 1, y + 15]], MOT); }
      else if (c === ' ') { trait(E, [[cx - 30, y + 11], [cx - 30, y + 16], [cx + 30, y + 16], [cx + 30, y + 11]], n); } else if (c.length > 1) lib(E, cx, y + 9, c === '123' ? '123' : 'ABC', { n, a: 'c' }); else lettre(E, cx, y + 6, K.maj ? c.toUpperCase() : c, n);
      X.cible(Math.round(kx), y, Math.round(kx + l) - Math.round(kx), 26, () => { K.croix = [r, k]; taper(c)(); }, { nom: `touche ${c}` }); kx += l;
    });
  });
}
const ecrire = (S, quoi, texte = '', o = {}) => { S.clavier = { quoi, texte, max: 23, maj: !texte, signes: false, croix: [0, 0], ...o }; };

// --- Live ------------------------------------------------------------------------------------------------------------

const retour = (E, x, y, teinte, n = BLANC) => { trait(E, arc(x, y, 4, 4, 0.2, 1), n, { gras: 0.8, teinte }); trait(E, [[x - 4, y - 6], [x - 1, y - 4], [x - 3, y - 1]], n, { gras: 0.8, teinte }); };
const garder = (E, x, y, n = CLAIR) => { for (const P of [[[x, y - 5], [x, y + 2]], [[x - 3, y - 1], [x, y + 2], [x + 3, y - 1]], [[x - 5, y + 2], [x - 5, y + 5], [x + 5, y + 5], [x + 5, y + 2]]]) trait(E, P, n, { gras: 0.8 }); };
/** Dans combien de mesures part ce qui attend. */
const dans = (S) => 1;
function basJouer(X) {
  const { S, M, bas: E } = X, N = M.scenes.length, attend = S.attente !== -1, fin = S.attente === -2 || (!attend && S.scene + 1 >= N), suit = attend && S.attente >= 0 ? S.attente : (S.scene + 1) % N, vont = sonnent(S);
  if (S.attente === S.scene) dessous(E, 12, 32, 38, { attend: true }); trait(E, [[15, 15], [15, 29]], CLAIR); trait(E, [[29, 15], [19, 22], [29, 29], [29, 15]], CLAIR);
  X.cible(4, 2, 36, 40, () => A.rejouer(S), { nom: 'rejouer' });
  dessous(E, 54, 246, 39, { attend: attend && S.attente !== S.scene });
  lib(E, 54, 6, attend ? 'WAITING' : 'NEXT', { n: attend ? BLANC : MOT, teinte: attend ? AMBRE : null }); lib(E, 224, 6, attend ? `IN ${4 - (Math.floor(S.t / 4) % 4)} BEATS` : ['AT THE BAR', 'IN 4 BARS', 'AT THE END'][M.quand], { n: attend ? BLANC : MOT, a: 'd', teinte: attend ? AMBRE : null });
  nombre(E, 54, 16, fin ? 'END' : M.scenes[suit].nom, { r: 2, n: BLANC }); trait(E, [[232, 15], [242, 22], [232, 29], [232, 15]], CLAIR); trait(E, [[245, 15], [245, 29]], CLAIR);
  X.cible(44, 2, 208, 40, () => A.suivante(S), { nom: 'suivante' });
  CIBLES.forEach((nom, k) => {
    const px = [4, 67, 130, 193][k % 4], py = k < 4 ? 44 : 91, piste = Math.min(k, 4), dedans = M.scenes[S.scene].jouent[k], coupe = coupee(S, k), attente = S.attentes[k], vif = vont[k] && S.joue;
    dessous(E, px + 4, px + 55, py + 40, attente ? { attend: true } : vif ? { n: BLANC, teinte: COUL[piste] } : {});   // un pad qui sonne : sa teinte ; qui attend : l'ambre, en tirets
    (coupe ? barre : mot)(E, px + 4, py + 6, nom, { n: coupe ? MOT : dedans ? BLANC : FAIBLE, z: 1.5 });
    const etat = attente ? 'NEXT BAR' : coupe ? 'MUTED' : !dedans ? 'OUT' : k < 4 ? M.pistes[k].son.nom : k === 4 ? 'KIT' : M.batterie.futs[k - 5].modeles[M.batterie.futs[k - 5].modele];
    lib(E, px + 4, py + 17, etat, { n: attente ? BLANC : coupe || !dedans ? FAIBLE : MOT, teinte: attente ? AMBRE : null });
    const P = k < 4 ? M.pistes[k].pas : k === 4 ? { ...M.batterie.futs[0].pas, ...M.batterie.futs[1].pas, ...M.batterie.futs[2].pas } : M.batterie.futs[k - 5].pas, L = k < 4 ? M.pistes[k].longueur : M.batterie.longueur, base = S.joue ? Math.floor((S.t % L) / 16) * 16 : 0, tete = S.joue ? Math.floor(S.t) % 16 : -1;
    for (let i = 0; i < 16; i++) { const x0 = px + 5 + i * 3.25; if (i === tete && dedans) trait(E, [[x0, py + 29], [x0, py + 36]], BLANC, { gras: 0.6 }); else if (P[base + i] && dedans) trait(E, [[x0, py + 31], [x0, py + 36]], coupe ? FAIBLE : CLAIR, { gras: 0.6, teinte: coupe ? null : COUL[piste] }); }
    X.cible(px, py, 59, 43, () => A.cible(S, k), { nom: `pad ${nom}` });
  });
  const ecarts = S.ecarts + S.attentes.filter(Boolean).length;
  retour(E, 13, 149, ecarts ? AMBRE : null, ecarts ? BLANC : MOT); lib(E, 25, 145, ecarts ? `REVERT SCENE · ${ecarts}` : 'REVERT SCENE', { n: ecarts ? BLANC : MOT, teinte: ecarts ? AMBRE : null });
  X.cible(4, 137, 122, 24, () => A.revenir(S), { nom: 'revenir' });
  aDroite(E, 248, 145, 'KEEP IN SCENE', garder);
  X.cible(130, 137, 122, 24, () => { M.scenes[S.scene].jouent = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (coupee(S, k) ? 0 : M.scenes[S.scene].jouent[k])); S.ecarts = 0; A.revenir(S, false); moment(S, 'bocal', { quoi: 'KEPT', nom: M.scenes[S.scene].nom }, 8); }, { nom: 'garder' });
}
function basScenes(X) {
  const { S, M, bas: E } = X, N = M.scenes.length, Sc = M.scenes[S.scene];
  trait(E, [[11, 13], [21, 13]], CLAIR); X.cible(4, 2, 24, 26, () => { M.tempo = Math.max(40, M.tempo - 1); }, { nom: 'tempo −' });
  mot(E, 50, 8, String(M.tempo), { n: BLANC, a: 'c' });
  plus(E, 84, 13, CLAIR); X.cible(72, 2, 24, 26, () => { M.tempo = Math.min(240, M.tempo + 1); }, { nom: 'tempo +' });
  lib(E, 120, 9, 'TAP', { n: CLAIR, a: 'c' }); X.cible(100, 2, 40, 26, () => moment(S, 'pieuvre-tape', { bpm: M.tempo }, 8), { nom: 'tap' });
  ['BAR', '4 BARS', 'END'].forEach((s, k) => { choix(E, [160, 198, 238][k], 9, s, M.quand === k); X.cible([144, 176, 222][k], 2, [32, 46, 30][k], 26, () => { M.quand = k; }, { nom: `quand ${s}` }); });
  for (let i = 0; i < 8; i++) {
    const x = [4, 67, 130, 193][i % 4], y = i < 4 ? 30 : 78, sc = M.scenes[i];
    if (!sc) { if (i === N) { plus(E, x + 29.5, y + 21.5); X.cible(x, y, 59, 43, () => { M.scenes.push({ nom: `SCENE ${N + 1}`, mesures: 8, jouent: [...Sc.jouent] }); }, { nom: 'scène +' }); } continue; }
    const attend = S.attente === i, joue = S.joue && S.scene === i;
    dessous(E, x + 4, x + 55, y + 40, attend ? { attend: true } : i === S.scene ? { n: BLANC } : {});   // celle qui joue (ou qu'on a choisie) : un trait blanc ; celle qui attend : l'ambre
    lib(E, x + 4, y + 5, String(i + 1), { n: joue ? BLANC : MOT }); [0, 1, 2, 3, 4].forEach((t) => { if (sc.jouent[t]) grain(E, x + 30 + t * 6, y + 8.5, CLAIR, 0.9, COUL[t]); else grain(E, x + 30 + t * 6, y + 8.5, 3, 0.6); });
    lib(E, x + 4, y + 16, sc.nom, { n: i === S.scene ? BLANC : CLAIR }); lib(E, x + 4, y + 28, `${sc.mesures} BARS`, { n: FAIBLE }); if (M.suites) lib(E, x + 16, y + 5, 'ABCDEFGH'[sc.suite], { n: sc.suite ? BLANC : FAIBLE, teinte: sc.suite ? COUL[0] : null });
    X.cible(x, y, 59, 43, () => A.scene(S, i), { nom: `scène ${i + 1}` });
  }
  chevron(E, 12, 140, -1); lib(E, 26, 136, 'BARS', { n: MOT }); mot(E, 78, 135, String(Sc.mesures), { n: BLANC, a: 'c' }); chevron(E, 104, 140, 1);
  const CYCLES = [1, 2, 4, 8, 12, 16, 24, 32, 48, 64], pas = (d) => { Sc.mesures = CYCLES[borne(CYCLES.indexOf(Sc.mesures) + d, 0, CYCLES.length - 1)]; };
  X.cible(4, 126, 55, 28, () => pas(-1), { nom: 'cycle −' }); X.cible(59, 126, 55, 28, () => pas(1), { nom: 'cycle +' });
  garder(E, 130, 140); lib(E, 141, 136, 'KEEP', { n: CLAIR }); X.cible(118, 126, 70, 28, () => moment(S, 'bocal', { quoi: 'KEPT', nom: Sc.nom }, 8), { nom: 'garder la scène' });
  lib(E, 248, 136, 'RENAME', { n: CLAIR, a: 'd' });
  X.cible(192, 126, 60, 28, () => ecrire(S, 'RENAME', Sc.nom[0] + Sc.nom.slice(1).toLowerCase(), { max: 11, supprime: true, scene: true }), { nom: 'renommer' });
}
/** Tenir, quand le son d'une piste se lit à une place (une table, un nuage) : le filtre à gauche, cette place à droite, les
 *  gestes dessous, un de plus (geler). */
function basGestesTable(X) {
  const { S, bas: E } = X, [gx, gy] = S.xy, tenu = gx || gy, P = S.table, plat = (cx, cy, a, b) => { for (const [x0, y0, x1, y1] of [[cx, cy - b, cx, cy + b], [cx - a, cy, cx + a, cy]]) { if (x0 === x1 && !b) continue; const v = x0 === x1; trait(E, [[x0, y0], [x1, y1]], FOND, { gras: 0.6 }); for (const [u, w] of [[x0, y0], [x1, y1]]) trait(E, v ? [[u - 3, w], [u + 3, w]] : [[u, w - 3], [u, w + 3]], MOT, { gras: 0.6 }); } };
  lib(E, 8, 8, 'FILTER', { n: tenu ? BLANC : CLAIR }); plat(64, 44, 54, 24); if (tenu) lib(E, 120, 8, `${gx > 0 ? '+' : ''}${Math.round(gx * 50)} · ${gy > 0 ? '+' : ''}${Math.round(gy * 77)}`, { n: BLANC, a: 'd' }); lib(E, 8, 73, 'DARK', { n: FAIBLE }); lib(E, 120, 73, 'BRIGHT', { n: FAIBLE, a: 'd' });
  if (tenu) trait(E, [[64, 44], [64 + gx * 54, 44 - gy * 24]], CLAIR, { gras: 0.6 }); vider(E, Math.round(64 + gx * 54) - 5, Math.round(44 - gy * 24) - 5, 10, 10); rond(E, 64 + gx * 54, 44 - gy * 24, tenu ? 5 : 4, tenu ? BLANC : MOT);
  X.cible(4, 4, 122, 80, () => { S.xy = [0, 0]; }, { nom: 'filtre', glisser: (d, v0, x, y) => { S.xy = [borne((x - 64) / 54, -1, 1), borne((44 - y) / 24, -1, 1)]; }, valeur: () => 0, lacher: () => { S.xy = [0, 0]; } });
  lib(E, 136, 8, 'TABLE', { n: P > 0 ? BLANC : CLAIR }); lib(E, 248, 8, String(Math.round(P * 100)), { n: P > 0 ? BLANC : MOT, a: 'd' }); plat(192, 44, 54, 0); lib(E, 136, 73, 'START', { n: FAIBLE }); lib(E, 248, 73, 'END', { n: FAIBLE, a: 'd' });
  trait(E, [[138, 44], [138 + P * 108, 44]], BLANC, { gras: 0.8, teinte: COUL[0] }); vider(E, Math.round(138 + P * 108) - 5, 39, 10, 10); rond(E, 138 + P * 108, 44, P > 0 ? 5 : 4, P > 0 ? BLANC : MOT);
  X.cible(130, 4, 122, 80, () => { S.table = 0; }, { nom: 'table', glisser: (d, v0, x) => { S.table = borne((x - 138) / 108, 0, 1); }, valeur: () => 0 });
  [['BREAK', 'Y'], ['ROLL', 'X'], ['ECHO', 'B'], ['FREEZE', '']].forEach(([nom, touche], k) => { const x = 4 + k * 62, on = S.tenus[nom]; mot(E, x + 29, 91, nom, { n: on ? BLANC : CLAIR, a: 'c', z: nom.length > 5 ? 1.5 : 2 }); lib(E, x + 29, 105, touche || 'CLOUD', { n: FAIBLE, a: 'c' }); dessous(E, x + 5, x + 53, 116, on ? { n: BLANC } : {}); X.cible(x, 86, 58, 36, () => { S.tenus[nom] = !on; }, { nom: `geste ${nom}` }); });
  cibles(X);
}
/** Les pistes que visent le filtre et l'écho. */
function cibles(X) { const { S, bas: E } = X; PISTES.slice(0, 4).forEach((nom, t) => { const x = 4 + t * 62, on = S.filtre[t]; lib(E, x + 29, 135, nom, { n: on ? BLANC : MOT, a: 'c' }); dessous(E, x + 5, x + 53, 147, on ? { n: BLANC, teinte: COUL[t] } : {}); X.cible(x, 124, 58, 28, () => { S.filtre[t] = on ? 0 : 1; }, { nom: `filtre ${nom}` }); }); }
function basGestes(X) {
  if (X.S.table >= 0) { basGestesTable(X); return; }
  const { S, M, bas: E } = X, [gx, gy] = S.xy, cx = 80, cy = 63, px = cx + gx * 70, py = cy - gy * 52, tenu = gx || gy;
  lib(E, 8, 8, 'FILTER', { n: tenu ? BLANC : CLAIR }); if (tenu) lib(E, 150, 8, `${gx > 0 ? '+' : ''}${Math.round(gx * 50)} · ${gy > 0 ? '+' : ''}${Math.round(gy * 77)}`, { n: BLANC, a: 'd' });
  // ses deux axes, d'un bout à l'autre de la course du stylet ; un petit trait à chaque bout
  for (const [a, b, c, d] of [[cx, cy - 46, cx, cy + 46], [cx - 70, cy, cx + 70, cy]]) { const v = a === c; trait(E, [[a, b], [c, d]], FOND, { gras: 0.6 }); for (const [u, w] of [[a, b], [c, d]]) trait(E, v ? [[u - 3, w], [u + 3, w]] : [[u, w - 3], [u, w + 3]], MOT, { gras: 0.6 }); }
  lib(E, 8, 111, 'DARK', { n: FAIBLE }); lib(E, 150, 111, 'BRIGHT', { n: FAIBLE, a: 'd' });
  if (tenu) { trait(E, [[cx, cy], [px, py]], CLAIR, { gras: 0.6 }); grain(E, cx, cy, MOT, 1); vider(E, px - 5, py - 5, 10, 10); rond(E, px, py, 5, BLANC); } else rond(E, cx, cy, 4, MOT);
  X.cible(4, 4, 152, 118, () => { S.xy = [0, 0]; }, { nom: 'filtre', glisser: (d, v0, x, y) => { S.xy = [borne((x - cx) / 70, -1, 1), borne((cy - y) / 52, -1, 1)]; }, valeur: () => 0, lacher: () => { S.xy = [0, 0]; } });
  [['BREAK', 'Y', 'KICK + BASS'], ['ROLL', 'X', 'SNARE 1/16'], ['ECHO', 'B', 'SEND']].forEach(([nom, touche, quoi], k) => {
    const y = 4 + k * 40, t = S.tenus[nom];
    mot(E, 172, y + 4, nom, { n: t ? BLANC : CLAIR }); lib(E, 172, y + 18, quoi, { n: FAIBLE }); lib(E, 248, y + 6, touche, { n: MOT, a: 'd' }); dessous(E, 172, 248, y + 31, t ? { n: BLANC } : {});
    X.cible(160, y, 92, 36, () => { S.tenus[nom] = !S.tenus[nom]; }, { nom: `geste ${nom}` });
  });
  cibles(X);
}
function basMixage(X) {
  const { S, M, bas: E } = X, G = (M.mixage ??= { niveau: { nom: 'LEVEL', v: 70, de: 0, a: 100 }, volume: { nom: 'VOL', v: 100, de: 0, a: 127 } });
  ['CHORD', 'BASS', 'ARP', 'MELO', 'DRUMS', 'MAIN'].forEach((nom, k) => {
    const x = 4 + k * 42, cx = x + 20, teinte = k < 5 ? COUL[k] : null, o = k < 4 ? M.pistes[k] : M.batterie, coupe = k < 5 && o.coupe, attente = k < 5 && S.attentes[k];
    const vol = k < 4 ? o.son.p.volume : k === 4 ? lie('VOL', o, 'volume', { a: 127 }) : G.volume, echo = k < 4 ? o.son.p.echo : k === 4 ? lie('ECHO', o, 'echo') : G.niveau;
    (coupe ? barre : mot)(E, cx, 6, nom, { n: coupe ? FAIBLE : BLANC, z: 1.5, a: 'c' }); dessous(E, x + 8, x + 32, 17.5, { n: coupe ? 3 : BLANC, teinte: coupe ? null : teinte });
    lib(E, cx, 23, k < 5 ? 'ECHO' : 'LEVEL', { n: FAIBLE, a: 'c' }); lib(E, cx, 34, String(echo.v), { n: CLAIR, a: 'c' });
    X.cible(x, 20, 40, 26, () => {}, { nom: `écho ${nom}`, glisser: (d, v0) => { echo.v = borne(Math.round(v0 + d), 0, 100); }, valeur: () => echo.v });
    mot(E, cx, 49, String(vol.v), { n: coupe ? FAIBLE : BLANC, a: 'c' });
    const y0 = 64, y1 = 124, yv = y1 - ((vol.v - (vol.de ?? 0)) / ((vol.a ?? 100) - (vol.de ?? 0))) * (y1 - y0);
    trait(E, [[cx, y0], [cx, y1]], 3, { gras: 0.6 }); trait(E, [[cx, yv], [cx, y1]], coupe ? FAIBLE : BLANC, { gras: 0.8, teinte: coupe ? null : teinte }); vider(E, cx - 10, Math.round(yv) - 3, 20, 6); trait(E, [[cx - 9, yv], [cx + 9, yv]], coupe ? MOT : BLANC, { gras: 1.4 });
    if (k === 5 && S.joue) for (const dx of [14, 17]) trait(E, [[cx + dx - 3, y1], [cx + dx - 3, y1 - 40 - 8 * Math.sin(S.t * 1.5 + dx)]], CLAIR, { gras: 0.6 });
    X.cible(x, 46, 40, 82, () => {}, { nom: `volume ${nom}`, glisser: (d, v0, gxp, gyp) => { vol.v = borne(Math.round(((y1 - gyp) / (y1 - y0)) * (vol.a ?? 100)), vol.de ?? 0, vol.a ?? 100); }, valeur: () => vol.v });
    if (k < 5) { lib(E, cx, 138, 'MUTE', { n: attente || coupe ? BLANC : MOT, a: 'c', teinte: attente ? AMBRE : null }); if (attente || coupe) dessous(E, cx - 14, cx + 14, 150, { n: BLANC, attend: attente }); X.cible(x, 130, 40, 26, () => A.cible(S, k), { nom: `couper ${nom}` }); }
    else lib(E, cx, 138, 'OUT', { n: FAIBLE, a: 'c' });
  });
}

// --- L'écran du haut -------------------------------------------------------------------------------------------------

/** Sous le dessin : la progression. L'accord qui joue (ou celui qu'on a choisi) en blanc sur un trait rose, la boucle entière dessous. */
function accordsEnBande(E, M, ici, tete = -1) {
  const total = M.accords.reduce((s, a) => s + a.temps, 0), l = D_HAUT - G_HAUT + 4; let x = G_HAUT;
  M.accords.forEach((a, i) => {
    const w = (l * a.temps) / total, nom = nomAccord(a), tient = largeurNombre(nom) <= w - 8;
    if (tient) nombre(E, x + 5, BANDE_Y + 1, nom, { r: 2, n: i === ici ? BLANC : FAIBLE }); else if (largeurMot(nom) <= w - 6) mot(E, x + 5, BANDE_Y + 8, nom, { n: i === ici ? BLANC : FAIBLE });
    trait(E, [[x, BANDE_Y + 20], [x, BANDE_Y + 24], [x + w - 4, BANDE_Y + 24]], i === ici ? BLANC : FOND, { gras: i === ici ? 1 : 0.7, teinte: i === ici ? COUL[0] : null });
    x += w;
  });
  if (tete >= 0) grain(E, G_HAUT + (l - 4) * tete, BANDE_Y + 24, BLANC, 1.1);
}
/** Sous le dessin : la piste (de sa teinte), le nom du son, et ce qu'il est en une ligne. */
function sonEnBande(E, piste, nom, resume) {
  if (nom) { lib(E, G_HAUT, BANDE_Y + 2, PISTES[piste], { n: BLANC, teinte: COUL[piste] }); mot(E, G_HAUT, BANDE_Y + 14, nom, { n: BLANC }); lib(E, D_HAUT, BANDE_Y + 16, resume, { n: FAIBLE, a: 'd' }); }
  else { lib(E, G_HAUT, BANDE_Y + 9, PISTES[piste], { n: BLANC, teinte: COUL[piste] }); lib(E, D_HAUT, BANDE_Y + 9, resume, { n: FAIBLE, a: 'd' }); }
}
const resumeDuSon = ({ p }) => { const uni = p.unisson.v; return `${dire(p.osc1)} + ${dire(p.osc2)}${p.semi.v ? ` ${dire(p.semi)}` : ''} · ${dire(p.jeu)}${uni > 1 ? ` · ${uni} VOICES` : ''}`; };
/** Où est la croix dans un panneau : son rang parmi `prefixe…`, ou −1. */
const rang = (S, prefixe) => (S.croix?.startsWith(prefixe) ? +S.croix.slice(prefixe.length) : -1);
/** Ce qui vient souvent après chaque degré de la gamme majeure (des rangs de DEGRES), le plus fréquent d'abord. */
const ENSUITE = [[3, 4, 5], [4, 6, 3], [5, 3, 1], [4, 0, 1], [0, 5, 3], [3, 1, 4], [0, 5, 2]];
const accordDuDegre = ([nom, demi, type], M) => [NOTES[(M.tonique + demi) % 12] + (type === 1 ? 'm' : type === 5 ? 'DIM' : ''), nom];
/** La vitesse d'un LFO (en hertz) dite en valeur de note, la plus proche au tempo du morceau : un rang de la molette RATE du bateau. */
const enNotes = (hz, tempo) => { const temps = tempo / 60 / Math.max(0.05, hz), V = [32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125]; return V.reduce((m, v, k) => (Math.abs(Math.log(v / temps)) < Math.abs(Math.log(V[m] / temps)) ? k : m), 0); };

function haut(X) {
  const { S, M, haut: E } = X, live = S.mode === 'live', page = S.page[S.mode], t = S.piste, tq = secondes(S.t), ac = accordAu(M, S.t), vont = sonnent(S);
  const voix = S.joue ? [0, 0, 0, 1, 2, 3].filter((k) => vont[k]) : S.tenu >= 0 || S.touche ? [t, t, t].slice(0, t < 4 ? 3 : 0) : [];
  const quand = S.joue ? { t: tq } : {}, elle = S.joue ? 0 : 1, neufs = { dossier: 'dessins-neufs', cachette: elle };
  entete(E, { joue: S.joue, tempo: M.tempo.toFixed(1), position: S.joue ? position(S.t) : '', horloge: { LEAD: 'LEAD', FOLLOW: 'FOLLOW', MIRROR: 'MIRROR' }[S.ensemble.role] ?? ['INT', 'EXT'][M.reglages?.lecture[2].v ?? 0] });
  if (S.moment) { const m = S.moment, e = typeof m.etat === 'function' ? m.etat(Math.min(1, (S.horloge - m.de) / m.dure)) : m.etat; dessin(E, m.nom, DESSIN_X, DESSIN_Y, { ...e, ...(m.fige ? {} : { t: secondes(S.horloge - m.de) }) }, { dossier: m.dossier ?? 'dessins' }); }
  else if (S.clavier) {
    const K = S.clavier, der = K.texte.at(-1) ?? ' ', SIGNES_ = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', simple = K.texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (K.quoi === 'KEY') dessin(E, 'coquillages', DESSIN_X, DESSIN_Y, { reseaux: RESEAUX, choisi: S.wifi.choisi, rejoint: -1, cherche: false, eteint: false, t: secondes(S.horloge) }, neufs);
    else if (K.quoi === 'SEARCH') dessin(E, 'ciel', DESSIN_X, DESSIN_Y, { v: [0, 3, 0, 0], nom: K.texte.toUpperCase() || 'SEARCH', piste: PISTES[t], sons: [10, 10, 10, 10, 10, 10, 10, 10, 10], t: 0.3 }, { dossier: 'dessins-ds', cachette: 1 });
    else dessin(E, 'plume', DESSIN_X, DESSIN_Y, { v: [borne(simple.length, 1, 12), Math.max(0, SIGNES_.indexOf((simple.at(-1) ?? ' ').toUpperCase())), der.toLowerCase() === der ? 1 : 0, K.scene ? 1 : page === 2 ? 3 : 0], nom: simple.slice(0, 12), t: secondes(S.joue ? S.t : 1) }, { dossier: 'dessins-ds', cachette: elle });
  }
  else if (live) {
    const Sc = M.scenes[S.scene], N = M.scenes.length, attend = S.attente >= 0, fait = S.joue ? ((S.t - (S.debut ?? 0)) / 16) % Sc.mesures : 0;
    // Tenir : le ruban, et ce qu'on y tient. Ailleurs : la grande roue, une cabine par scène, sa jante pour le cycle.
    if (page === 2 && S.table > 0) dessin(E, 'kaleidoscope', DESSIN_X, DESSIN_Y, { v: [2, Math.round(S.table * 100), 0, 0], actif: 1, piste: PISTES[0], ...quand }, { dossier: 'dessins-ds' });
    else if (page === 2) dessin(E, 'tenus', DESSIN_X, DESSIN_Y, { v: [S.xy[0] || S.xy[1] ? 100 : 0, S.tenus.BREAK ? 100 : 0, S.tenus.ROLL ? 100 : 0, S.tenus.ECHO ? 100 : 0], xy: S.xy, ...quand }, neufs);
    else dessin(E, 'roue', DESSIN_X, DESSIN_Y, { v: [attend ? S.attente : (S.scene + 1) % N, M.quand, Sc.mesures, -50], noms: M.scenes.map((s) => s.nom), joue: S.scene, fait, attend, t: tq }, { dossier: 'dessins-ds', cachette: elle });
    const suivant = M.accords[(ac.rang + 1) % M.accords.length], x = G_HAUT + nombre(E, G_HAUT, BANDE_Y + 1, nomAccord(M.accords[ac.rang]), { r: 2, n: BLANC }) + 9;
    trait(E, [[x, BANDE_Y + 10], [x + 10, BANDE_Y + 10]], MOT); trait(E, [[x + 6, BANDE_Y + 6], [x + 10, BANDE_Y + 10], [x + 6, BANDE_Y + 14]], MOT);
    nombre(E, x + 19, BANDE_Y + 1, nomAccord(suivant), { r: 2, n: MOT }); lib(E, D_HAUT, BANDE_Y + 7, `IN ${S.joue ? ac.reste : M.accords[ac.rang].temps} BEATS`, { n: FAIBLE, a: 'd' });
  } else if (page === 0 || page === 1) {
    const ici = page === 1 && !S.joue ? S.accord : ac.rang, A0 = M.accords[ici], total = M.accords.reduce((s, a) => s + a.temps, 0) * 4;
    /** La piste entière : l'escargot. Sa coquille est la longueur du motif. */
    const escargot = (P, pas) => dessin(E, 'escargot', DESSIN_X, DESSIN_Y, { v: [P.longueur, 3, M.swing, P.octave ?? 0], actif: { 'piste.longueur': 0, 'batterie.longueur': 0, 'piste.octave': 3 }[S.croix] ?? -1, notes: Object.entries(pas).map(([p, h]) => ({ p: +p, l: h.l ?? 1, f: (h.v ?? 100) / 127 })), ...(S.joue ? { t: secondes(S.t % P.longueur) } : {}) }, { cachette: elle });
    if (page === 1) {
      const a = rang(S, 'accord.');
      if (S.tonalite) dessin(E, 'annonce-carillon', DESSIN_X, DESSIN_Y, { ton: NOTES[M.tonique], gamme: 'MAJOR' });
      else if (rang(S, 'degre.') >= 0) {
        // ensuite, souvent : le poteau indicateur
        const A1 = M.accords[S.accord], deg = DEGRES.findIndex(([, demi]) => (M.tonique + demi) % 12 === A1.fond), suites = (deg >= 0 ? ENSUITE[deg] : [0, 3, 4]).map((k) => accordDuDegre(DEGRES[k], M)), apres = M.accords[(S.accord + 1) % M.accords.length];
        dessin(E, 'poteau', DESSIN_X, DESSIN_Y, { accord: nomAccord(A1), degre: deg >= 0 ? DEGRES[deg][0] : '', suites, vient: suites.findIndex(([n]) => n.replace(/m$|DIM$/, '') === NOTES[apres.fond]), ...quand }, neufs);
      }
      // l'accord : la flûte de Pan. Ses coups sont ceux de la piste des accords.
      else dessin(E, 'flute', DESSIN_X, DESSIN_Y, { v: [ici + 1, A0.fond, A0.type, A0.renv], actif: a >= 0 && a < 3 ? a + 1 : -1, suite: M.accords.map((q) => [q.fond, q.type, q.renv]), coups: Object.entries(M.pistes[0].pas).filter(([p]) => p < 16).map(([p, q]) => [+p, q.v / 127]), t: tq });
    } else if (t === 4) {
      const B = M.batterie, q = B.futs[S.fut].pas[S.vue * 16 + S.pas];
      if (S.croix === 'batterie.longueur') escargot(B, B.futs[0].pas);
      else dessin(E, 'vague', DESSIN_X, DESSIN_Y, { v: [S.pas + 1, S.fut, q?.v ?? 100, q?.f ?? 1], actif: { 'pas.vel': 2, 'pas.frappes': 3 }[S.croix] ?? -1, motif: B.futs.map((f) => Array.from({ length: 16 }, (_, j) => { const h = f.pas[S.vue * 16 + j]; return h ? String(Math.max(1, Math.round((h.v / 127) * 9))) : '.'; }).join('')), rolls: Object.fromEntries(B.futs.flatMap((f, k) => Array.from({ length: 16 }, (_, j) => [`${k}-${j}`, f.pas[S.vue * 16 + j]?.f ?? 1]).filter(([, n]) => n > 1))), mesure: [S.vue, Math.ceil(B.longueur / 16)], noms: B.futs.map((f) => f.nom), t: S.joue ? tq : 0 }, { dossier: 'dessins-ds', mots: { 2: 'VEL' } });
    } else if (S.segment === 1 && !(t === 2 && !['piste.longueur', 'piste.octave'].includes(S.croix))) escargot(M.pistes[t], M.pistes[t].pas);
    else if (t === 0) {
      // la piste des accords : un rang de tulipes, une par coup
      const P = M.pistes[0], base = S.vue * 16, q = P.pas[base + S.pas];
      dessin(E, 'tulipes', DESSIN_X, DESSIN_Y, { v: [S.pas + 1, q?.v ?? 100, q?.l ?? 1, q?.c ?? 100], actif: { 'pas.note': 0, 'pas.vel': 1, 'pas.duree': 2, 'pas.chance': 3 }[S.croix] ?? -1, coups: Object.entries(P.pas).filter(([p]) => p >= base && p < base + 16).map(([p, h]) => ({ p: p - base, f: h.v / 127, l: h.l, c: h.c })), accord: '', mesure: S.vue + 1, mesures: Math.ceil(P.longueur / 16), t: secondes(S.joue ? S.t % P.longueur : -1) }, neufs);
    } else if (t === 2) {
      // l'arpège : la grenouille saute de nénuphar en nénuphar
      const P = M.pistes[2]; dessin(E, 'grenouille', DESSIN_X, DESSIN_Y, { v: [P.sens, P.etendue, 3, 0], actif: { 'piste.sens': 0, 'piste.etendue': 1 }[S.croix] ?? -1, tenues: notesAccord(A0, 66), ...quand }, { mots: { 3: 'HUMAN' } });
    } else {
      // la basse, la mélodie : des oiseaux sur les fils. Un fil est une note de la gamme.
      const P = M.pistes[t], fond = (pas) => { const a = M.accords[accordAu(M, pas).rang]; return 36 + a.fond; }, notes = [];
      for (let j = 0; j < 16; j++) { const q = P.pas[S.vue * 16 + j]; if (q) notes.push({ p: j, n: q.n ?? fond(S.vue * 16 + j) + (q.choix === '3RD' ? (M.accords[accordAu(M, S.vue * 16 + j).rang].type === 4 ? 3 : 4) : 0), l: q.l, f: q.v / 127 }); }
      const r = notes.findIndex((q) => q.p === S.pas), q = notes[r];
      dessin(E, 'oiseaux', DESSIN_X, DESSIN_Y, { v: [S.pas + 1, q?.n ?? (notes[0]?.n ?? 60), q?.l ?? 1, Math.round((q?.f ?? 0.79) * 127)], actif: { 'pas.note': 1, 'pas.duree': 2, 'pas.vel': 3 }[S.croix] ?? -1, notes, rang: r, mesure: S.vue + 1, mesures: Math.ceil(P.longueur / 16), gamme: GAMME_MAJEURE.map((d) => (M.tonique + d) % 12), t: S.joue ? secondes(S.t % P.longueur) : 0 }, { cachette: !S.joue && notes.length < 6 ? 1 : 0 });
    }
    accordsEnBande(E, M, ici, S.joue ? (S.t % total) / total : -1);
  } else if (page === 2) {
    if (t === 4) {
      // un fût : la goutte et sa couronne
      const F = M.batterie.futs[S.fut]; if (F.sample) { const R = [F.reglages[4], F.reglages[5], F.reglages[3]]; dessin(E, 'ciseaux', DESSIN_X, DESSIN_Y, { v: [0, 100, 0, 85], forme: F.sample.forme, noms: ['VOLUME', 'ECHO', 'CHOKE', 'SAMPLE'], dits: [...R.map(dire), 'KICK'], actif: { 'fut.4': 0, 'fut.5': 1, 'fut.3': 2 }[S.croix] ?? -1, ...quand }, { dossier: 'dessins-ds' }); } else dessin(E, 'goutte', DESSIN_X, DESSIN_Y, { v: [Math.round((F.reglages[0].v - 50) / 2), F.reglages[2].v, Math.min(100, Math.round(F.reglages[1].v / 8)), Math.round((F.reglages[4].v / 127) * 100)], actif: { 'fut.0': 0, 'fut.2': 1, 'fut.1': 2, 'fut.4': 3 }[S.croix] ?? -1, fut: S.fut, ...quand }, { mots: { 2: 'DECAY', 3: 'LEVEL' } });
      lib(E, G_HAUT, BANDE_Y + 9, 'DRUMS', { n: BLANC, teinte: COUL[4] }); lib(E, D_HAUT, BANDE_Y + 9, `${F.sample ? F.sample.nom : F.modeles[F.modele]} · MIDI ${nomDeNote(36 + S.fut * 2)}`, { n: FAIBLE, a: 'd' });
    } else if (S.liste) {
      // la vue des sons : la carte du ciel. Une famille est une constellation, un son une étoile ; celui qu'on écoute brille.
      const laCarte = S.pageSons === NB_PAGES_SONS - 1;
      if (laCarte && S.carte !== 'pleine') { dessin(E, 'cactus', DESSIN_X, DESSIN_Y, { mots: S.carte === 'absente' ? ['NO CARD', 'PUT IT BACK'] : ['NO SOUND', 'MAKE ONE IN THE LAB'], ...(S.joue ? { t: tq } : {}) }, { dossier: 'dessins-ds' }); sonEnBande(E, t, '', resumeDuSon(M.pistes[t].son)); pied(E, { voix, message: S.message }); return; }
      const i = S.tenu >= 0 ? S.tenu : S.pageSons * 8, fam = [0, 1, 2, 3][Math.min(3, Math.floor(i / 8))] ?? 0;
      dessin(E, 'ciel', DESSIN_X, DESSIN_Y, { v: [fam, i % 10, 0, 0], nom: S.panneau ? S.panneau.nom : S.tenu >= 0 ? (laCarte ? CARTE[S.tenu % 8][0] : nomDuSon(S.tenu)) : M.pistes[t].son.nom, famille: laCarte ? 'CARD' : undefined, piste: PISTES[t], sons: [10, 10, 10, 10, 10, 10, 10, 10, 10], t: 0.3 }, { dossier: 'dessins-ds', cachette: 1 });
      const lui = laCarte && (S.panneau ? CARTE.find((q) => q[0] === S.panneau.nom) : CARTE[S.tenu % 8]); sonEnBande(E, t, '', lui ? (lui[1] ? `SAMPLE${lui[2] ? ` · ${lui[2]}` : ''}` : 'SETTINGS ONLY') : resumeDuSon(M.pistes[t].son));
    } else {
      const s = M.pistes[t].son, p = s.p, g = S.groupe, k = S.sous[g] ?? 0, C = g < 5 ? casesDuSon(s, g, k) : [], i = C.findIndex((c) => `son.${c.cle}` === S.croix), cle = C[i]?.cle, bas = i >= 4; let resume = resumeDuSon(s);
      const R = C.slice(bas ? 4 : 0, bas ? 8 : 4), rangee = { noms: R.map((c) => c.nom), dits: R.map((c) => dire(c.r)) }, dit = i < 0 ? undefined : dire(C[i].r), a = i < 0 ? -1 : i % 4;
      const pose = (nom, e, o = { dossier: 'dessins-ds' }) => dessin(E, nom, DESSIN_X, DESSIN_Y, { ...e, ...quand }, o);
      /** Les deux oscillateurs : la balance. Sous elle, la rangée du panneau où est la croix. */
      const balance = () => pose('balance', { v: [p.osc1.v, p.osc2.v, p.semi.v, p.detune.v], mix: (p.mix.v / 127) * 100, large: (p.largeur.v / 127) * 100, actif: a, ...(bas || g === 4 ? rangee : {}) }, neufs);
      const spirale = (actif) => pose('spirographe', { v: [p.osc1.v, p.unisson.v, p.ecart.v, p.sub.v], actif }, { mots: { 2: 'SPREAD' } });
      if (g === 0 && s.sample?.absent) dessin(E, 'annonce-loupe', DESSIN_X, DESSIN_Y, { nom: s.sample.nom });
      else if (g === 0 && s.sample && cle !== 'glisse' && cle !== 'jeu') { pose('ciseaux', { v: [s.sample.boucle ? s.sample.debut : 0, 100, 0, 85], forme: s.sample.forme, actif: a, ...rangee }); resume = `${s.sample.zones} ZONE${s.sample.zones > 1 ? 'S' : ''} · 654 KB`; }
      else if (g === 0 && (cle === 'glisse' || cle === 'jeu')) pose('patineur', { v: [p.jeu.v, p.glisse.v * 12, 100, 0], dit: dire(p.glisse), actif: cle === 'jeu' ? 0 : 1 }, { dossier: 'dessins-ds', mots: { 2: '', 3: '' } });
      else if (g === 0) balance();
      else if (g === 1 || cle === 'bruitEnv') { pose('iris', { v: [p.coupure.v, Math.round(p.reso.v / 1.27), Math.round(p.satur.v / 1.27), Math.round(p.bruit.v / 1.27)], actif: { coupure: 0, reso: 1, satur: 2, bruit: 3, bruitEnv: 3 }[cle] ?? -1, dits: [p.coupure, p.reso, p.satur, p.bruit].map(dire), nom: '', piste: '' }); if (g === 1) resume = `${dire(p.type)} · ENV ${dire(p.envFiltre)} · KEY ${dire(p.suivi)}`; }
      else if (g === 2) {
        // les trois enveloppes : celle qu'on règle devant ; les autres, si le son s'en sert, derrière en pointillé
        const env = (e) => { const q = 'afh'[e]; return { v: [p[`${q}a`].v, p[`${q}d`].v, Math.round((p[`${q}s`].v / 127) * 100), p[`${q}r`].v], forme: [p[`${q}t`].v, p[`${q}c`].v / 64] }; }, derriere = [0, 1, 2].filter((e) => e !== k && sousPageSert(s, 2, e));
        pose('montagnes', { ...env(k), autres: derriere.map(env), actif: a, tout: bas, ...rangee }); resume = `${nomSousPage(s, 2, k)}${derriere.length ? ` · ${derriere.map((e) => nomSousPage(s, 2, e)).join(' + ')} BEHIND` : ''}`;
      } else if (g === 3) {
        // un LFO : le bateau. Il vise plusieurs choses ; on dit celle où est la croix, sinon la plus forte
        const onde = (n) => { const l = `l${n + 1}`, sync = p[`${l}tempo`].v; return [[1, 2, 4, 5, 0, 3, 7, 8][p[`${l}forme`].v], sync ? [0, 1, 2, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7, 8][sync] : enNotes(p[`${l}vitesse`].v / 10, M.tempo), Math.min(100, Math.round(Math.max(...['hauteur', 'filtre', 'volume', 'timbre'].map((q) => p[l + q].v))))]; };
        const l = `l${k + 1}`, cibles = C.slice(4), fort = cibles.reduce((m, c) => (c.r.v > m.r.v ? c : m), cibles[0]), vise = bas ? C[i] : fort, W = onde(k), sync = p[`${l}tempo`].v;
        pose('bateau', { v: [W[0], W[1], vise.r.v, 0], actif: bas ? 2 : { 0: 0, 1: 1, 2: 1 }[i] ?? -1, lfo: k + 1, vers: vise.r.v || bas ? vise.nom : 'NOTHING', dits: [dire(p[`${l}forme`]), sync ? TEMPOS[sync] : `${dire(p[`${l}vitesse`])} HZ`], ...(sousPageSert(s, 3, 1 - k) ? { autre: onde(1 - k) } : {}) });
        resume = `STARTS ${p[`${l}depart`].v === 0 ? 'FREE' : p[`${l}depart`].v === 1 ? 'ON NOTE' : 'WITH A FADE'}${sousPageSert(s, 3, 1 - k) ? ` · LFO ${2 - k} BEHIND` : ''}`;
      } else if (g === 4 && k === 0) {
        if (cle === 'lofi') pose('colline', { v: [p.lofi.v ? Math.round(8 - (p.lofi.v / 127) * 7) : 16, p.lofi.v ? Math.round(24000 / (1 + p.lofi.v / 14)) : 48000, 0, 100], dose: p.lofi.v, actif: 0 });
        else if (cle === 'saturSorte') pose('ampoule', { v: [[1, 3, 0][p.saturSorte.v], (p.satur.v / 127) * 24, 0, 80], dit: dire(p.saturSorte), dose: p.satur.v, actif: 0 });
        else if (cle === 'sub' || cle === 'subSorte') spirale(3);
        else balance();
      } else if (g === 4) {
        if (['stereo', 'volume', 'pan', 'echo'].includes(cle)) pose('phare', { v: [p.pan.v * 2, Math.round((p.stereo.v / 127) * 200), Math.round(p.echo.v / 1.27), Math.round(p.volume.v / 1.27)], actif: { pan: 0, stereo: 1, echo: 2, volume: 3 }[cle], dit, piste: PISTES[t] }, { dossier: 'dessins-ds', mots: { 1: 'STEREO', 3: 'VOLUME' } });
        else spirale({ unisson: 1, ecart: 2, derive: 2 }[cle] ?? -1);
      }
      else dessin(E, 'joue-piano', DESSIN_X, DESSIN_Y, { piste: PISTES[t], son: s.nom, notes: S.touche ? [{ p: 0, n: S.touche, l: 16, f: 0.9 }] : notesAccord(M.accords[ac.rang], 66).slice(0, 2).map((n) => ({ p: 0, n, l: 1, f: 0.4 })), t: S.touche ? 0.05 : secondes(9) });
      sonEnBande(E, t, g === 5 ? '' : s.nom, resume);
    }
  } else {
    const G = reglagesDe(M), s = S.section, i = rang(S, 'lecture.'), L = G.lecture;
    if (s === 0 && (i === 2 || i === 3)) dessin(E, 'coucou', DESSIN_X, DESSIN_Y, { v: [L[2].v, L[3].v, 0, L[3].v], actif: i - 2, recue: false, ...quand });
    else if (s === 0 && i >= 4 && i <= 7) dessin(E, 'ricochets', DESSIN_X, DESSIN_Y, { v: [Math.round((L[4].v * 15000) / M.tempo), L[5].v, 0, L[6].v], mot: dire(L[4]), actif: { 4: 0, 5: 1, 6: 3 }[i] ?? -1, ...quand }, { dossier: 'dessins-ds', mots: { 1: 'RETURN', 2: '', 3: 'LEVEL' } });
    else if (s === 0 && i === 8) dessin(E, 'annonce-casque', DESSIN_X, DESSIN_Y, { nom: dire(L[8]), piste: 'PHONES' });
    else if (s === 0 && i >= 9) dessin(E, 'pieuvre-noeud', DESSIN_X, DESSIN_Y, { charge: 62 });
    else if (s === 0) dessin(E, 'metronome', DESSIN_X, DESSIN_Y, { v: [M.tempo, M.swing, M.tonique, 0], actif: i >= 0 && i < 2 ? i : -1, ...quand });
    else if (s === 1) dessin(E, 'vue-chef', DESSIN_X, DESSIN_Y, { nb: 5, jouent: [0, 1, 2, 3, 4].map((k) => (coupee(S, k) ? 0 : 1)), energie: 0.2, ...quand });
    // les réseaux : des coquillages ; la session du Mac : le téléphone à ficelle
    else if (s === 2 && S.reseaux) dessin(E, 'coquillages', DESSIN_X, DESSIN_Y, { reseaux: S.wifi.allume ? RESEAUX : [], choisi: S.wifi.cherche > 0 ? -1 : S.wifi.choisi, rejoint: S.wifi.cherche > 0 ? -1 : S.wifi.rejoint, cherche: S.wifi.cherche > 0, eteint: !S.wifi.allume, t: secondes(S.horloge) }, { dossier: 'dessins-neufs', cachette: S.wifi.cherche > 0 ? 0 : 1 });
    else if (s === 2) dessin(E, 'ficelle', DESSIN_X, DESSIN_Y, { lien: S.session ? 2 : S.wifi.rejoint >= 0 && !(S.wifi.cherche > 0) ? 1 : 0, ...(S.session ? { t: secondes(S.horloge) } : {}) });
    else if (s === 3 && S.envoi > 0) dessin(E, 'bouteille', DESSIN_X, DESSIN_Y, { film: 0, fait: S.envoi, nom: M.nom, ...quand });
    else if (s === 3) { const L = S.morceaux.length ? S.morceaux : [{ nom: M.nom, tempo: M.tempo, ton: `${NOTES[M.tonique]} MAJ`, minutes: 2 }]; dessin(E, 'disques', DESSIN_X, DESSIN_Y, { v: [borne(S.morceau, 0, L.length - 1), 0, 0, 0], morceaux: L, ouvert: M.nom }, { dossier: 'dessins-ds' }); }
    // l'accent : des crayons de couleur ; le groupe : la cane et ses canetons
    else if (s === 4) dessin(E, 'crayons', DESSIN_X, DESSIN_Y, { v: [G.accent, 0, 0, 0], teintes: [ROSE, LILAS, MENTHE, AMBRE], ...quand }, neufs);
    else dessin(E, 'canetons', DESSIN_X, DESSIN_Y, { role: S.ensemble.role, nb: S.ensemble.nb, cherche: S.ensemble.cherche > 0 || S.ensemble.trouves.length > 0, box: G.box, t: secondes(S.joue ? S.t : S.horloge) }, neufs);
    mot(E, G_HAUT, BANDE_Y + 8, M.nom, { n: BLANC }); lib(E, D_HAUT, BANDE_Y + 9, `${NOTES[M.tonique]} MAJOR · ${G.lecture[10].v ? 12 : 8} VOICES`, { n: FAIBLE, a: 'd' });
  }
  pied(E, { voix, niveau: S.joue ? 0.55 + 0.25 * Math.abs(Math.sin(S.t * 0.8)) : voix.length ? 0.5 : 0, live, message: S.message });
}

// --- Tout ------------------------------------------------------------------------------------------------------------

/** Les deux écrans d'un état, et ce qui se touche en bas. */
export function rendre(S) {
  const X = { S, M: S.M, haut: new Ecran(), bas: new Ecran(), C: [] };
  X.cible = (x, y, l, h, faire, o = {}) => X.C.push({ x, y, l, h, faire, ...o });
  haut(X);
  if (S.clavier) basClavier(X); else (S.mode === 'live' ? [basJouer, basScenes, basGestes, basMixage] : [basPas, basAccords, basSon, basReglages])[S.page[S.mode]](X);
  onglets(X);
  return { haut: X.haut, bas: X.bas, cibles: X.C };
}
/** L'accueil : elle, et le nom, une seconde et demie ; l'écran du bas est déjà là. */
export function accueil(S) {
  const R = rendre(S), E = new Ecran();
  dessin(E, 'pieuvre', DESSIN_X, 27, {}, {}); lib(E, 128, 152, 'SYNTH · CHORDS · SEQUENCER', { n: FAIBLE, a: 'c' });
  return { ...R, haut: E };
}
/** La cible sous le stylet : la dernière posée l'emporte. */
export const sous = (cibles, x, y) => cibles.findLast((c) => x >= c.x && x < c.x + c.l && y >= c.y && y < c.y + c.h);
