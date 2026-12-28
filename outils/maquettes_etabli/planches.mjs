// TakoTakt Atelier, la maquette de l'établi : ses planches, celles que l'interface de `mac/PLAN-IPHONE.md` suit.
//
//   node outils/maquettes_etabli/planches.mjs [dossier] [début de nom]
//       photographie chaque planche dans mac/maquettes/etabli/ (ou dans le dossier donné, pour regarder sans rien changer au dépôt)
//       et écrit donnees.json : le morceau qu'elles montrent, ce que montre chacune, où tombe chaque écran.
//
// Une planche est un état de la page à une taille : rien n'y joue et rien n'y bouge, pour que la même page redonne la même image.
// Une planche retouchée se rephotographie, se regarde, puis se committe.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chrome, servir } from './chrome.mjs';
import { construire, SORTIE } from './construire.mjs';

const RACINE = join(dirname(SORTIE), '..'), [, , vers, debut = ''] = process.argv;
const DOSSIER = vers ? resolve(vers) : join(RACINE, 'mac', 'maquettes', 'etabli');

/** Les tailles, en points ; `finesse` : pixels par point de l'image ; `doigt` : un écran qu'on touche. L'iPhone se tient à l'horizontal, et
 *  seulement ainsi (décision du 28 décembre 2026) : il n'y a pas de planche d'un téléphone debout.
 *  `a_venir` : une taille qui n'aurait pas encore sa mise en page n'a pas de planche (une page qui défile tromperait qui la suivrait). */
const TAILLES = {
  mac: { l: 1440, h: 900, finesse: 1, doigt: false, suffixe: '' },
  iphone: { l: 844, h: 390, finesse: 2, doigt: true, suffixe: 'Iphone' },
  ipad: { l: 1180, h: 820, finesse: 1, doigt: true, suffixe: 'Ipad' },
  debout: { l: 820, h: 1180, finesse: 1, doigt: true, suffixe: 'Debout' },
  grand: { l: 2560, h: 1175, finesse: 1, doigt: false, suffixe: 'Grand' },
};
const TOUTES = Object.keys(TAILLES), prete = (t) => !TAILLES[t].a_venir;

/** Les planches : leur nom (suivi de celui de la taille, sauf pour le Mac), leurs tailles, ce qu'elles montrent, et l'état qui le pose.
 *  `clic` : un écran à toucher en son milieu, après l'état. La page ouvre sur la piste CHORDS, à l'arrêt. */
