// Les images à montrer : chaque page du jeu d'aujourd'hui (une capture de l'essai d'interface) à côté de la même page
// au trait des dessins, aux vrais pixels de la DS, agrandis deux fois sans lissage.
//   node planche.mjs [page…]      → images/<page>.png
//   node planche.mjs --toutes     → en plus, images/_toutes.png : toutes les pages de la maquette sur une planche
import { existsSync, mkdirSync } from 'node:fs';
import { Ecran } from './ecran.js';
import { Image, imageDe, lirePNG } from './png.mjs';
import { mot } from './outils.js';
import { KICK, MORCEAUX, SAMPLE, neuf } from './morceau.js';
import { accueil, preparer, rendre } from './pages.js';

const ICI = new URL('.', import.meta.url).pathname, CAPTURES = `${ICI}../../essais/captures/`;
const compo = (page, f = () => {}) => (S) => { S.page.compo = page; f(S); };
const live = (page, f = () => {}) => (S) => { S.mode = 'live'; S.page.live = page; S.scene = 2; f(S); };
/** Des accords pour chaque scène (M.suites) : VERSE a les siens, les deux CHORUS partagent les leurs, le reste joue ceux du morceau. */
const SUITES = [[[11, 3, 8], [11, 4, 4], [2, 0, 4]], [[8, 4, 4], [4, 3, 4], [11, 0, 4], [6, 0, 4]], [[4, 3, 8], [6, 0, 8]]], DE = [0, 1, 2, 0, 2, 0];
const suites = (S, scene) => { S.M.suites = true; S.scene = scene; S.M.scenes.forEach((q, i) => { q.suite = DE[i]; }); S.M.accords = SUITES[DE[scene]].map(([fond, type, temps]) => ({ fond, type, renv: 0, temps })); };
const joue = (S, t, debut = 64) => { S.joue = true; S.t = t; S.debut = debut; };
/** Écrire : ce qu'on nomme, ce qui est déjà écrit. */
const ecrit = (S, quoi, texte, o = {}) => { S.clavier = { quoi, texte, max: 23, maj: false, signes: false, croix: [0, 5], ...o }; };
const groupe = (S, o) => { S.section = 5; Object.assign(S.ensemble, o); };
const dits = (S, texte, attend = false) => { S.message = { texte, attend }; };
/** Un son du Lab sur la piste choisie. */
const sample = (S, o = {}) => { S.groupe = 0; const P = S.M.pistes[S.piste]; P.son.sample = { ...SAMPLE, ...o }; P.son.nom = P.son.sample.nom; P.son.p.semi.v = 0; };
/** Des réglages du son de la piste choisie. */
const regle = (S, o) => { for (const [c, v] of Object.entries(o)) S.M.pistes[S.piste].son.p[c].v = v; };
/** Un dessin qui passe, arrêté à son image de repos. */
const passe = (S, nom, etat) => { S.moment = { nom, etat, de: 0, dure: 8, fige: true }; };
/** Chaque page : la capture du jeu qui lui correspond, et l'état de la maquette qui la refait. */
export const PAGES = {
  accueil: { capture: 'accueil', titre: 'START', accueil: true, etat: () => {} },
  'pas-accords': { capture: 'pas', titre: 'COMPO · STEPS · CHORDS', etat: compo(0) },
  'pas-basse': { titre: 'COMPO · STEPS · BASS', etat: compo(0, (S) => { S.piste = 1; S.pas = 2; }) },
  'pas-arpege': { capture: 'pas-piste', titre: 'COMPO · STEPS · ARP · TRACK', etat: compo(0, (S) => { S.piste = 2; S.pas = 4; S.segment = 1; S.croix = 'piste'; }) },
  'pas-melodie': { capture: 'pas-melodie', titre: 'COMPO · STEPS · MELODY', etat: compo(0, (S) => { S.piste = 3; S.pas = 3; S.croix = 'pas.note'; joue(S, 19, 0); }) },
  'pas-batterie': { capture: 'batterie-pas', titre: 'COMPO · STEPS · DRUMS', etat: compo(0, (S) => { S.piste = 4; S.pas = 4; S.fut = 1; }) },
  accords: { capture: 'accords', titre: 'COMPO · CHORDS', etat: compo(1) },
  'son-osc': { capture: 'son', titre: 'COMPO · SOUND · OSC', etat: compo(2, (S) => { S.groupe = 0; S.croix = 'son.osc1'; }) },
  'son-filtre': { capture: 'avant/captures/son-filtre', titre: 'COMPO · SOUND · FILTER', etat: compo(2, (S) => { S.groupe = 1; S.croix = 'son.coupure'; }) },
  'son-piano': { capture: 'son-piano', titre: 'COMPO · SOUND · KEYS', etat: compo(2, (S) => { S.groupe = 5; S.touche = 50; }) },
  'son-liste': { capture: 'son-vue-sons-tenu', titre: 'COMPO · SOUND · THE SOUND LIST', etat: compo(2, (S) => { S.liste = true; S.tenu = 5; }) },
  'son-batterie': { capture: 'batterie-son', titre: 'COMPO · SOUND · DRUMS', etat: compo(2, (S) => { S.piste = 4; S.fut = 2; S.croix = 'fut.5'; }) },
  'reglages-lecture': { capture: 'reglages', titre: 'COMPO · SETUP · PLAY', etat: compo(3, (S) => { S.croix = 'lecture.0'; }) },
  'reglages-pistes': { capture: 'reglages-pistes', titre: 'COMPO · SETUP · TRACKS', etat: compo(3, (S) => { S.section = 1; }) },
  'reglages-midi': { capture: 'reglages-midi', titre: 'COMPO · SETUP · MIDI', etat: compo(3, (S) => { S.section = 2; }) },
  'reglages-projet': { capture: 'reglages-projet', titre: 'COMPO · SETUP · SONG', etat: compo(3, (S) => { S.section = 3; }) },
  'reglages-ecran': { capture: 'reglages-ecran', titre: 'COMPO · SETUP · SCREEN', etat: compo(3, (S) => { S.section = 4; }) },
  'reglages-ensemble': { capture: 'reglages-ensemble', titre: 'COMPO · SETUP · GROUP', etat: compo(3, (S) => { S.section = 5; }) },
  'live-jouer': { capture: 'live-4-varier', titre: 'LIVE · PLAY', etat: live(0, (S) => { joue(S, 65); S.M.pistes[1].coupe = true; S.attentes[7] = 1; S.ecarts = 1; }) },
  'live-scenes': { capture: 'live-1-preparer', titre: 'LIVE · SCENES', etat: live(1, (S) => { S.scene = 0; }) },
  'live-gestes': { capture: 'live-5-lacher', titre: 'LIVE · HOLD', etat: live(2, (S) => { joue(S, 87); S.xy = [0.66, 0.62]; S.tenus = { BREAK: true, ROLL: true }; }) },
  'live-mixage': { capture: 'live-mixage', titre: 'LIVE · MIX', etat: live(3, (S) => { joue(S, 100); S.attentes[0] = 1; }) },
  // --- les situations qui ont maintenant leur dessin -------------------------------------------------------------------
  'pas-longueur': { titre: 'COMPO · STEPS · BASS · TRACK', etat: compo(0, (S) => { S.piste = 1; S.segment = 1; S.croix = 'piste.longueur'; }) },
  'accords-ton': { titre: 'COMPO · CHORDS · KEY', etat: compo(1, (S) => { S.tonalite = true; }) },
  'accords-ensuite': { titre: 'COMPO · CHORDS · WHAT COMES NEXT', etat: compo(1, (S) => { S.croix = 'degre.0'; }) },
  'accords-scene': { titre: 'COMPO · CHORDS · INTRO PLAYS THE SONG\'S CHORDS', etat: compo(1, (S) => { suites(S, 0); }) },
  'accords-siens': { titre: 'COMPO · CHORDS · VERSE HAS ITS OWN', etat: compo(1, (S) => { suites(S, 1); }) },
  'accords-scenes': { titre: 'COMPO · CHORDS · THE SCENE TOUCHED', etat: compo(1, (S) => { suites(S, 2); S.scenes = true; }) },
  'live-scenes-accords': { titre: 'LIVE · SCENES · THEIR CHORDS', etat: live(1, (S) => { suites(S, 1); }) },
  'son-osc-2': { titre: 'COMPO · SOUND · OSC · ROW 2', etat: compo(2, (S) => { S.groupe = 0; S.croix = 'son.mix'; }) },
  'son-osc-jeu': { titre: 'COMPO · SOUND · OSC · GLIDE', etat: compo(2, (S) => { S.piste = 3; S.groupe = 0; S.croix = 'son.glisse'; regle(S, { glisse: 40, jeu: 2 }); }) },
  'son-osc-fm': { titre: 'COMPO · SOUND · OSC, IN FM', etat: compo(2, (S) => { S.piste = 1; S.groupe = 0; S.croix = 'son.fm'; regle(S, { mode: 2, fm: 62 }); }) },
  'son-env': { titre: 'COMPO · SOUND · ENV · AMP', etat: compo(2, (S) => { S.groupe = 2; S.croix = 'son.ad'; }) },
  'son-env-tenue': { titre: 'COMPO · SOUND · ENV · AMP, HOLD', etat: compo(2, (S) => { S.groupe = 2; S.croix = 'son.at'; regle(S, { at: 140, ac: 30 }); }) },
  'son-env-filtre': { titre: 'COMPO · SOUND · ENV · FILTER', etat: compo(2, (S) => { S.groupe = 2; S.sous[2] = 1; S.croix = 'son.fd'; }) },
  'son-env-hauteur': { titre: 'COMPO · SOUND · ENV · PITCH', etat: compo(2, (S) => { S.piste = 3; S.groupe = 2; S.sous[2] = 2; S.croix = 'son.envHauteur'; regle(S, { envHauteur: 24, hs: 0, hc: -40 }); }) },
  'son-lfo': { titre: 'COMPO · SOUND · LFO 1', etat: compo(2, (S) => { S.groupe = 3; }) },
  'son-lfo-2': { titre: 'COMPO · SOUND · LFO 2, IN TIME', etat: compo(2, (S) => { S.piste = 2; S.groupe = 3; S.sous[3] = 1; S.croix = 'son.l2filtre'; regle(S, { l2forme: 7, l2tempo: 9, l2filtre: 70 }); }) },
  'son-plus': { titre: 'COMPO · SOUND · MORE · TONE', etat: compo(2, (S) => { S.piste = 1; S.groupe = 4; S.croix = 'son.mode'; }) },
  'son-plus-lofi': { titre: 'COMPO · SOUND · MORE · LO-FI', etat: compo(2, (S) => { S.piste = 2; S.groupe = 4; S.croix = 'son.lofi'; regle(S, { lofi: 74 }); }) },
  'son-plus-satur': { titre: 'COMPO · SOUND · MORE · DRIVE', etat: compo(2, (S) => { S.piste = 1; S.groupe = 4; S.croix = 'son.saturSorte'; regle(S, { satur: 80, saturSorte: 2 }); }) },
  'son-plus-voix': { titre: 'COMPO · SOUND · MORE · VOICE', etat: compo(2, (S) => { S.piste = 2; S.groupe = 4; S.sous[4] = 1; S.croix = 'son.unisson'; regle(S, { unisson: 3 }); }) },
  'son-plus-pan': { titre: 'COMPO · SOUND · MORE · PAN', etat: compo(2, (S) => { S.piste = 2; S.groupe = 4; S.sous[4] = 1; S.croix = 'son.pan'; regle(S, { pan: -24 }); }) },
  'reglages-horloge': { titre: 'COMPO · SETUP · PLAY · CLOCK', etat: compo(3, (S) => { S.croix = 'lecture.2'; }) },
  'reglages-echo': { titre: 'COMPO · SETUP · PLAY · ECHO', etat: compo(3, (S) => { S.croix = 'lecture.4'; }) },
  'reglages-casque': { titre: 'COMPO · SETUP · PLAY · PHONES', etat: compo(3, (S) => { S.croix = 'lecture.8'; }) },
  'reglages-cpu': { titre: 'COMPO · SETUP · PLAY · CPU', etat: compo(3, (S) => { S.croix = 'lecture.10'; }) },
  'reglages-reseaux': { titre: 'COMPO · SETUP · MIDI · NETWORKS', etat: compo(3, (S) => { S.section = 2; S.reseaux = true; S.wifi = { allume: true, cherche: 0, choisi: 0, rejoint: 0 }; S.croix = 'reseau.0'; }) },
  'reglages-session': { titre: 'COMPO · SETUP · MIDI · SESSION OPEN', etat: compo(3, (S) => { S.section = 2; S.wifi = { allume: true, cherche: 0, choisi: 0, rejoint: 0 }; S.session = true; }) },
  'reglages-ensemble-chef': { titre: 'COMPO · SETUP · GROUP · LEADING', etat: compo(3, (S) => { S.section = 5; groupe(S, { role: 'LEAD', nb: 2 }); }) },
  'moment-efface': { titre: 'A MOMENT · ERASE', etat: compo(0, (S) => { S.piste = 1; S.segment = 1; S.M.pistes[1].pas = {}; passe(S, 'annonce-balai', { quoi: 'BASS' }); }) },
  'moment-page': { titre: 'A MOMENT · A PAGE MORE', etat: compo(0, (S) => { S.piste = 1; passe(S, 'annonce-etire', { mesures: 2, piste: 'BASS' }); }) },
  'moment-coupe': { titre: 'A MOMENT · MUTE', etat: compo(0, (S) => { S.piste = 1; S.M.pistes[1].coupe = true; passe(S, 'pieuvre-chut', { piste: 'BASS' }); }) },
  'moment-apprend': { titre: 'A MOMENT · LEARN THE CHORDS', etat: compo(1, (S) => { passe(S, 'pieuvre-enregistre', { mesures: 4, piste: 0 }); }) },
  'moment-copie': { titre: 'A MOMENT · A CHORD MORE', etat: compo(1, (S) => { passe(S, 'annonce-copie', { quoi: 'BMAJ7' }); }) },
  'moment-ouvre': { titre: 'A MOMENT · OPEN A SONG', etat: compo(3, (S) => { S.section = 3; passe(S, 'pieuvre-attend', { morceau: 'DEMO' }); }) },
  'moment-mac': { titre: 'A MOMENT · SEND TO THE MAC', etat: compo(3, (S) => { S.section = 3; passe(S, 'bouteille', { film: 0, fait: 62, nom: 'DEMO' }); }) },
  'moment-oups': { titre: 'A MOMENT · NO WI-FI', etat: compo(3, (S) => { S.section = 2; passe(S, 'annonce-oups', { quoi: 'NO WI-FI' }); }) },
  'moment-garde': { titre: 'A MOMENT · KEEP IN SCENE', etat: live(0, (S) => { passe(S, 'bocal', { quoi: 'KEPT', nom: 'CHORUS' }); }) },
  'moment-revient': { titre: 'A MOMENT · REVERT SCENE', etat: live(0, (S) => { passe(S, 'yoyo', { sens: -1, quoi: 'SCENE' }); }) },
  'moment-tap': { titre: 'A MOMENT · TAP', etat: live(1, (S) => { passe(S, 'pieuvre-tape', { bpm: 124 }); }) },
  // --- les pages qui n'étaient pas dans la première maquette (P02) -------------------------------------------------------
  'pas-place': { titre: 'COMPO · STEPS · THE PLACE OF A STEP', etat: compo(0, (S) => { S.pas = 4; S.M.pistes[0].table = 1; S.M.pistes[0].pas[4] = { v: 100, l: 1, c: 100, place: 34 }; S.croix = 'pas.place'; }) },
  'clavier-copie': { capture: 'clavier', titre: 'SETUP · SONG · NEW COPY', etat: compo(3, (S) => { S.section = 3; ecrit(S, 'NEW COPY', 'My song', { croix: [0, 5] }); }) },
  'clavier-signes': { capture: 'clavier-chiffres', titre: 'SETUP · SONG · RENAME, SIGNS', etat: compo(3, (S) => { S.section = 3; ecrit(S, 'RENAME', 'Demo 2', { signes: true, croix: [0, 1] }); }) },
  'clavier-scene': { capture: 'clavier-scene', titre: 'LIVE · SCENES · RENAME', etat: live(1, (S) => { ecrit(S, 'RENAME', 'Chorus', { max: 11, supprime: true, scene: true, croix: [1, 0] }); }) },
  'clavier-cle': { titre: 'SETUP · NETWORKS · THE KEY', etat: compo(3, (S) => { S.section = 2; S.reseaux = true; S.wifi = { allume: true, cherche: 0, choisi: 1, rejoint: -1 }; ecrit(S, 'KEY', 'Tako2', { maj: false, croix: [2, 0] }); }) },
  'clavier-cherche': { capture: 'biblio-clavier-chercher', titre: 'SOUND · SEARCH', etat: compo(2, (S) => { S.liste = true; ecrit(S, 'SEARCH', 'BR', { maj: true, croix: [0, 3] }); }) },
  'projet-liste': { capture: 'projets-liste', titre: 'SETUP · SONG · THE CARD', etat: compo(3, (S) => { S.section = 3; S.morceaux = [{ nom: 'DEMO', tempo: 124, ton: 'B MAJ', minutes: 2 }, ...MORCEAUX]; S.morceau = 1; S.croix = 'morceau.1'; }) },
  'projet-suite': { capture: 'projets-suite', titre: 'SETUP · SONG · MORE', etat: compo(3, (S) => { S.section = 3; S.morceaux = [{ nom: 'DEMO', tempo: 124, ton: 'B MAJ', minutes: 2 }, ...MORCEAUX]; S.morceau = 2; S.suite = true; dits(S, 'DEMO SAVED'); }) },
  'projet-cherche-mac': { capture: 'projet-cherche-atelier', titre: 'SETUP · SONG · LOOKING FOR THE MAC', etat: compo(3, (S) => { S.section = 3; S.envoi = 0; }) },
  'projet-vers-mac': { capture: 'projet-vers-atelier', titre: 'SETUP · SONG · TO THE MAC', etat: compo(3, (S) => { S.section = 3; S.envoi = 69; }) },
  'son-carte': { capture: 'biblio-tri-date', titre: 'SOUND · THE CARD', etat: compo(2, (S) => { S.liste = true; S.pageSons = 20; S.tenu = 160; S.favoris = ['AURORA']; }) },
  'son-carte-vide': { capture: 'son-vue-carte-vide', titre: 'SOUND · AN EMPTY CARD', etat: compo(2, (S) => { S.liste = true; S.pageSons = 20; S.carte = 'vide'; }) },
  'son-carte-absente': { capture: 'son-carte-absente', titre: 'SOUND · NO CARD', etat: compo(2, (S) => { S.liste = true; S.pageSons = 20; S.carte = 'absente'; }) },
  'son-range': { capture: 'biblio-panneau', titre: 'SOUND · KEEP IT TIDY', etat: compo(2, (S) => { S.liste = true; S.pageSons = 20; S.panneau = { nom: 'AURORA', tag: 'PAD', favori: true }; S.croix = 'panneau.1'; }) },
  'son-supprime': { capture: 'biblio-supprimer', titre: 'SOUND · DELETE', etat: compo(2, (S) => { S.liste = true; S.pageSons = 20; S.panneau = { nom: 'SOFT GLASS', tag: '', favori: false, sur: true }; S.croix = 'panneau.4'; dits(S, 'DELETE FROM THE CARD ? PRESS AGAIN', true); }) },
  'son-sample': { capture: 'son-sample-0', titre: 'SOUND · A SOUND FROM THE LAB', etat: compo(2, (S) => { sample(S); S.croix = 'son.sDepart'; S.M.pistes[0].son.sample.depart = 1; }) },
  'son-sample-absent': { capture: 'son-sample-absent', titre: 'SOUND · MISSING FROM THE CARD', etat: compo(2, (S) => { sample(S, { absent: true }); }) },
  'son-nuage': { capture: 'grain-ds', titre: 'SOUND · A CLOUD, ON THE DS', etat: compo(2, (S) => { sample(S, { nom: 'DRONE', zones: 1, boucle: '', nuage: true }); dits(S, 'CLOUD PLAYS STRAIGHT HERE', true); }) },
  'son-fut-sample': { capture: 'futs-kick', titre: 'SOUND · DRUMS · A SAMPLE', etat: compo(2, (S) => { S.piste = 4; S.fut = 0; S.M.batterie.futs[0].sample = KICK; S.croix = 'fut.4'; }) },
  'groupe-box': { capture: 'ensemble-box', titre: 'SETUP · GROUP · VIA THE BOX', etat: compo(3, (S) => { groupe(S, {}); rendre(S); S.M.reglages.box = true; }) },
  'groupe-cherche': { capture: 'ensemble-recherche', titre: 'SETUP · GROUP · WHO LEADS', etat: compo(3, (S) => { groupe(S, { role: 'FOLLOW', cherche: 9, trouves: [['LAZ', 0], ['CAMILLE', 1]] }); S.croix = 'chef-trouve.0'; }) },
  'groupe-suit': { capture: 'ensemble-membre', titre: 'SETUP · GROUP · FOLLOWING', etat: compo(3, (S) => { groupe(S, { role: 'FOLLOW', nb: 2, chef: 'LAZ' }); }) },
  'groupe-recu': { capture: 'ensemble-membre-recu', titre: 'SETUP · GROUP · A SONG CAME', etat: compo(3, (S) => { groupe(S, { role: 'FOLLOW', nb: 2, chef: 'LAZ', recu: 'NIGHT BUS' }); dits(S, 'NIGHT BUS FROM LAZ', true); }) },
  'groupe-envoi': { capture: 'ensemble-chef-envoi', titre: 'SETUP · GROUP · SENDING', etat: compo(3, (S) => { groupe(S, { role: 'LEAD', nb: 3, envoi: true }); joue(S, 21, 16); dits(S, 'SENDING DEMO', true); }) },
  'miroir-pas': { capture: 'miroir-pas', titre: 'A MIRROR · STEPS', etat: compo(0, (S) => { S.piste = 1; S.pas = 5; S.ensemble.role = 'MIRROR'; dits(S, 'MIRROR OF TAKO'); }) },
  'miroir-jouer': { capture: 'miroir-jouer', titre: 'A MIRROR · LIVE', etat: live(0, (S) => { joue(S, 72); S.ensemble.role = 'MIRROR'; }) },
  'live-table': { capture: 'nuage-live-ds-tenu', titre: 'LIVE · HOLD, A SOUND WITH A TABLE', etat: live(2, (S) => { joue(S, 87); S.table = 0.78; S.tenus = { FREEZE: true }; }) },
  'moment-scene': { titre: 'LIVE · A SCENE STARTS', etat: live(0, (S) => { joue(S, 66); S.moment = { nom: 'carton-drop', etat: { nom: 'CHORUS' }, de: 0, dure: 16, fige: true }; }) },
  'moment-enregistre': { titre: 'COMPO · SETUP · SONG · SAVED', etat: compo(3, (S) => { S.section = 3; S.M.enregistre = true; S.moment = { nom: 'annonce-coffre', etat: { nom: 'DEMO' }, de: 0, dure: 12, fige: true }; }) },
};
const K = 2, M = 24, ENTRE = 32, TETE = 44, FENTE = 12, L = 256 * K, H = 192 * K, FOND = [27, 27, 29];