const PLANCHES = [
  { nom: 'Song', tailles: TOUTES, montre: 'SONG : les morceaux (NEW, EXPORT), le temps (TAP, CLICK), le nom, et l’horloge ou l’écran', etat: "voirPage('SONG')" },
  { nom: 'Compose', tailles: TOUTES, montre: 'COMPOSE : les parties (le gué), les accords et leurs voisins (l’arc), les notes (la grille), ASK TAKO ; sur l’iPhone, la rangée des notes : la grille, les quatre demandes à sa droite', etat: "voirPage('COMPOSE')" },
  { nom: 'ComposeParts', tailles: ['iphone'], montre: 'COMPOSE sur l’iPhone, l’autre rangée : le gué et l’arc ; LOOP, COPY, REMOVE au bout de la ligne des noms', etat: "U.feuille.COMPOSE = 0; voirPage('COMPOSE')" },
  { nom: 'Sound', tailles: TOUTES, montre: 'SOUND, à l’étape TONE : les six onglets dans l’ordre où le son les traverse, deux écrans ; sur l’iPhone, le nom du son, ses onglets et VARY sur une seule ligne', etat: "voirPage('SOUND', 'tone')" },
  { nom: 'Mix', tailles: TOUTES, montre: 'MIX : les pistes, l’espace, toutes les pistes, et le général ou un retour', etat: "voirPage('MIX')" },
  { nom: 'Live', tailles: TOUTES, montre: 'LIVE : les effets, les scènes, ce qu’on tient, la vue ; les huit scènes dans la bande', etat: "voirPage('LIVE')" },
  { nom: 'SoundPick', tailles: ['mac', 'iphone', 'ipad'], montre: 'SOUND, à l’étape PICK : les familles, le ciel des sons, elle à l’instrument', etat: "voirPage('SOUND', 'pick')" },
  { nom: 'SoundNames', tailles: ['mac'], montre: 'PICK, ALL NAMES : tous les sons de la famille, par leur nom', etat: "voirPage('SOUND', 'pick'); ouvrir('sons')" },
  { nom: 'SoundEffects', tailles: ['mac'], montre: 'SOUND, à l’étape EFFECTS : la guirlande des places, et l’effet de la place choisie', etat: "voirPage('SOUND', 'effects')" },
  { nom: 'Kit', tailles: ['mac', 'iphone'], montre: 'SOUND sur la batterie : KIT, HIT, SAMPLE, FEEL, EFFECTS ; les fûts dans la bande', etat: "voirPage('SOUND', 'pick', 4)" },
  { nom: 'KitHit', tailles: ['mac'], montre: 'La batterie, à l’étape HIT : la frappe du fût choisi, et sa queue', etat: "voirPage('SOUND', 'hit', 4)" },
  { nom: 'KitSample', tailles: ['mac'], montre: 'La batterie, à l’étape SAMPLE : LOAD A SAMPLE à la place du micro, et les ciseaux', etat: "voirPage('SOUND', 'sample', 4)" },
  { nom: 'ComposeNote', tailles: ['mac'], montre: 'Une note tenue : elle s’épaissit dans la grille, et THIS NOTE vient à la place des accords', etat: "voirPage('COMPOSE'); choisirNote(Mo.M.pistes[Mo.M.voix].notes[0])" },
  { nom: 'ComposePattern', tailles: ['mac', 'iphone'], montre: 'COMPOSE sur la batterie : PATTERN, une ligne par fût', etat: "voirPage('COMPOSE', undefined, 4)" },
  { nom: 'ComposeIdea', tailles: ['mac'], montre: 'Ce que l’app propose : des notes en pointillé dans la grille, KEEP et BACK', etat: "Math.random = () => 0.42; voirPage('COMPOSE', undefined, 3)", clic: 'annonce-chapeau' },
  { nom: 'SongNew', tailles: ['mac'], montre: 'NEW : les cinq départs d’un morceau', etat: "voirPage('SONG'); ouvrir('departs')" },
  { nom: 'LiveTracks', tailles: ['mac'], montre: 'LIVE, les écrans qui partagent une place : TRACKS, FILL, HOLD 2', etat: "Object.assign(U.volet, { LIVE0: 1, LIVE1: 1, LIVE2: 1 }); voirPage('LIVE')" },
  { nom: 'Tracks', tailles: ['mac', 'iphone'], montre: 'Le « + » : huit instruments à prendre, DUPLICATE et REMOVE pour la piste choisie', etat: "voirPage('COMPOSE'); ouvrir('pistes')" },
  { nom: 'Eight', tailles: ['mac', 'iphone'], montre: 'Huit pistes : la colonne (deux colonnes sur l’iPhone), et MIX sur TRACKS 5-8', etat: "ajouterPiste(5); ajouterPiste(6); ajouterPiste(7); U.moment = null; U.quel.bougies = 1; voirPage('MIX', undefined, 0)" },
  { nom: 'Plan', tailles: ['mac', 'iphone'], montre: 'Le nom du morceau ouvre le plan : toutes les pages, chacune avec son écran en petit', etat: "ouvrir('carte')" },
];

/** Ce que la page dit d'elle-même une fois l'état posé : ses mesures, ses écrans, et où tombe chaque chose, en points. */
const RELEVE = `
  const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return q.width ? [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)] : null; };
  const L = document.querySelector('#lieu'), m = getComputedStyle(L), px = (n) => Math.round(parseFloat(m.getPropertyValue(n))) || 0;
  return JSON.stringify({
    section: U.section, feuille: U.choix ?? null,
    mesures: { ecran: px('--l'), largeur: px('--w'), ecart: px('--g'), entre: px('--gv'), legende: px('--hl'), colonnes: +m.getPropertyValue('--col') || 1, etagere: px('--s') },
    zones: { titre: r(document.querySelector('#titre')), sections: r(document.querySelector('#sections')), transport: r(document.querySelector('#transport')), pistes: r(document.querySelector('#pistes')), lieu: r(L), onglets: r(document.querySelector('.onglets')), bande: r(document.querySelector('.bande')), etagere: r(document.querySelector('.etagere')) },
    ecrans: briques().map((b) => ({ ecran: b.f, place: r(b.c), sur_l_etagere: !!b.c.closest('.etagere') || undefined })),
    defile: Math.max(0, Math.round(L.scrollHeight - L.clientHeight)), deborde: Math.max(0, document.documentElement.scrollWidth - innerWidth),
  });`;

construire(); const S = await servir(SORTIE), C = await chrome(9398, S.url), faits = [], soucis = [];
try {
  mkdirSync(DOSSIER, { recursive: true });
  await C.ouvrir(1440, 900, 1); const morceau = JSON.parse(await C.js('return JSON.stringify(Mo.M)')), sons = JSON.parse(await C.js('return JSON.stringify(Son.PISTES.map((q) => ({ nom: q.nom, titre: q.titre, famille: q.famille, son: q.son, kit: !!q.kit, niveau_db: q.niveau, pano: q.pano })))'));
  for (const p of PLANCHES) for (const t of p.tailles.filter(prete)) {
    const T = TAILLES[t], nom = `${p.nom}${T.suffixe}`; if (!nom.startsWith(debut)) continue;
    await C.ouvrir(T.l, T.h, T.finesse, T.doigt); await C.js(`${p.etat}; return 1`); await C.attendre(300);
    if (p.clic) { const [x, y] = JSON.parse(await C.js(`const q = briques().find((b) => b.f === ${JSON.stringify(p.clic)}).c.getBoundingClientRect(); return JSON.stringify([q.left + q.width / 2, q.top + q.height / 2])`)); for (const type of ['mousePressed', 'mouseReleased']) await C.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await C.js('U.moment = null; U.anim = {}; return 1'); await C.attendre(1300); }
    const releve = JSON.parse(await C.js(RELEVE)); await C.photo(join(DOSSIER, `${nom}.png`));
    if (releve.defile || releve.deborde) soucis.push(`${nom} : ${releve.defile ? `défile de ${releve.defile}` : ''} ${releve.deborde ? `déborde de ${releve.deborde}` : ''}`);
    faits.push({ nom, taille: t, montre: p.montre, etat: p.etat, ...(p.clic ? { puis: `un toucher sur ${p.clic}` } : {}), ...releve }); process.stdout.write(`${nom} `);
  }
  if (C.journal.length) soucis.push(`erreurs de la page : ${C.journal.slice(0, 3).join(' | ')}`);
  if (!debut) writeFileSync(join(DOSSIER, 'donnees.json'), `${JSON.stringify({
    quoi: 'Les planches de l’établi (outils/maquettes_etabli/) : le morceau qu’elles montrent, les six tailles, et pour chacune ce qu’elle montre, l’état qui la pose, ses mesures et la place de chaque écran. Tout est en points depuis le coin de la fenêtre : [x, y, largeur, hauteur]. Une image a `finesse` pixels par point. Une hauteur de note est un numéro MIDI ; un pas, une double croche comptée de 0 ; une force va de 0 à 1.',
    tailles: Object.fromEntries(Object.entries(TAILLES).map(([n, { l, h, finesse, doigt, a_venir }]) => [n, { largeur: l, hauteur: h, finesse, doigt, ...(a_venir ? { a_venir } : {}) }])),
    morceau, sons, planches: faits,
  }, null, 1)}\n`);
  console.log(`\n${faits.length} planches dans ${DOSSIER}`); for (const s of soucis) console.log('À REGARDER', s);
} catch (x) { console.error(x); process.exitCode = 1; }
C.fermer(); S.fermer(); setTimeout(() => process.exit(process.exitCode ?? 0), 500);