function etiquette(I, x, y, s, n = 7) { const E = new Ecran(Math.ceil(s.length * 10 + 8), 10); mot(E, 0, 0, s, { n }); const img = imageDe(E); for (let j = 0; j < img.h; j++) for (let i = 0; i < img.l; i++) { const c = img.lire(i, j); if (c[0] > 8) I.point(x + i, y + j, c.map((v, q) => Math.max(v, FOND[q]))); } }
export function ecransDe(nom) { const P = PAGES[nom], S = neuf(); P.etat(S); return P.accueil ? accueil(S) : rendre(S); }
function feuille(nom) {
  const { capture, titre } = PAGES[nom], { haut, bas } = ecransDe(nom), f = capture && (capture.includes('/') ? `${ICI}${capture}.png` : `${CAPTURES}${capture}.png`), avant = f && existsSync(f) ? lirePNG(f) : null;   // les captures du jeu : « make -C essais interface » les écrit
  const I = new Image(avant ? M + L + ENTRE + L + M : M + L + M, TETE + H + FENTE + H + M, FOND), x = avant ? M + L + ENTRE : M;
  if (avant) { etiquette(I, M, 12, `AUJOURD'HUI`, 7); etiquette(I, M + 130, 12, titre, 5); I.poser(avant.morceau(0, 0, 512, 384).reduite(2), M, TETE, K); I.poser(avant.morceau(0, 396, 512, 384).reduite(2), M, TETE + H + FENTE, K); }
  etiquette(I, x, 12, 'AVEC TES DESSINS', 15); etiquette(I, x + 180, 12, titre, 5);
  I.poser(imageDe(haut), x, TETE, K); I.poser(imageDe(bas), x, TETE + H + FENTE, K);
  return I;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  await preparer(); mkdirSync(`${ICI}images`, { recursive: true });
  const args = process.argv.slice(2), toutes = args.includes('--toutes'), voulues = args.filter((a) => !a.startsWith('--')), noms = voulues.length ? voulues : Object.keys(PAGES);
  for (const nom of noms) { const t0 = performance.now(); feuille(nom).ecrire(`${ICI}images/${nom}.png`); console.log(nom.padEnd(20), `${Math.round(performance.now() - t0)} ms`); }
  if (toutes) {
    // toutes les pages de la maquette, aux vrais pixels : six par rangée
    const N = Object.keys(PAGES), col = 6, m = 16, lh = 192 * 2 + 6 + 22, I = new Image(m + col * (256 + m), m + Math.ceil(N.length / col) * (lh + m), FOND);
    N.forEach((nom, i) => { const { haut, bas } = ecransDe(nom), x = m + (i % col) * (256 + m), y = m + Math.floor(i / col) * (lh + m); etiquette(I, x, y, PAGES[nom].titre, 7); I.poser(imageDe(haut), x, y + 16); I.poser(imageDe(bas), x, y + 16 + 192 + 6); });
    I.ecrire(`${ICI}images/_toutes.png`); console.log('_toutes.png', I.l, '×', I.h);
  }
}
