// L'Atelier, en maquette et sans un son : on y essaie où sont les choses. Tout est un écran, sur le même noir et sans bord : les petits se
// choisissent (les pistes à gauche, les étapes du son en haut), les grands se règlent. Les étapes sont dans l'ordre où le son les
// traverse. Chaque grand écran est un dessin de TakoTakt, tel quel ; au-dessus, son nom, ou lequel des trois oscillateurs, des deux
// filtres, des quatre LFO il montre. En bas, toujours, ce qu'on joue avec les mains : les touches, les fûts, les scènes, les pistes.
// Un mot dans un cadre se touche ; un cadre pointillé : ce que l'app propose. Sur un téléphone, un seul grand écran à la fois : on feuillette ceux de
// l'étape par leurs noms, rien ne défile, et les touches restent sous le pouce.
import { arc, borne, cadre } from './dessins/toile.js';
import { largeurPetit, petit, petitAuCentre } from './dessins/lettres.js';
import * as MUSIQUE from './dessins/musique.js';
import { constellation } from './dessins/ciel.js';
import * as GUE from './ecrans/gue.js';
import * as ARC from './ecrans/arc.js';
import * as GRILLE from './ecrans/grille.js';
import * as BOULIER from './ecrans/boulier.js';
import * as O from './theorie.js';
import * as Mo from './morceau.js';
import * as Son from './sonore.js';
import { el, finesse, icone, mot, motEl, ToileEcran, ToileLibre, zoneDe } from './outils.js';

const { secondes } = MUSIQUE, { mod } = O, $ = (s) => document.querySelector(s), maintenant = () => performance.now() / 1000, DESSINS = { boulier: BOULIER }, charger = async (n) => (DESSINS[n] ??= await import(`./dessins/${n}.js`));
const SECTIONS = ['SONG', 'COMPOSE', 'SOUND', 'MIX', 'LIVE'];
/** Les effets, les parents côte à côte : l'espace, ce qui ondule, le timbre, la saleté, le niveau ; puis un plugin de la machine. */
const FX = ['ricochets', 'cathedrale', 'flocon', 'pissenlit', 'rideau', 'poissons', 'eventail', 'lune', 'toupie', 'ressort', 'papillon', 'cafe', 'arbres', 'cierge', 'cloche', 'anneaux', 'ampoule', 'herisson', 'origami', 'colline', 'diable', 'girafe', 'porte', 'accordeon', 'persienne', 'prise'];
/** Les étapes du son : leur nom, leurs deux écrans, et ce qu'on lit au-dessus de chacun. `volets` : le second écran en a plusieurs, qu'on feuillette. */
const ETAPES = {
  inst: [
    { id: 'pick', nom: 'PICK', f: ['ciel', 'joue'], rang: 'familles' }, { id: 'source', nom: 'SOURCE', f: ['spirographe', 'kaleidoscope'], l: [['OSC 1', 'OSC 2', 'OSC 3'], ['TABLE']], volets: [['TABLE', 'kaleidoscope'], ['TUNE', 'boulier']] }, { id: 'tone', nom: 'TONE', f: ['iris', 'diapason'], l: [['FILTER 1', 'FILTER 2'], ['BODY']] },
    { id: 'shape', nom: 'SHAPE', f: ['montagnes', 'patineur'], l: [['AMP', 'FILTER', 'MOD'], ['VOICE']] }, { id: 'motion', nom: 'MOTION', f: ['bateau', 'marionnette'], l: [['LFO 1', 'LFO 2', 'LFO 3', 'LFO 4'], ['LINK 1', 'LINK 2', 'LINK 3', 'LINK 4']] }, { id: 'effects', nom: 'EFFECTS', f: ['lampions', 'effet'], l: [['CHAIN'], ['EFFECT']] },
  ],
  kit: [
    { id: 'pick', nom: 'KIT', f: ['verres', 'joue'], rang: 'kits' }, { id: 'hit', nom: 'HIT', f: ['goutte', 'ronds'], l: [['HIT'], ['TAIL']] }, { id: 'sample', nom: 'SAMPLE', f: ['ciseaux', 'charge'], l: [['CUT'], ['LOAD']] }, { id: 'feel', nom: 'FEEL', f: ['parapluie', 'air'], l: [['ALL DRUMS'], ['PATTERN']] }, { id: 'effects', nom: 'EFFECTS', f: ['lampions', 'effet'], l: [['CHAIN'], ['EFFECT']] },
  ],
};
/** Les pages d'une section : un écran et son nom, ou plusieurs qui se partagent une place (`volets`) et qu'on choisit par leur nom. */
const V = (...volets) => ({ volets }), ecransDe = (x) => (x.volets ? x.volets.map(([nom, f]) => [f, nom]) : [x]);
const PAGES = {
  SONG: [['disques', 'SONGS'], ['metronome', 'TIME'], ['plume', 'NAME'], V(['CLOCK', 'coucou'], ['SCREEN', 'reverbere'])],
  COMPOSE: [['chant', 'PARTS'], V(['CHORDS', 'accord'], ['CHORD', 'flute'], ['LENGTH', 'escargot'], ['ARP', 'grenouille'], ['THIS NOTE', 'nid']), ['air', 'NOTES'], ['verbes', 'ASK TAKO']],
  MIX: [['bougies', 'TRACKS 1-4', 'TRACKS 5-8'], ['phare', 'SPACE'], ['bras-mixage', 'ALL TRACKS'], V(['MASTER', 'plafond'], ['ECHO', 'echo-retour'], ['REVERB', 'reverbe-retour'])],
  LIVE: [V(['EFFECTS', 'mobile'], ['TRACKS', 'bras-pistes']), V(['SCENES', 'roue'], ['FILL', 'bras-relance']), V(['HOLD', 'ruban'], ['HOLD 2', 'ruban2']), ['vue', 'VIEW']],
};
/** Les vues du Live : rien à y régler, on y lit le morceau ; on en change d'un toucher. La maquette en porte huit, l'app vingt-quatre. */
const VUES = ['vue-danse', 'vue-platines', 'vue-chef', 'vue-fanfare', 'vue-surf', 'vue-nage', 'aurore', 'ville'];
/** Ce qu'elle annonce d'un dessin, un instant, quand on fait quelque chose. */
const ANNONCES = ['pieuvre-chut', 'pieuvre-seule', 'annonce-pousse', 'annonce-plateau', 'annonce-oeuf', 'bouteille', 'pieuvre-attend', 'annonce-bravo', 'pieuvre-tape', 'annonce-cymbales', 'annonce-cerceau', 'annonce-balai', 'pieuvre-enregistre', 'pieuvre-noeud', 'allume-reveil'];
const U = { section: 'SOUND', scene: 3, suite: 4, coupees: [0, 0, 0, 0, 0, 0, 0, 0], etape: { inst: 'pick', kit: 'pick' }, quel: {}, volet: {}, feuille: { COMPOSE: 6 }, vue: {}, regard: 0, seule: -1, choix: null, compare: false, place: 1, fut: 0, touche: -1, main: null, vise: null, enregistre: -9, actif: {}, moment: null, all: 0, bond: null, corde: 3, tire: undefined, vif: null, sort: null, des: [5, 3], ligne: null, valeur: null, anim: {} };
/** À l'arrêt, elle saute sur la pierre qu'on touche : la durée du bond, en secondes. */
const BOND = 0.34;
const G = {}, X = {}; let M = Mo.M; M.voix = 0; let P = { joue: false, p: 0, t0: 0, mes: 0 }, briques = [];
const piste = () => Son.PISTES[M.voix], sorte = () => (piste().kit ? 'kit' : 'inst'), etapes = () => ETAPES[sorte()], etape = () => etapes().find((e) => e.id === U.etape[sorte()]) ?? etapes()[0], auSon = () => U.section === 'SOUND', etroit = () => innerWidth < 700, court = () => innerHeight < 520 && !etroit(), bref = () => etroit() && innerHeight < 620, vaste = () => innerWidth >= 2100 && innerHeight >= 800;
/** Un grand moniteur agrandit aussi les petits écrans et les mots, un peu. */
const Z = () => (etroit() ? 1 : borne(Math.min(innerWidth / 1440, innerHeight / 860), 1, 1.4));
const DE_FUT = ['verres', 'goutte', 'ronds', 'ciseaux'], quel = (f) => (DE_FUT.includes(f) ? U.fut : U.quel[f === 'kaleidoscope' || f === 'boulier' ? 'spirographe' : f] ?? 0);

// --- Ce que montrent les molettes, ce qu'elles écrivent -------------------------------------------------------------------------
const titreFx = (n) => (n === 'prise' ? 'PLUGIN' : DESSINS[n].FICHE.titre.split('· ')[1]); let NOM_FX = [], RANG_FX = {};
/** La guirlande connaît treize effets, la marionnette deux LFO, le bateau huit buts : ils apprennent les noms des autres. */
function apprendre() { const c = DESSINS.lampions.FICHE.molettes[1].choix, de = DESSINS.marionnette.FICHE.molettes[0].choix, vers = DESSINS.bateau.FICHE.molettes[3].choix; for (const n of FX) if (!c.includes(titreFx(n))) c.push(titreFx(n)); NOM_FX = c.map((t) => FX.find((n) => titreFx(n) === t) ?? null); RANG_FX = Object.fromEntries(NOM_FX.map((n, i) => [n, i])); de.push('LFO 3', 'LFO 4'); for (const v of DESSINS.marionnette.FICHE.molettes[1].choix) if (!vers.includes(v)) vers.push(v); }
/** L'effet de la place choisie : son nom, ses quatre valeurs. La guirlande et lui disent la même part. */
function effet(r = U.compare ? piste().garde : piste().r) { const k = U.place - 1, n = NOM_FX[r.chaine[k][0]]; if (!n) return null; if (r.fx[k]?.nom !== n) { r.fx[k] = { nom: n, v: [...DESSINS[n].FICHE.repos.v] }; if (DESSINS[n].FICHE.molettes[3].nom === 'MIX') r.fx[k].v[3] = r.chaine[k][2]; const g = piste().garde; if (g.chaine[k][0] === r.chaine[k][0]) g.fx[k] ??= structuredClone(r.fx[k]); } return r.fx[k]; }
function valeurs(f) {
  const q = piste(), r = U.compare ? q.garde : q.r; if (f === 'lampions') return [U.place, ...r.chaine[U.place - 1].slice(0, 3)]; if (FX.includes(f)) return effet(r)?.v ?? DESSINS[f].FICHE.repos.v; const v = Son.lire(q, f, quel(f), r); if (v) return f === 'ciel' && U.vise !== null ? [v[0], U.vise, 0, v[3]] : v;
  if (f === 'phare') return [q.pano, ...q.espace]; if (f === 'bougies') return [0, 1, 2, 3].map((i) => Son.PISTES[i + 4 * quel(f)]?.niveau ?? -60); if (f === 'bras-mixage') return [M.voix, q.niveau, q.pano, U.all]; if (f === 'bras-pistes') return [M.voix, q.niveau, +(U.seule === M.voix), Son.PISTES.length]; if (f === 'escargot') return [M.pistes[M.voix].n, ...(G.escargot ??= [3, 58, 0])]; if (f === 'metronome') return [M.tempo, ...(G.metronome ??= [50, M.ton, 1])]; if (f === 'disques') return (G.disques ??= [0, 0, 0, 0]); if (f === 'plume') { const g = (G.plume ??= [1, 0, 1, 0]), ch = nomEcrit()[g[0] - 1] ?? ' ', c = ch.toUpperCase(); return [g[0], Math.max(0, DESSINS.plume.FICHE.molettes[1].choix.indexOf(c)), ch === ' ' || /\d/.test(ch) ? g[2] : +(ch !== c), g[3]]; } if (f === 'nid') { const k = U.note; return k ? [k.c ?? 100, k.r ?? 1, k.t ?? 0, k.g ?? 0] : (G.nid ??= [100, 1, 0, 0]); } return (G[f] ??= [...DESSINS[f].FICHE.repos.v]);
}
function poser(f, i, x) {
  const q = piste(); if (f === 'lampions') { if (i === 0) U.place = x; else { const c = q.r.chaine[U.place - 1]; if (i === 1 && x && !c[0] && !c[1] && !c[2]) c.splice(1, 3, 70, 45, 1); c[i - 1] = x; if (i === 3) { const e = effet(); if (e && DESSINS[e.nom].FICHE.molettes[3].nom === 'MIX') e.v[3] = x; } } if (i < 2) autour(); }
  else if (FX.includes(f)) { effet().v[i] = x; if (i === 3 && DESSINS[f].FICHE.molettes[3].nom === 'MIX') q.r.chaine[U.place - 1][2] = x; } else if (f === 'verres' && i === 0) U.fut = x; else if (Son.lire(q, f, quel(f))) { Son.ecrire(q, f, quel(f), i, x); if (f === 'ciel' && i < 2) { essayer(); autour(); } }
  else if (f === 'phare') { if (i) q.espace[i - 1] = x; else q.pano = x; } else if (f === 'bougies') { const p = Son.PISTES[i + 4 * quel(f)]; if (p) p.niveau = x; } else if (f === 'bras-mixage') { if (i === 0) changerPiste(x); else if (i === 3) U.all = x; else q[i === 1 ? 'niveau' : 'pano'] = x; } else if (f === 'bras-pistes') { if (i === 0) changerPiste(x); else if (i === 1) q.niveau = x; else if (i === 2) isoler(x ? M.voix : -1); } else if (f === 'escargot') { if (i) { valeurs(f); G.escargot[i - 1] = x; } else if (!M.pistes[M.voix].kit) M.pistes[M.voix].n = x; } else if (f === 'metronome') { if (i) valeurs(f), (G.metronome[i - 1] = x); else { M.tempo = x; haut(); } if (i === 2) M.ton = x; } else if (f === 'roue' && i === 0) U.suite = x; else if (f === 'plume') { const g = valeurs(f); if (i === 0 || i === 3) G.plume[i] = x; else { const c = DESSINS.plume.FICHE.molettes[1].choix[i === 1 ? x : g[1]], bas = i === 2 ? x : g[2], n = nomEcrit().padEnd(g[0], ' ').split(''), avant = M.nom; G.plume[2] = bas; n[g[0] - 1] = bas ? c.toLowerCase() : c; G.nom = n.join('').trimEnd(); M.nom = G.nom.toUpperCase() || 'UNTITLED'; const m = chansons().find((y) => y.nom === avant); if (m) m.nom = M.nom; haut(); } } else if (f === 'nid') { const k = U.note; if (k) k[['c', 'r', 't', 'g'][i]] = x; else { valeurs(f); G.nid[i] = x; } } else valeurs(f)[i] = x;
}
/** Ce que l'app dirait à cet écran : les vrais noms, la vraie piste. Les noms déjà lus ailleurs sur la page sont laissés vides. */
function etat(f) {
  const q = piste(), r = U.compare ? q.garde : q.r, R = DESSINS[f].FICHE.repos, e = { ...R, v: valeurs(f), actif: U.actif[f] ?? -1 };
  if (f === 'iris') Object.assign(e, { nom: Son.TYPES[r.types?.[quel(f)] ?? 0], piste: '' }); else if (f === 'diapason') Object.assign(e, { nom: q.titre, piste: '' }); else if (f === 'ciel') { const [a, b] = Son.place(q); Object.assign(e, { piste: q.nom, nom: Son.titre(Son.FAMILLES[a][U.vise ?? b]), sons: Son.FAMILLES.map((l) => l.length) }); } else if (f === 'lampions') Object.assign(e, { chaine: r.chaine, nom: '', piste: M.voix }); else if (f === 'bateau') e.lfo = quel(f) + 1; else if (f === 'boulier') Object.assign(e, { osc: quel(f), tous: [0, 1, 2].map((k) => Son.lire(q, f, k, r)) });
  else if (f === 'verres') e.futs = r.kits.map((k, i) => [k, r.niveaux[i]]); else if (f === 'goutte' || f === 'ronds') e.fut = U.fut; else if (f === 'ciseaux') e.forme = onde(r.prises[U.fut], R.forme.length); else if (f === 'phare') e.piste = q.nom; else if (f === 'bougies') Object.assign(e, { premiere: 4 * quel(f), pistes: Son.PISTES.map((p) => p.nom), coupees: U.coupees.slice(4 * quel(f), 4 * quel(f) + 4) });
  else if (f === 'bras-mixage') Object.assign(e, { noms: Son.PISTES.map((p) => p.nom), volumes: Son.PISTES.map((p) => p.niveau), panos: Son.PISTES.map((p) => p.pano), coupees: U.coupees }); else if (f === 'mobile') Object.assign(e, { scene: scenes()[U.scene], suite: scenes()[U.suite] }); else if (f === 'roue') { e.v = [U.suite, ...e.v.slice(1)]; e.joue = U.scene; } else if (f === 'disques') Object.assign(e, { morceaux: chansons().map((m) => (m.nom === M.nom ? { ...m, tempo: M.tempo, ton: `${O.NOMS[M.ton]} MIN` } : m)), ouvert: M.nom }); else if (f === 'plume') e.nom = nomEcrit(); else if (f === 'nid') { const k = U.note, m = M.pistes[M.voix]; if (k && k.d !== undefined && !m.kit) { const apres = m.notes.find((j) => j.p > k.p) ?? k; Object.assign(e, { step: k.p + 1, n: Mo.midi(m, k.d, k.p)[0], l: Math.max(1, k.l), suivante: Mo.midi(m, apres.d, apres.p)[0] }); } else if (k) Object.assign(e, { step: k.p + 1, l: 1 }); } else if (f === 'bras-pistes') Object.assign(e, { noms: Son.PISTES.map((p) => p.nom), coupees: U.coupees }); else if (f === 'escargot' && !M.pistes[M.voix].kit) e.notes = M.pistes[M.voix].notes.map((k) => ({ p: k.p, l: Math.max(1, k.l), f: k.f })); return e;
}
const scenes = () => DESSINS.roue.FICHE.repos.noms;
/** Les morceaux du dossier : celui qu'on tient d'abord. Le nom tel qu'on l'écrit, avec ses minuscules. */
const chansons = () => (G.chansons ??= [{ nom: M.nom, tempo: M.tempo, ton: `${O.NOMS[M.ton]} MIN`, minutes: 4 }, ...DESSINS.disques.FICHE.repos.morceaux.filter((m) => m.nom !== M.nom).slice(0, 14)]), nomEcrit = () => (G.nom ??= M.nom.charAt(0) + M.nom.slice(1).toLowerCase());
/** La forme d'un son enregistré : un coup, qui retombe plus ou moins vite. */
const onde = (n, l) => Array.from({ length: l }, (_, i) => { const x = i / l, h = Math.sin(n * 91.7 + i * 47.3) * 43758.5; return borne((i < 2 ? i / 2 : 1) * (0.55 + 0.45 * (h - Math.floor(h))) * Math.exp(-x * (1.2 + ((n * 5) % 7) * 0.55)) * (1 + 0.5 * Math.sin(x * (9 + n * 3)))); });

// --- Une brique : un écran, ses quatre molettes à l'aplomb des valeurs -------------------------------------------------------------
function tourner(m, v, cran) {
  if (m.choix) return borne(v + cran, 0, m.choix.length - 1); const { de = 0, a = 100 } = m, sens = a < de ? -1 : 1, bas = Math.min(de, a), haut = Math.max(de, a), fine = !Number.isInteger(de) || !Number.isInteger(v);
  if (bas >= 0 && (haut - bas > 200 || fine)) { const b = Math.max(bas, haut / 2000), x = v <= b ? (cran * sens > 0 ? b * 1.12 ** Math.abs(cran) : bas) : v * 1.07 ** (cran * sens); return borne(+(Math.abs(x - v) < 1 && !fine ? v + Math.sign(cran) * sens : x).toPrecision(3), bas, haut); } return borne(v + cran * sens * Math.max(1, Math.round((haut - bas) / 100)), bas, haut);
}
const colonne = (x) => borne(Math.floor(x / 32), 0, 3), motSous = (T, x, y, m = 2) => T.textes.find((q) => x > q.x - m && x < q.x + q.l + m && y > q.y - m && y < q.y + q.h + m), surMot = (T, s, x, y) => motSous(T, x, y, 3)?.s === s;
/** La molette sous le doigt : celle dont on touche le nom ou la valeur ; sinon, celle de la colonne. */
function molette(f, x, y, T, large = true) { const L = DESSINS[f].FICHE.molettes, v = valeurs(f), t = motSous(T, x, y); if (t) { const i = L.findIndex((m, k) => m.nom && (m.nom === t.s || (m.choix && String(m.choix[v[k]]) === t.s))), k = i >= 0 ? i : colonne(t.x + t.l / 2); if (L[k]?.nom) return k; } return large && L[colonne(x)]?.nom ? colonne(x) : -1; }
function reglage(f, i) { const m = { ...DESSINS[f].FICHE.molettes[i] }; if (f === 'disques' && i === 0) m.a = chansons().length - 1; if (f === 'ciel' && i === 1) m.a = Son.FAMILLES[Son.place(piste())[0]].length - 1; if ((f === 'bras-mixage' || f === 'bras-pistes') && i === 0) m.choix = Son.PISTES; return m; }
/** Glisser règle ; toucher un choix passe au suivant ; deux touches sur un nombre rendent sa valeur d'origine. */
function regler(f, i) {
  if (i < 0) return null; const m = reglage(f, i), pas = m.choix || m.a - m.de < 16 ? 22 : 5; let reste = 0, retenu = false; const retenir = () => { if (!retenu) Son.retenir(f === 'bougies' ? Son.PISTES[i + 4 * quel(f)] ?? piste() : piste()); retenu = true; }, aller = (n) => { const v = valeurs(f)[i], w = tourner(m, v, n); if (w !== v) { retenir(); poser(f, i, w); tout(); } }; U.actif[f] = i; tout();
  return { bouge(_, __, dx, dy) { reste += (dx - dy) / pas; const n = Math.trunc(reste); if (n) { reste -= n; aller(n); } }, fin() { setTimeout(() => { if (U.actif[f] === i) { U.actif[f] = -1; tout(); } }, 500); }, tape(deux) { if (m.choix) { retenir(); poser(f, i, (valeurs(f)[i] + 1) % m.choix.length); tout(); } else if (deux) { const o = Son.lire(piste(), f, quel(f), piste().garde); retenir(); poser(f, i, o ? o[i] : DESSINS[f].FICHE.repos.v[i]); tout(); } } };
}
const T_REPOS = (f) => DESSINS[f].FICHE.repos.t ?? 0, MUETTES = [{ p: 0, n: 65, l: 0, f: 0 }, { p: 8, n: 86, l: 0, f: 0 }];
/** Elle joue la note qu'on vient de toucher ; sinon elle attend, les bras posés. */
function jeu() { const a = U.main ? (maintenant() - U.main.quand) * (140 / 15) : 99; if (a > 7) return [{ notes: MUETTES }, 0]; return [{ notes: [{ p: 0, n: U.main.n, l: 3, f: 0.95 }, { p: 0, n: U.main.n + 7, l: 3, f: 0.95 }] }, secondes(a)]; }
const essayer = () => { U.main = { n: 58 + ((M.voix * 5) % 9), quand: maintenant() }; if (piste().kit) MUSIQUE.taper(U.fut, 0.95); }, jeuEnCours = () => !!U.main && maintenant() - U.main.quand < 0.9;
/** Les écrans qui demandent plus qu'une molette. */
const SPECIAUX = {
  joue: { dessiner(T) { const q = piste(), D = DESSINS[q.joue], [e, t] = P.joue ? [{}, secondes(P.p)] : jeu(); D.dessiner(T, { ...D.FICHE.repos, piste: q.nom, son: q.titre, ...e }, t); }, vivante: () => P.joue || jeuEnCours(), appui(x) { jouer(Math.floor((x / 128) * 21)); return {}; } },
  ciel: { etoile(x, y) { const [f] = Son.place(piste()), n = Son.FAMILLES[f].length; if (y < 11 || y > 45) return -1; const { P: E, rang } = constellation(f, Math.max(2, n)); let r = -1, d = 7; for (let i = 0; i < n; i++) { const u = Math.hypot(E[rang[i]][0] - x, E[rang[i]][1] - y); if (u < d) { d = u; r = i; } } return r; }, survol(x, y) { const e = this.etoile(x, y), v = e < 0 ? null : e; if (v !== U.vise) { U.vise = v; tout(); } return e >= 0; }, sortie() { if (U.vise !== null) { U.vise = null; tout(); } }, appui(x, y, T) { const e = this.etoile(x, y); if (e >= 0) return { tape() { U.vise = null; Son.retenir(piste()); poser('ciel', 1, e); tout(); } }; U.vise = null; return regler('ciel', molette('ciel', x, y, T)); } },
  iris: { appui(x, y, T) { const q = piste(), k = quel('iris'); if (surMot(T, Son.TYPES[q.r.types[k]], x, y) && x < 42) return { tape() { Son.retenir(q); q.r.types[k] = (q.r.types[k] + 1) % Son.TYPES.length; tout(); } }; return regler('iris', molette('iris', x, y, T)); } },
  effet: { dessiner(T) { const e = effet(); if (!e) return; const { t: _, ...R } = etat(e.nom); DESSINS[e.nom].dessiner(T, { ...R, v: e.v }, P.joue ? secondes(P.p) : T_REPOS(e.nom)); }, vivante: () => P.joue, molette: (x, y, T, large) => { const e = effet(); return e ? [e.nom, molette(e.nom, x, y, T, large)] : null; }, appui(x, y, T) { const e = effet(); if (!e) return null; if (surMot(T, titreFx(e.nom), x, y)) return { tape: () => ouvrir('effets') }; return regler(e.nom, molette(e.nom, x, y, T)); } },
  lampions: { appui(x, y, T) { const c = U.place - 1; if (y > 22 && y < 47) return { tape() { let r = 0, d = 99; for (let i = 0; i < 8; i++) { const u = 8 + 14 * i + (i === c ? 7 : i > c ? 14 : 0); if (Math.abs(x - u) < d) { d = Math.abs(x - u); r = i; } } U.place = r + 1; autour(); tout(); } }; const i = molette('lampions', x, y, T); return i === 1 ? { ...regler('lampions', 1), tape: () => ouvrir('effets') } : regler('lampions', i); } },
  verres: { appui(x, y, T) { const k = Math.round((x - 11) / 15); if (y > 23 && y < 55 && k >= 0 && k < 8) return { tape() { U.fut = k; essayer(); tout(); } }; return regler('verres', molette('verres', x, y, T)); } },
  charge: { dessiner(T) { const a = maintenant() - U.enregistre; if (a < 1.8) { const D = DESSINS['pieuvre-noeud']; D.dessiner(T, { ...D.FICHE.repos, charge: Math.round(borne(a / 1.6) * 100) }, a); return; } const m = 'LOAD A SAMPLE', w = largeurPetit(m) + 8, x = Math.round(64 - w / 2); T.trait(cadre(x, 26, w, 11), 12); petit(T, x + 4, 29, m, 14); }, vivante: () => maintenant() - U.enregistre < 2,
    appui: () => ({ tape() { const q = piste(); Son.retenir(q); U.enregistre = maintenant(); setTimeout(() => { q.r.prises[U.fut] = 9 + Math.floor(Math.random() * 90); q.r.ciseaux[U.fut] = [0, 100, 0, 85]; tout(); }, 1700); tout(); } }) },
  bougies: { appui(x, y, T) { const g = regler('bougies', molette('bougies', x, y, T)), p = colonne(x) + 4 * quel('bougies'); return g && { ...g, tape: () => couper(p) }; } },
  carton: { dessiner(T) { const D = DESSINS[`carton-${scenes()[U.scene].toLowerCase()}`]; D.dessiner(T, { ...D.FICHE.repos }, D.FICHE.repos.t ?? 0); } },
  kaleidoscope: { lueur: () => (Son.lire(piste(), 'spirographe', quel('spirographe'), U.compare ? piste().garde : piste().r)[0] === 5 ? 1 : 0.42) },
  vue: { dessiner(T) { const n = VUES[U.regard % VUES.length], D = DESSINS[n]; D.dessiner(T, { ...D.FICHE.repos, actif: -1 }, P.joue ? secondes(P.p) : T_REPOS(n)); }, vivante: () => P.joue, appui: () => ({ tape() { U.regard = (U.regard + 1) % VUES.length; tout(); } }) },
  chant: { dessiner(T) { const b = U.bond; this.Z = GUE.dessiner(T, { ton: `${O.NOMS[M.ton]} MINOR`, parties: M.parties, ici: M.ici, propose: M.parties.length < PARTIES_MAX ? Mo.suite() : null, joue: P.joue, pas: P.p, boucle: U.boucle, bond: b && !P.joue ? { de: Math.min(b.de, M.parties.length - 1), v: (maintenant() - b.t0) / BOND } : null, vif: U.vif }); }, vivante: () => P.joue || maintenant() - (U.bond?.t0 ?? -9) < BOND * 1.8,
    appui(x, y) { const w = this.Z?.find((q) => Math.abs(x - q.x) <= GUE.ECART / 2); if (!w || y < 12) return null; if (w.neuf) return { tape() { if (M.parties.length >= PARTIES_MAX) return pleines(); Mo.garder('PART'); M.parties.push(Mo.suite()); if (!P.joue) { U.bond = { de: M.ici, t0: maintenant() }; M.ici = M.parties.length - 1; P.p = 0; } tout(); } }; const q = M.parties[w.i], e0 = q.energie; if (y > GUE.EAU + 8) return { tape() { Mo.garder('PART'); q.mesures = { 4: 8, 8: 16, 16: 32, 32: 4 }[q.mesures] ?? 8; tout(); } };
      return { bouge(_, __, ___, ____, tx, ty) { Mo.garder('PART', 'energie'); q.energie = Math.round(borne(e0 - ty / 1.3, 0, 100)); U.vif = w.i; tout(); }, fin() { U.vif = null; Mo.finGeste(); tout(); }, tape() { if (w.i === M.ici) return jouerMorceau(); U.bond = { de: M.ici, t0: maintenant() }; M.ici = w.i; P.p = 0; P.t0 = maintenant(); tout(); } }; } },
  accord: { dessiner(T) { const m = [0, 1, 2, 3].map(Mo.meilleurAccord), k = m[U.corde]; this.m = m; this.Z = ARC.dessiner(T, { accords: [0, 1, 2, 3].map((i) => O.nomDe(Mo.accord(i), M.ton)), tensions: [0, 1, 2, 3].map((i) => O.tension(Mo.accord(i))), choisi: U.corde, joue: P.joue ? Math.floor(P.p / 16) % 4 : -1, propose: k >= 0 ? [O.nomDe(O.ACCORDS[k], M.ton), O.tension(O.ACCORDS[k])] : null, tire: U.tire, aide: m.flatMap((q, i) => (q >= 0 ? [i] : [])) }); }, vivante: () => P.joue,
    appui(x, y, T, b) { const Z = this.Z; if (Z && x > Z.x && x < Z.x + Z.l && y > Z.y && y < Z.y + Z.h) return { tape: () => { Mo.garder('CHORD'); M.accords[U.corde] = this.m[U.corde]; tout(); } }; if (y > 43) return { tape() { U.corde = colonne(x); tout(); } }; const q0 = O.tension(Mo.accord(U.corde)); return { bouge(_, __, ___, ____, tx) { const q = borne(q0 - tx / (b.l * 0.234), 0, 1); U.tire = q; let r = 0; O.ACCORDS.forEach((a, i) => { if (Math.abs(O.tension(a) - q) < Math.abs(O.tension(O.ACCORDS[r]) - q)) r = i; }); M.accords[U.corde] = r; tout(); }, fin() { U.tire = undefined; tout(); } }; } },
  air: { libre: true, vivante: () => P.joue, dessiner(T, b) { b.e = etatGrille(b.L, b.H, b.w >= 700); b.Z = GRILLE.dessiner(T, b.e); },
    appui(x, y, T, b) {
      const e = b.e ?? etatGrille(b.L, b.H, b.w >= 700), { g, q } = e, z = b.Z?.find((k) => x >= k.x - 1 && x <= k.x + k.l + 1 && y >= k.y - 1 && y <= k.y + k.h + 1);
      if (z) return { tape() { U.vue = {}; if (z.mot === 'PAGE') U.page = ((U.page ?? 0) + 1) % e.pages; else if (z.mot === 'KEEP') Mo.garderIdee(); else if (z.mot === 'BACK') Mo.revenir(); else if (e.s.n) Mo.proposer({ n: e.s.n, notes: [...q.notes, ...e.s.notes.map((k) => ({ ...k, neuf: true }))] }); else Mo.prendre(e.s); tout(); } };
      const [p, r] = GRILLE.caseEn(g, x, y); if (r < 0 || r >= g.rangs || p >= g.pas) return null;
      if (e.kit) { // un fût par ligne : toucher pose un coup ou l'ôte, glisser vers le haut le rend plus fort
        const f = 7 - r; if (p < 0) return { tape() { U.fut = f; essayer(); tout(); } }; const c = q.coups, avant = c[f][p], neuf = avant === '.', poser_ = (v) => { const l = [...c[f]]; l[p] = v; c[f] = l.join(''); }, v0 = neuf ? 8 : +avant; let bouge = false; Mo.garder('DRUMS'); if (neuf) poser_('8'); U.fut = f; MUSIQUE.taper(f, v0 / 9); tout();
        return { bouge(_, __, ___, ____, tx, ty) { bouge = true; const v = String(borne(Math.round(v0 - ty / 14), 1, 9)); if (v !== c[f][p]) { poser_(v); tout(); } }, fin() { if (!bouge && !neuf) poser_('.'); tout(); } };
      }
      const E = e.E, d = E[1] - r, entendre = (k) => { U.main = { n: Mo.midi(q, k.d, k.p)[0], quand: maintenant() }; }; if (p < 0) return { tape() { entendre({ d, p: 0 }); tout(); } };
      // une note : toucher une ligne vide la pose (et glisser à droite l'allonge), toucher une note l'ôte, la tirer la déplace, tirer son bout l'allonge
      const pa = p + e.premier; let k = q.notes.find((j) => j.d === d && pa >= j.p && pa < j.p + Math.max(1, j.l)), bouge = false; const neuve = !k; Mo.garder('NOTES', 'trou'); if (neuve) { k = { p: pa, d, l: 1, f: 0.85 }; q.notes = [...q.notes.filter((j) => j.p !== pa), k].sort((a, c) => a.p - c.p); }
      const long = Math.max(1, k.l), etire = neuve || (long > 1 && pa >= k.p + long - 1 && x > g.x(pa - e.premier) + g.cw * 0.4), dp = pa - k.p; U.ligne = { E, q: k }; entendre(k); tout(); let tenue = false; const minuteur = neuve ? 0 : setTimeout(() => { if (!bouge) { tenue = true; choisirNote(k); } }, 420);
      return { bouge(X2, Y2) { const [p2, r2] = GRILLE.caseEn(g, X2, Y2), pb = borne(p2, 0, g.pas - 1) + e.premier, d2 = E[1] - borne(r2, 0, g.rangs - 1); bouge = true; if (etire) { k.l = borne(pb - k.p + 1, 1, q.n - k.p); if (neuve && d2 !== k.d) { k.d = d2; entendre(k); } } else { const pn = borne(pb - dp, 0, q.n - 1); if (d2 !== k.d) { k.d = d2; entendre(k); } if (pn !== k.p && !q.notes.some((j) => j !== k && j.p === pn)) k.p = pn; } tout(); }, fin() { clearTimeout(minuteur); if (!bouge && !neuve && !tenue) { q.notes = q.notes.filter((j) => j !== k); if (U.note === k) U.note = null; } q.notes.sort((a, c) => a.p - c.p); U.ligne = null; Mo.finGeste(); tout(); } };
    } },
};
/** L'étendue de la grille des notes : au moins huit lignes, autour de ce qui est écrit. */
function etendue(notes) { const D = notes.map((k) => k.d); let a = (D.length ? Math.min(...D) : 0) - 1, b = (D.length ? Math.max(...D) : 6) + 1; while (b - a < 7) { if ((b - a) % 2) a--; else b++; } return [a, b]; }
/** Les lignes qu'on voit d'une piste : elles ne bougent pas sous le doigt. La grille s'agrandit quand une note touche son bord, et ne rétrécit
 *  que lorsqu'on change toute la phrase (une idée, une variation, un retour en arrière). */
function vueDe(notes) { const e = etendue(notes), v = (U.vue[M.voix] ??= e); v[0] = Math.min(v[0], e[0]); v[1] = Math.max(v[1], e[1]); return v; }
/** NOTES et PATTERN : ce que la grille montre, pour une toile de L × H points. Une piste qui suit les accords écrit ses notes en degrés (1 : la fondamentale). */
function etatGrille(L, H, large) {
  const q = M.pistes[M.voix]; if (q.kit) return { kit: true, q, g: GRILLE.mesures(L, H, 8, 16, 26), lignes: [...MUSIQUE.FUTS].reverse().map((nom, r) => ({ nom, fort: 7 - r === U.fut })), coups: q.coups.flatMap((c, f) => [...c.slice(0, 16)].flatMap((v, p) => (v === '.' ? [] : [{ p, r: 7 - f, v: +v }]))), ou: P.joue ? mod(P.p, 16) : -1 };
  const vus = Math.min(q.n, large ? 32 : 16), pages = Math.ceil(q.n / vus), page = P.joue ? Math.floor(mod(P.p, q.n) / vus) : Math.min(U.page ?? 0, pages - 1), premier = page * vus, s = Mo.suggestion(), propose = s && !s.n ? s.notes : [], E = U.ligne?.E ?? vueDe([...q.notes, ...propose]), rangs = E[1] - E[0] + 1, suit = q.nom !== 'MELODY';
  const lignes = Array.from({ length: rangs }, (_, r) => { const d = E[1] - r; return { nom: suit ? String(mod(d, 7) + 1) : O.nomDeNote(O.hauteur(d, M.ton)), fort: mod(d, 7) === 0 }; }), vers = (k, neuf) => ({ p: k.p - premier, r: E[1] - k.d, l: Math.max(1, k.l), f: k.f, neuf: neuf || k.neuf, la: k === U.note });
  return { q, s, E, g: GRILLE.mesures(L, H, rangs, vus, suit ? 11 : 17), lignes, premier, pages, page, notes: [...q.notes.map((k) => vers(k)), ...propose.map((k) => vers(k, true))], ou: P.joue ? mod(P.p, q.n) - premier : -1, vif: U.ligne ? E[1] - U.ligne.q.d : -1, mots: Mo.proposition ? [{ s: 'BACK', n: 8 }, { s: 'KEEP', n: 15 }] : s ? [{ s: s.mot, tirets: true }] : [] };
}
const jet = () => 1 + Math.floor(Math.random() * 6), neuves = (l) => l.map((k) => ({ ...k, neuf: true }));
/** Ce qu'on lui demande : une idée, une variation, le double. Le ruban la montre en pointillé. */
const VERBES = { 'annonce-chapeau': [() => ({ piste: piste().nom }), () => { const q = M.pistes[M.voix], i = O.idee(q.nom, Math.floor(Math.random() * 1e6)); if (q.kit) q.coups = i.coups; else Mo.proposer({ n: i.n, notes: neuves(i.notes) }); }], 'annonce-des': [() => ({ nom: piste().titre, des: U.des }), () => { U.des = [jet(), jet()]; const q = M.pistes[M.voix]; if (q.kit) q.coups = O.varierRythme(q.coups, Math.random() * 1e6, U.des[0]); else Mo.proposer({ notes: O.varier(q.notes, q.n, Math.random() * 1e6, Math.ceil(U.des[0] / 2)) }); }], 'annonce-etire': [() => ({ mesures: borne(M.pistes[M.voix].n / 8, 2, 4), piste: piste().nom }), () => { const q = M.pistes[M.voix]; if (q.kit) return; if (q.n >= 64) Mo.proposer({ n: 16, notes: q.notes.filter((k) => k.p < 16) }); else { const r = O.repondre(q.notes, q.n); Mo.proposer({ n: r.n, notes: [...q.notes, ...neuves(r.notes)] }); } }], yoyo: [() => ({ sens: -1, quoi: 'NOTES' }), () => { if (Mo.proposition) Mo.revenir(); else Mo.defaire(); M = Mo.M; }] };
for (const [n, [e, faire]] of Object.entries(VERBES)) SPECIAUX[n] = { dessiner(T) { const D = DESSINS[n], r = n === 'yoyo' ? 0.9 : T_REPOS(n), a = maintenant() - (U.anim[n] ?? -9); D.dessiner(T, { ...D.FICHE.repos, ...e() }, a < r ? a : T_REPOS(n)); }, vivante: () => maintenant() - (U.anim[n] ?? -9) < 1.1, appui: () => ({ tape() { U.anim[n] = maintenant(); U.vue = {}; faire(); tout(); } }) };

/** Fabriquer un grand écran : sa toile, et ce que fait un doigt, une souris ou une roulette dessus. */
function brique(f) {
  const s = SPECIAUX[f] ?? {}, c = el('canvas', { class: `brique ecran${s.libre ? ' grille' : ''}`, role: 'group', 'aria-label': f }), b = { f, c, libre: !!s.libre, T: s.libre ? new ToileLibre(c) : new ToileEcran(c), sale: true, l: 0, vivante: () => s.vivante?.() || (DE_FUT.includes(f) && jeuEnCours()) }; let g = null, x0 = 0, y0 = 0, xa = 0, ya = 0, loin = false, dernier = 0, roule = 0, quandRoule = 0; const place = (e) => { const r = c.getBoundingClientRect(), m = b.marge ?? 0; return [((e.clientX - r.left - m) / (r.width - 2 * m)) * (b.L ?? 128), ((e.clientY - r.top - m / 2) / (r.height - m)) * (b.H ?? 64)]; };
  const cible = (x, y, large) => (s.molette ? s.molette(x, y, b.T, large) : DESSINS[f]?.FICHE.molettes ? [f, molette(f, x, y, b.T, large)] : null);
  b.dessiner = () => { const T = b.T, m = U.moment, passe = m?.sur === f && maintenant() < m.fin; if (b.libre) { if (!b.w) return; if (passe) T.regler(b.w, b.h, b.w / 128, 1, 0, Math.max(0, (b.h - b.w / 2) / 2)); else T.regler(b.w, b.h, b.k); } else T.effacer(); T.k = s.lueur?.() ?? 1; if (passe) { const D = DESSINS[m.f]; D.dessiner(T, { ...D.FICHE.repos, ...m.etat }, maintenant() - m.debut); } else if (s.dessiner) s.dessiner(T, b); else DESSINS[f].dessiner(T, etat(f), P.joue && f !== 'ciel' ? secondes(P.p) : T_REPOS(f)); T.finir(); };
  c.onpointerdown = (e) => { if (e.button || g) return; const [x, y] = place(e); g = s.appui ? s.appui(x, y, b.T, b) : regler(f, molette(f, x, y, b.T)); if (!g) return; c.setPointerCapture(e.pointerId); [x0, y0, xa, ya, loin] = [e.clientX, e.clientY, e.clientX, e.clientY, false]; };
  c.onpointermove = (e) => { if (!g) { if (e.pointerType === 'mouse') { const [x, y] = place(e), r = s.survol?.(x, y), q = r ? null : cible(x, y, false); c.style.cursor = r || !q ? 'pointer' : q[1] < 0 ? '' : reglage(q[0], q[1]).choix ? 'pointer' : 'ns-resize'; if (q && (U.actif[q[0]] ?? -1) !== q[1]) { U.actif[q[0]] = q[1]; tout(); } } return; } const tx = e.clientX - x0, ty = e.clientY - y0; if (!loin && Math.hypot(tx, ty) < 5) return; loin = true; g.bouge?.(...place(e), e.clientX - xa, e.clientY - ya, tx, ty); xa = e.clientX; ya = e.clientY; };
  c.onpointerleave = () => { if (g) return; s.sortie?.(); const q = s.molette?.(0, 0, b.T, false)?.[0] ?? f; if ((U.actif[q] ?? -1) >= 0) { U.actif[q] = -1; tout(); } };
  const lever = (annule) => () => { if (!g) return; const h = g; g = null; h.fin?.(); if (!loin && !annule) { const t = maintenant(); h.tape?.(t - dernier < 0.35); dernier = t; } }; c.onpointerup = lever(false); c.onpointercancel = lever(true);
  c.addEventListener('wheel', (e) => { if (lieu.scrollHeight > lieu.clientHeight + 4) return; const [x, y] = place(e), q = cible(x, y, true); if (!q || q[1] < 0) return; e.preventDefault(); const m = reglage(...q), t = maintenant(); if (t - quandRoule > 0.6) { Son.retenir(piste()); roule = 0; } quandRoule = t; roule += (e.deltaY - e.deltaX) / (m.choix || m.a - m.de < 16 ? 40 : 8); const n = Math.trunc(roule); if (!n) return; roule -= n; const v = valeurs(q[0])[q[1]], w = tourner(m, v, n); if (w !== v) { poser(q[0], q[1], w); tout(); } }, { passive: false });
  briques.push(b); return c;
}

// --- La bande du bas : ce qu'on joue avec les mains -------------------------------------------------------------------------------------
const bande = { c: null, T: null, w: 0, h: 0, n: 22 };
/** Ce qu'elle porte ici : un clavier, ou huit ronds (les fûts, les scènes, les pistes qu'on coupe). */
const quoiEnBas = () => (U.section === 'MIX' ? 'pistes' : U.section === 'LIVE' || U.section === 'SONG' ? 'scenes' : piste().kit ? 'futs' : 'touches');
const RONDS = {
  futs: () => MUSIQUE.FUTS.map((nom, i) => ({ nom, la: U.fut === i, plein: U.touche === i })),
  scenes: () => scenes().map((nom, i) => ({ nom, la: U.scene === i, plein: U.scene === i, suite: U.suite === i })),
  pistes: () => Son.PISTES.map((q, i) => ({ nom: q.nom, la: !U.coupees[i], plein: !U.coupees[i], coupe: U.coupees[i] })),
};
const couper = (i) => { if (Son.PISTES[i]) { U.coupees[i] = +!U.coupees[i]; if (U.coupees[i]) annoncer('pieuvre-chut', { piste: Son.PISTES[i].nom }); tout(); } };
const isoler = (i) => { U.seule = i; if (i >= 0) annoncer('pieuvre-seule', { piste: Son.PISTES[i].nom }); tout(); };
/** Une annonce : un de ses dessins passe un instant sur le premier grand écran de la page ; sur l'étagère s'il y en a une. */
function annoncer(f, etat = {}, duree = 1.5, sur = null) { const b = (sur && briques.find((q) => q.f === sur)) || briques.find((q) => !q.libre && q.c.closest('.etagere')) || briques.find((q) => !q.c.closest('.colonne, .quatre')); if (!DESSINS[f] || !b) return; U.moment = { sur: b.f, f, etat, debut: maintenant(), fin: maintenant() + duree }; tout(); }
function jouer(k) {
  U.touche = k; const q = quoiEnBas(); if (q === 'pistes') { couper(k); return; } if (q === 'scenes') { if (k === U.scene) return tout(); if (P.joue) U.suite = k; else { U.scene = k; U.suite = (k + 1) % 8; } return tout(); }
  if (q === 'futs') { U.fut = k; essayer(); } else if (U.section === 'COMPOSE') noterPrise(k); U.main = { n: 48 + Math.round(k * 1.72), quand: maintenant() }; tout();
}
/** Ce qu'on vient de jouer sur les touches, en COMPOSE : une seconde après la dernière note, la grille le propose en pointillé. */
function noterPrise(k) {
  const m = M.pistes[M.voix]; if (m.kit || Mo.proposition) return; const l = (X.prise ??= []); l.push({ d: k - Math.round(bande.n / 2) + 2, p: P.joue ? Math.round(mod(P.p, m.n)) % m.n : l.length * 2 }); clearTimeout(X.priseFin);
  X.priseFin = setTimeout(() => { const prise = X.prise ?? []; X.prise = null; if (prise.length < 2 || Mo.proposition || M.pistes[M.voix] !== m) return; const pris = new Set(), jouees = []; for (const { d, p } of prise) { if (p >= m.n || pris.has(p)) continue; pris.add(p); jouees.push({ p, d, l: 2, f: 0.85, neuf: true }); } U.vue = {}; Mo.proposer({ notes: [...m.notes.filter((j) => !pris.has(j.p)), ...jouees].sort((a, b) => a.p - b.p) }); annoncer('pieuvre-enregistre', { mesures: 1, piste: M.voix + 1 }, 1.4); tout(); }, 1100);
}
function dessinerBande() {
  const { c, T, w, h } = bande; if (!c?.isConnected || !w) return; const q = quoiEnBas(), ronds = q !== 'touches' ? RONDS[q]() : null, k0 = etroit() ? 1.6 : 2.5 * Z(), k = ronds ? Math.min(k0, w / (ronds.length * (Math.max(...ronds.map((x) => largeurPetit(x.nom))) + 3))) : k0, L = w / k, H = h / k; T.regler(w, h, k);
  if (ronds) { const l = ronds, u = L / l.length, r = Math.min((H - 15) / 2, u * 0.3, H * 0.29), y = (H - 12) / 2 + 0.5; l.forEach(({ nom, la, plein, suite, coupe }, i) => { const x = (i + 0.5) * u; T.trait(arc(x, y, r), la ? 15 : suite ? 13 : 6, suite ? { tirets: [2, 2] } : {}); if (plein) T.trait(arc(x, y, r * 0.55), la ? 15 : 9); if (coupe) T.trait([[x - r * 0.7, y + r * 0.7], [x + r * 0.7, y - r * 0.7]], 6); petitAuCentre(T, x, Math.round(H - 10), nom, la ? 15 : 8); }); T.finir(); return; }
  const n = bande.n, l = L / n, gamme = new Set([0, 2, 3, 5, 7, 8, 10].map((d) => mod(M.ton + d, 12))), demi = [0, 2, 4, 5, 7, 9, 11], bas = H * 0.6, point = (x, y, p) => { if (gamme.has(p)) T.carre(x - 0.5, y, 1.7, p === M.ton ? 15 : 7); };
  for (let i = 1; i < n; i++) T.trait([[i * l - 0.5, 0], [i * l - 0.5, H]], 5); if (U.touche >= 0) T.trait([[U.touche * l + 0.8, H - 1.6], [(U.touche + 1) * l - 1.8, H - 1.6]], 15, { e: 2.2 }); for (let i = 0; i < n; i++) point((i + 0.5) * l, H - 7, demi[i % 7]);
  for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) { const x = (i + 1) * l - 0.5, d = l * 0.29, F = [[x - d, -3], [x + d, -3], [x + d, bas], [x - d, bas], [x - d, -3]]; T.cacher(F); T.trait(F, 8); point(x + 0.5, bas - 5, demi[i % 7] + 1); } T.finir();
}
function faireBande() {
  const c = (bande.c = el('canvas', { class: 'bande ecran', role: 'group', 'aria-label': 'Play' })); bande.T = new ToileLibre(c); const toucher = (e) => { const r = c.getBoundingClientRect(), q = quoiEnBas(), n = q === 'touches' ? bande.n : RONDS[q]().length, k = borne(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1); if (k !== U.touche) jouer(k); };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); U.touche = -1; toucher(e); }; c.onpointermove = (e) => { if (e.buttons && ['touches', 'futs'].includes(quoiEnBas())) toucher(e); }; c.onpointerup = c.onpointercancel = () => { U.touche = -1; tout(); }; return c;
}

// --- Les petits écrans : les pistes, les étapes du son ---------------------------------------------------------------------------------
function vignette(nom, dire, dessin, onclick) {
  const i = el('canvas'), m = el('canvas'), b = el('button', { type: 'button', class: 'vignette ecran', role: 'tab', 'aria-label': dire, onclick }, i, m);
  b.peindre = (la, change, w, h, k) => { b.setAttribute('aria-selected', String(la)); b.classList.toggle('change', !!change); Object.assign(b.style, { width: `${w}px`, height: `${h}px` }); b.image = () => dessin(i, w - (h < 60 ? 8 : 22), h - 7 * k - (h < 60 ? 9 : 20), la ? 1 : 0.55); b.classList.toggle('mince', h < 60); b.image(); mot(m, nom, { k, n: la ? 15 : 9 }); }; return b;
}
function dessinerPistes() { X.pistes = Son.PISTES.map((q, i) => vignette(q.nom, `${q.nom}, ${q.titre}`, (c, w, h, lueur) => { const la = i === M.voix, [e, t] = la ? jeu() : [{ notes: MUETTES }, 0]; icone(c, DESSINS[q.joue], { piste: q.nom, son: q.titre, ...e }, w, h, { t, lueur, epais: w < 90 ? 1.15 : 1.5 * Z() }); }, () => { if (i !== M.voix) choisir(i); else if (!auSon()) aller('SOUND'); })); const c = el('canvas'); X.plus = bouton('Add or remove a track', c, { class: 'plus', 'aria-pressed': String(U.choix === 'pistes'), onclick: () => ouvrir('pistes') }); X.plus.toile = new ToileLibre(c); $('#pistes').replaceChildren(...X.pistes, X.plus); peindrePistes(); }
function peindrePistes() {
  const e = etroit(), z = Z(), n = X.pistes.length, r = n < 6 ? n + 1 : Math.ceil((n + 1) / 2), ecart = court() ? 7 : 14, hp = e ? 0 : Math.round(30 * z), w = e ? Math.floor((innerWidth - 28 - (r - 1) * 7) / r) : innerWidth < 1100 ? 124 : Math.round(156 * z), h = bref() ? 44 : e ? 54 : borne(Math.floor(($('#pistes').clientHeight - hp - n * ecart) / n), 40, Math.round(150 * z));
  X.pistes.forEach((b, i) => b.peindre(i === M.voix, false, w, h, e || h < 60 ? Math.min(1.5, (w - 4) / 34) : 2.4 * z)); const la = U.choix === 'pistes', lp = e ? w : w, hh = e ? h : hp, T = X.plus.toile; Object.assign(X.plus.style, { width: `${lp}px`, height: `${hh}px` }); X.plus.setAttribute('aria-pressed', String(la));
  T.regler(lp, hh, 2.4); const cx = lp / 4.8, cy = hh / 4.8, d = 3.2; T.trait([[cx - d, cy], [cx + d, cy]], la ? 15 : 9, { e: 1.2 }); T.trait([[cx, cy - d], [cx, cy + d]], la ? 15 : 9, { e: 1.2 }); T.finir();
}
function dessinerOnglets() { X.onglets = etapes().map((e) => vignette(e.nom, e.nom, (c, w, h, lueur) => icone(c, DESSINS[e.f[0]], etat(e.f[0]), w, h, { zone: zoneDe(e.f[0]), lueur, epais: w < 90 ? 1.15 : 1.6 * Z() }), () => { U.etape[sorte()] = e.id; U.choix = null; peindreOnglets(); refaire(); })); $('.onglets').replaceChildren(...X.onglets); }
function peindreOnglets() { const { wo, ho } = X; if (!wo || !X.onglets) return; etapes().forEach((e, i) => X.onglets[i]?.peindre(e.id === etape().id, !U.compare && Son.change(piste(), e.id), wo, ho, etroit() || court() ? Math.min(1.55, (wo - 3) / 31) : Math.min(2.4 * Z(), (wo - 10) / 32))); }

// --- Les pages ------------------------------------------------------------------------------------------------------------------
const lieu = $('#lieu'), bouton = (dire, enfant, o = {}) => el('button', { type: 'button', 'aria-label': dire, ...o }, enfant);
function jouerMorceau() { P.joue = !P.joue; P.t0 = maintenant(); P.p = 0; haut(); tout(); }
function changerPiste(i) { M.voix = i; Mo.garderIdee(); Object.assign(U, { touche: -1, main: null, place: 1, choix: null, vise: null, note: null }); dessinerPistes(); }
function choisir(i) { changerPiste(i); U.actif = {}; essayer(); batir(); }
function aller(s) { U.section = s; U.choix = null; haut(); batir(); }
function ouvrir(quoi) { U.choix = U.choix === quoi ? null : quoi; if (FEUILLES[quoi]) { peindrePistes(); batir(); return; } if (quoi === 'sons') U.etape.inst = 'pick'; peindreOnglets(); refaire(); }
/** Le nom du son, ses voisins ; à droite ce qu'on peut en faire : le comparer à celui d'avant, le garder, en demander un autre. */
function entete() {
  const q = piste(), z = Z(), k = etroit() ? 1.6 : 2.3 * z, c = Son.changeTout(q), fleche = (d, s, dire) => bouton(dire, motEl(s, { r: 2, k: etroit() ? 1.7 : 2.2 * z, n: 8 }), { onclick() { Son.retenir(q); Son.voisin(q, d); essayer(); refaire(); } }), cadre = (s, n, o, dire = s, t = false) => bouton(dire, motEl(s, { k: etroit() ? 1.6 : 2.6 * z, n, cadre: true, tirets: t }), o); X.entete = `${q.titre}${c}`;
  $('.tete').replaceChildren(fleche(-1, '<', 'Previous sound'), bouton(`${q.titre}, all sounds`, motEl(q.titre, { r: 3, k }), { class: 'nom', onclick: () => { if (!q.kit) ouvrir('sons'); } }), fleche(1, '>', 'Next sound'), el('span', { class: 'vide' }), ...(c ? [cadre('COMPARE', 10, { onpointerdown() { U.compare = true; tout(); addEventListener('pointerup', () => { U.compare = false; tout(); }, { once: true }); } }, 'Hold to hear the sound before'), cadre('KEEP', 15, { onclick() { Son.garder(q); U.moment = { sur: etape().f[0], f: 'bocal', etat: { quoi: 'KEPT', nom: q.titre }, debut: maintenant(), fin: maintenant() + 1.6 }; tout(); } }, 'Keep this sound')] : []), cadre('VARY', 12, { onclick() { Son.retenir(q); Son.varier(q, (q.r.vary % 9) + 1); essayer(); tout(); } }, 'Another version of this sound', true));
}
/** Des mots dans un cadre, poussés à droite : ce qu'on fait d'un écran sans toucher à ses molettes. Un seul, ou plusieurs. */
const motsDActes = (a) => { const l = !a ? [] : Array.isArray(a[0]) ? a : [a]; return l.length ? [el('span', { class: 'vide' }), ...l.map(([m, f, o = {}]) => bouton(o.dire ?? m, motEl(m, { k: etroit() ? 1.6 : 2.1 * Z(), n: o.n ?? 10, cadre: true, tirets: !!o.tirets }), { onclick: f }))] : []; };
/** Ces mots, écran par écran. Un mot allumé : la chose est en marche (le clic, la boucle). */
const ACTES = {
  disques: () => [['NEW', () => ouvrir('departs'), { dire: 'New song' }], ...(chansons()[valeurs('disques')[0]]?.nom !== M.nom ? [['OPEN', ouvrirMorceau, { dire: 'Open this song', n: 15 }]] : []), ['EXPORT', exporter, { dire: 'Export this song' }]],
  metronome: () => [['TAP', taper, { dire: 'Tap the tempo' }], ['CLICK', () => { U.clic = !U.clic; batir(); annoncer('annonce-cymbales', { allume: U.clic }, 1.3, 'metronome'); }, { n: U.clic ? 15 : 10, dire: 'Metronome click' }]],
  chant: () => [['LOOP', () => { U.boucle = !U.boucle; batir(); if (U.boucle) annoncer('annonce-cerceau', { mesures: M.parties[M.ici].mesures }, 1.4, 'chant'); }, { n: U.boucle ? 15 : 10, dire: 'Loop this part' }], ['COPY', copierPartie, { dire: 'Copy this part' }], ...(M.parties.length > 1 ? [['REMOVE', retirerPartie, { dire: 'Remove this part' }]] : [])],
  air: () => [['CLEAR', vider, { dire: 'Clear this pattern' }]],
};
/** Les parties : huit au plus, comme les scènes du moteur. La copie se pose après celle où l'on est, et elle y saute ; retirée, une partie laisse sa voisine. */
const PARTIES_MAX = 8, pleines = () => annoncer('annonce-plateau', { quoi: 'PARTS' }, 1.6, 'chant');
function copierPartie() { if (M.parties.length >= PARTIES_MAX) return pleines(); Mo.garder('PART'); M.parties.splice(M.ici + 1, 0, { ...M.parties[M.ici] }); if (!P.joue) { U.bond = { de: M.ici, t0: maintenant() }; M.ici++; P.p = 0; } batir(); }
function retirerPartie() { if (M.parties.length < 2) return; Mo.garder('PART'); M.parties.splice(M.ici, 1); M.ici = Math.min(M.ici, M.parties.length - 1); P.p = 0; P.t0 = maintenant(); U.bond = null; batir(); }
/** Ce qu'on lit au-dessus d'un écran : son nom, ou lequel on règle. */
function legende(f, noms, action) {
  const k = etroit() ? 1.9 : 2.4 * Z(), ici = quel(f); return el('nav', { class: 'legende', role: noms.length > 1 ? 'tablist' : null }, noms.map((n, i) => (noms.length === 1 ? el('span', {}, motEl(n, { k, n: 8 })) : bouton(n, motEl(n, { k, n: i === ici ? 15 : 7 }), { role: 'tab', 'aria-selected': String(i === ici), onclick() { U.quel[f] = i; if (auSon()) refaire(); else batir(); } }))), motsDActes(action));
}
const tuile = (f, noms, action = ACTES[f]?.()) => el('section', { class: 'tuile' }, legende(f, noms, action), f === 'verbes' ? el('div', { class: 'quatre' }, Object.keys(VERBES).map(brique)) : brique(f));
/** Une place à volets : plusieurs écrans s'y succèdent, on choisit par leur nom (la table d'ondes ou l'accord des oscillateurs, le général ou un retour). */
function volets(cle, liste, apres) { const ici = borne(U.volet[cle] ?? 0, 0, liste.length - 1), actes = ACTES[liste[ici][1]]?.() ?? [], points = liste.reduce((a, [n]) => a + largeurPetit(n) + 2, 0) + actes.reduce((a, [m]) => a + largeurPetit(m) + 12, 0), n = liste.length + actes.length, place = (X.l ?? 520) - 12, serre = points * 2.4 * Z() + 22 * (n - 1) > place, ecart = serre ? 12 : 22, k = etroit() ? 1.9 : borne((place - ecart * (n - 1)) / points, 1.35, 2.4 * Z()); const t = el('section', { class: 'tuile', 'data-cle': cle }, el('nav', { class: 'legende', role: 'tablist', style: serre ? `gap:${ecart}px` : null }, liste.map(([n], i) => bouton(n, motEl(n, { k, n: i === ici ? 15 : 7 }), { role: 'tab', 'aria-selected': String(i === ici), onclick() { U.volet[cle] = i; apres(); } })), motsDActes(ACTES[liste[ici][1]]?.())), brique(liste[ici][1])); t.volets = [liste, apres]; return t; }
/** Amener un volet devant, sans toucher au reste de la page : l'écran qu'on tient ailleurs ne bouge pas. */
function voletVers(cle, i) { const t = document.querySelector(`[data-cle="${cle}"]`); if (!t || (U.volet[cle] ?? 0) === i) return; const vieux = [...t.querySelectorAll('canvas')]; briques = briques.filter((b) => !vieux.includes(b.c)); U.volet[cle] = i; t.replaceWith(volets(cle, ...t.volets)); mesurer(); }
// --- Sur un téléphone : un écran à la fois -----------------------------------------------------------------------------------------------
const cle = () => (auSon() ? `${sorte()}:${etape().id}` : U.section);
/** Les écrans qu'on feuillette : ceux de l'étape (elle, déjà dans la rangée des pistes, n'y est pas), ou les pages de la section. */
function feuilles() {
  if (!auSon()) return PAGES[U.section].flatMap(ecransDe).map(([f, ...noms]) => ({ f, noms: f === 'air' && piste().kit ? ['PATTERN'] : noms })); const e = etape(), l = e.f.map((f, i) => ({ f, noms: e.l?.[i] ?? [e.nom] })); if (e.volets) l.splice(1, 1, ...e.volets.map(([nom, f]) => ({ f, noms: [nom] }))); return l.filter((x) => x.f !== 'joue');
}
const rangFeuille = () => borne(U.feuille[cle()] ?? 0, 0, feuilles().length - 1), feuille = () => feuilles()[rangFeuille()];
/** Leurs noms, sur une ligne : celui qu'on règle montre ses numéros (LFO 1 2 3 4), et l'oscillateur garde les siens tant qu'on regarde sa table ou son accord. */
function feuillets() {
  const e = auSon() ? etape() : null, ici = rangFeuille(), l = [], tous = feuilles().flatMap((x, c) => { const m = x.noms.map((n) => n.match(/^(\S+) (.+)$/)), serie = x.noms.length > 1 && m.every((v) => v && v[1] === m[0][1]); return x.f === 'effet' ? [effet() ? titreFx(effet().nom) : 'EFFECT'] : !serie ? x.noms : c === ici || (e?.volets && x.f === e.f[0]) ? [m[0][1], ...m.map((v) => ` ${v[2]}`)] : [m[0][1]]; }), k = borne((X.l - 12 - 14 * (tous.length - 1) - (feuille().f === 'effet' && effet() ? 74 : 0)) / tous.reduce((a, n) => a + Math.max(largeurPetit(n.trim()) + 2, n[0] === ' ' ? 16 : 0), 0), 1.6, 2.1), vers = (c, f, i) => () => { U.feuille[cle()] = c; if (i !== undefined) U.quel[f] = i; U.choix = null; if (auSon()) refaire(); else batir(); }, un = (s, la, o, dire = s) => bouton(dire, motEl(s, { k, n: la ? 15 : 7 }), { role: 'tab', 'aria-selected': String(!!la), ...o });
  feuilles().forEach((x, c) => {
    const la = c === ici, q = quel(x.f), m = x.noms.map((n) => n.match(/^(\S+) (.+)$/)), serie = x.noms.length > 1 && m.every((v) => v && v[1] === m[0][1]), lie = la || (e?.volets && x.f === e.f[0]);
    if (x.f === 'effet') l.push(un(effet() ? titreFx(effet().nom) : 'EFFECT', la, { onclick: vers(c) })); else if (x.noms.length === 1) l.push(un(x.noms[0], la, { onclick: vers(c) })); else if (!serie) x.noms.forEach((n, i) => l.push(un(n, la && q === i, { onclick: vers(c, x.f, i) })));
    else { l.push(un(m[0][1], la, { onclick: vers(c) })); if (lie) m.forEach((v, i) => l.push(un(v[2], q === i, { class: 'chiffre', onclick: vers(la ? c : ici, x.f, i) }, x.noms[i]))); }
  });
  if (feuille().f === 'effet' && effet() && !U.choix) l.push(el('span', { class: 'vide' }), bouton('CHANGE', motEl('CHANGE', { k: 1.7, n: 10, cadre: true }), { onclick: () => ouvrir('effets') })); else if (!auSon()) l.push(...motsDActes(ACTES[feuille().f]?.())); return el('nav', { class: 'legende feuillets', role: 'tablist', 'aria-label': 'Screens' }, l);
}
const ajout = () => el('button', { type: 'button', class: 'brique ecran libre', 'aria-label': 'Add an effect', onclick: () => ouvrir('effets') }, motEl('ADD AN EFFECT', { k: etroit() ? 2 : 2.8 * Z(), n: 12, cadre: true, tirets: true }));
/** Le grand écran du moment. */
const grand = () => { const f = feuille().f; return f === 'verbes' ? el('div', { class: 'quatre' }, Object.keys(VERBES).map(brique)) : f === 'effet' && !effet() ? ajout() : brique(f); };

/** L'effet de la place choisie ; à une place vide, de quoi en mettre un. */
const tuileEffet = () => (effet() ? tuile('effet', ['EFFECT'], ['CHANGE', () => ouvrir('effets')]) : el('section', { class: 'tuile' }, legende('effet', ['EFFECT']), ajout()));
/** Toute la rangée : les neuf familles de sons, ou les huit kits. */
function rangee(quoi) {
  const q = piste(), vide = X.deux ? 22 : borne(X.large * 0.016, 8, 34), k = etroit() ? 1.9 : X.deux ? 2.3 : borne((X.large - 110 * Z() - 10 * vide) / 212, 1.6, 2.4 * Z()), kits = quoi === 'kits', noms = kits ? Son.KITS : DESSINS.ciel.FICHE.molettes[0].choix, ici = kits ? Son.KITS.indexOf(q.titre) : Son.place(q)[0];
  return el('nav', { class: `legende rangee${X.deux ? ' deux' : ''}`, role: 'tablist', 'aria-label': kits ? 'Kits' : 'Families', style: etroit() ? null : `column-gap:${vide}px` }, noms.map((n, i) => bouton(n, motEl(n, { k, n: i === ici ? 15 : 7 }), { role: 'tab', 'aria-selected': String(i === ici), onclick() { Son.retenir(q); if (kits) Son.prendreKit(q, i); else Son.ecrire(q, 'ciel', 0, 0, i); essayer(); refaire(); } })), kits ? null : el('span', { class: 'vide' }), kits ? null : bouton(U.choix ? 'Close' : 'All sounds', motEl(U.choix ? 'CLOSE' : 'ALL NAMES', { k: etroit() ? 1.6 : 2.1 * Z(), n: 10, cadre: true }), { onclick: () => ouvrir('sons') }));
}
/** Les sons d'une famille, en toutes lettres. On en touche un, elle le joue ; la liste reste ouverte pour en essayer d'autres. */
function choixSons() { const q = piste(), [f, ici] = Son.place(q); return el('div', { class: 'choix sons ecran', role: 'listbox', 'aria-label': 'Sounds' }, Son.FAMILLES[f].map((n, k) => bouton(Son.titre(n), motEl(Son.titre(n), { r: etroit() ? 2 : 3, k: etroit() ? 1.7 : X.l > 520 ? 2.3 * Z() : 1.8, n: k === ici ? 15 : 8 }), { role: 'option', 'aria-selected': String(k === ici), onclick() { Son.retenir(q); Son.prendre(q, n, f); essayer(); refaire(); } }))); }
/** Tous les effets, chacun son dessin : on en touche un, il s'accroche à la place choisie. */
function choixEffets() {
  const e = etroit(), q = piste(), ici = q.r.chaine[U.place - 1][0], w = e ? 76 : Math.floor((X.large - 24) / 9) - 14, h = e ? 42 : Math.floor(Math.min(w * 0.5, X.l / 6 - 44)); const poserFx = (r) => { Son.retenir(q); const c = q.r.chaine[U.place - 1]; c[0] = r; if (r) { c[1] ||= 70; c[2] ||= 45; c[3] = 1; } U.choix = null; essayer(); peindreOnglets(); refaire(); };
  return el('div', { class: 'choix effets ecran', role: 'listbox', 'aria-label': 'Effects' }, FX.map((n) => { const i = el('canvas'), la = RANG_FX[n] === ici; icone(i, DESSINS[n], {}, w, h, { epais: e ? 1.2 : 1.4, lueur: la ? 1 : 0.8 }); return bouton(titreFx(n), [i, motEl(titreFx(n), { k: e ? 1.5 : X.large > 1000 ? 2.2 * Z() : 1.8, n: la ? 15 : 9 })], { role: 'option', 'aria-selected': String(la), onclick: () => poserFx(RANG_FX[n]) }); }), bouton('No effect', [(() => { const c = el('canvas'), T = new ToileLibre(c); T.regler(w, h, 3); const x = w / 6, y = h / 6; T.rond(x - 0.5, y - 0.5, Math.min(6, y - 2), 8); T.finir(); return c; })(), motEl('EMPTY', { k: e ? 1.5 : X.large > 1000 ? 2.2 * Z() : 1.8, n: ici ? 9 : 15 })], { role: 'option', onclick: () => poserFx(0) }));
}
/** Une piste de plus : huit instruments, chacun à son dessin. Dessous, ce qu'on fait de la piste choisie. */
function choixPistes() {
  const e = etroit(), w = e ? 74 : Math.floor((X.large - 24) / 8) - 14, h = Math.round(w * 0.56), k = e ? 1.5 : X.large > 1000 ? 2.2 * Z() : 1.8, q = piste(), plein = Son.PISTES.length >= Son.PISTES_MAX, acte = (m, dire, f, o = {}) => bouton(dire, motEl(m, { k: e ? 1.7 : 2.4 * Z(), n: 12, cadre: true, ...o }), { onclick: f });
  return el('div', { class: 'choix pistes ecran', role: 'listbox', 'aria-label': 'Add a track' }, Son.INSTRUMENTS.map((I, i) => { const c = el('canvas'); icone(c, DESSINS[I.joue], { piste: I.nom, son: '', notes: MUETTES }, w, h, { epais: e ? 1.2 : 1.4, lueur: plein ? 0.4 : 0.9 }); return bouton(`Add ${I.nom}`, [c, motEl(I.nom, { k, n: plein ? 6 : 11 })], { role: 'option', onclick: () => ajouterPiste(i) }); }),
    el('div', { class: 'actes' }, el('span', {}, motEl(q.nom, { r: 2, k: e ? 1.7 : 2.2 * Z() })), acte('DUPLICATE', `Duplicate ${q.nom}`, doublerPiste), acte('REMOVE', `Remove ${q.nom}`, retirerPiste), U.retiree ? acte('BACK', `Bring ${U.retiree.son.nom} back`, remettrePiste, { n: 15, tirets: true }) : null));
}
function ajouterPiste(k, double = false) {
  const de = M.voix, i = double ? Son.doubler(de) : Son.ajouter(k); U.choix = null; if (i < 0) { peindrePistes(); batir(); annoncer('annonce-plateau', { quoi: 'TRACKS' }); return; }
  Mo.ajouterPiste(Son.PISTES[i].nom, !!Son.PISTES[i].kit, double ? M.pistes[de] : null); U.retiree = null; changerPiste(i); batir(); annoncer('annonce-pousse', { rang: i + 1 });
}
const doublerPiste = () => ajouterPiste(0, true);
function retirerPiste() { const i = M.voix, son = Son.retirer(i); if (!son) return; U.retiree = { i, son, mo: Mo.retirerPiste(i), coupee: U.coupees.splice(i, 1)[0] }; U.coupees.push(0); if (U.seule === i) U.seule = -1; M = Mo.M; changerPiste(Math.min(i, Son.PISTES.length - 1)); U.choix = 'pistes'; peindrePistes(); batir(); }
function remettrePiste() { const r = U.retiree; if (!r) return; Son.remettre(r.i, r.son); Mo.remettrePiste(r.i, r.mo); U.coupees.splice(r.i, 0, r.coupee); U.coupees.length = 8; U.retiree = null; changerPiste(r.i); U.choix = 'pistes'; peindrePistes(); batir(); }
/** Tenir une note la choisit : THIS NOTE vient à côté, avec ses quatre réglages. Sur un téléphone, on y va par son nom. */
function choisirNote(k) { U.note = k; if (!etroit()) voletVers('COMPOSE1', PAGES.COMPOSE[1].volets.findIndex(([, f]) => f === 'nid')); tout(); }
function vider() { const q = M.pistes[M.voix]; Mo.garder('CLEAR'); if (q.kit) q.coups = q.coups.map(() => '................'); else q.notes = []; U.note = null; U.vue = {}; tout(); annoncer('annonce-balai', { quoi: piste().nom }, 1.5); }
/** Le tempo qu'on tape : la moyenne des derniers coups. */
function taper() { const t = maintenant(), l = (X.taps = (X.taps ?? []).filter((x) => t - x < 2.5)); l.push(t); if (l.length > 1) { M.tempo = borne(Math.round((60 * (l.length - 1)) / (l.at(-1) - l[0])), 40, 240); haut(); } annoncer('pieuvre-tape', { bpm: M.tempo }, 1.2, 'metronome'); }
/** Exporter : la bouteille part, elle attend, c'est fait. */
function exporter() { const nom = M.nom; annoncer('bouteille', { nom }, 1.9); clearTimeout(X.export1); clearTimeout(X.export2); X.export1 = setTimeout(() => annoncer('pieuvre-attend', { morceau: nom }, 1.7), 1900); X.export2 = setTimeout(() => annoncer('annonce-bravo', { quoi: 'EXPORT' }, 1.8), 3600); }
function ouvrirMorceau() { const m = chansons()[valeurs('disques')[0]]; if (!m || m.nom === M.nom) return; M.nom = m.nom; M.tempo = m.tempo; G.nom = undefined; haut(); batir(); annoncer('pieuvre-noeud', { charge: 100 }, 1.3); }
/** Un morceau neuf part d'un style, ou de rien. */
const DEPARTS = [['TEKNO', 170], ['TECHNO', 132], ['HOUSE', 124], ['AMBIENT', 90], ['EMPTY', 120]];
function choixDeparts() { const e = etroit(); return el('div', { class: 'choix departs ecran', role: 'listbox', 'aria-label': 'Starting points' }, DEPARTS.map(([n, t]) => bouton(`${n}, ${t}`, [motEl(n, { r: e ? 2 : 3, k: e ? 1.7 : 2.3 * Z(), n: 14 }), motEl(String(t), { k: e ? 1.6 : 2.2 * Z(), n: 7 })], { role: 'option', onclick: () => nouveauMorceau(n, t) }))); }
function nouveauMorceau(style, tempo) {
  const l = chansons(); Mo.recommencer(); M = Mo.M; Son.recommencer(); let nom = 'UNTITLED', n = 1; while (l.some((m) => m.nom === nom)) nom = `UNTITLED ${++n}`; Object.assign(M, { nom, tempo, voix: 0 });
  if (style === 'EMPTY') { for (const q of M.pistes) { if (q.kit) q.coups = q.coups.map(() => '................'); else q.notes = []; } M.parties = [{ nom: 'INTRO', mesures: 8, energie: 25 }]; M.ici = 0; }
  l.unshift({ nom, tempo, ton: `${O.NOMS[M.ton]} MIN`, minutes: 0 }); l.length = Math.min(l.length, 15); G.disques = [0, 0, 0, 0]; G.nom = undefined; Object.assign(U, { choix: null, coupees: [0, 0, 0, 0, 0, 0, 0, 0], seule: -1, note: null, retiree: null, boucle: false }); P.joue = false; haut(); dessinerPistes(); batir(); annoncer('annonce-oeuf', { nom }, 2.2);
}
/** Le plan : toutes les pages où l'on va, section par section, chacune avec son écran en petit, tel qu'il est. On en touche une, on y est. */
function choixCarte() {
  const e = etroit(), bas = court(), serre = e || bas, d = finesse(), m = getComputedStyle(lieu), px = (n) => parseFloat(m.getPropertyValue(n)) || 0, z = Z();
  const de = (s) => PAGES[s].flatMap((x, i) => ecransDe(x).map(([f, nom], j) => [f, f === 'air' && piste().kit ? 'PATTERN' : nom, () => { U.section = s; if (x.volets) U.volet[`${s}${i}`] = j; U.feuille[s] = PAGES[s].slice(0, i).reduce((a, y) => a + ecransDe(y).length, 0) + j; }]));
  const son = etapes().flatMap((t) => (t.volets ? [t.f[0], ...t.volets.map(([, f]) => f)] : t.f).filter((f) => f !== 'joue' && (f !== 'effet' || effet())).map((f, j) => [f, j ? ({ kaleidoscope: 'TABLE', boulier: 'TUNE', diapason: 'BODY', patineur: 'VOICE', marionnette: 'LINK', effet: 'EFFECT', ronds: 'TAIL', charge: 'LOAD', air: 'PATTERN' }[f] ?? t.nom) : t.nom, () => { U.section = 'SOUND'; U.etape[sorte()] = t.id; if (t.volets) U.volet[t.id] = Math.max(0, t.volets.findIndex(([, g]) => g === f)); U.feuille[`${sorte()}:${t.id}`] = j; }]));
  const S = [['SONG', de('SONG')], ['COMPOSE', de('COMPOSE')], ['SOUND', son], ['MIX', de('MIX')], ['LIVE', de('LIVE')]];
  // la place : la largeur des écrans ; la hauteur du lieu, moins le titre de la feuille et la bande (sur un téléphone, debout ou couché, le plan prend sa place). Les vignettes prennent la plus grande taille qui y tient
  const W = X.large - 8, H = lieu.clientHeight - parseFloat(m.paddingTop) - parseFloat(m.paddingBottom) - px('--hl') - px('--gv') - (serre ? 0 : X.hc + px('--gv')) - 14;
  let gy = e ? 7 : bas ? 6 : Math.round(10 * z), gs = e ? 9 : bas ? 6 : Math.round(borne(H * 0.03, 10, 24)); const gx = e ? 6 : bas ? 8 : Math.round(12 * z), col = e ? 0 : Math.round(110 * z), kDe = (w) => (serre ? borne(w / 50, 1.05, 1.45) : borne(w / 62, 1.3, 2.1)), hautDe = (w) => Math.round(w / 2) + 3 + Math.ceil(7 * kDe(w));
  const total = (w) => { const n = Math.max(1, Math.floor((W - col + gx) / (w + gx))), rangs = S.map(([, p]) => Math.ceil((p.length + +e) / n)); return rangs.reduce((a, r) => a + r * hautDe(w) + (r - 1) * gy, 0) + (S.length - 1) * gs; };
  // sur un téléphone, un nombre entier de vignettes par rang : quatre, sinon cinq, six… et, avant d'en ajouter une, les rangs se serrent
  let w = e ? 96 : 150; if (e) { const large = (n) => Math.floor((W - (n - 1) * gx) / n); let n = 4; for (; n < 8; n++) { [gy, gs] = [7, 9]; if (total(large(n)) <= H) break; [gy, gs] = [5, 4]; if (total(large(n)) <= H) break; } w = large(n); } else while (w > (bas ? 44 : 56) && total(w) > H) w -= 2;
  const h = Math.round(w / 2), k = kDe(w);
  const petite = (f) => { const c = el('canvas'), s = SPECIAUX[f]; Object.assign(c.style, { width: `${w}px`, height: `${h}px` }); try { if (s?.libre) { const T = new ToileLibre(c), q = w / 172; T.regler(w, h, q); GRILLE.dessiner(T, etatGrille(172, h / q, false)); T.finir(); } else { const T = new ToileEcran(c).tailler(w * d); T.effacer(); if (s?.dessiner) s.dessiner(T, {}); else DESSINS[f].dessiner(T, { ...etat(f), actif: -1 }, T_REPOS(f)); T.finir(); } } catch (x) { console.error(f, x); } return c; };
  const page = (titre) => ([f, nom, vers]) => { const b = bouton(`${titre}, ${nom}`, [petite(f === 'verbes' ? 'annonce-chapeau' : f), motEl(nom, { k, n: 9 })], { onclick: () => { U.choix = null; vers(); haut(); peindrePistes(); batir(); } }); Object.assign(b.style, { width: `${w}px`, height: `${hautDe(w)}px`, gap: '3px' }); return b; };
  const ou = (titre) => { const c = el('span', { class: 'ou' }, motEl(titre, e ? { k: borne(w / 40, 1.3, 1.9), n: 15 } : { r: 2, k: 1.9 * z, n: 15 })); Object.assign(c.style, e ? { width: `${w}px`, height: `${h}px` } : { width: `${col}px` }); return c; };
  const ligne = ([titre, pages]) => { const r = el('div', {}, e ? ou(titre) : null, pages.map(page(titre))); r.style.gap = `${gy}px ${gx}px`; return el('div', { class: 'ligne' }, e ? null : ou(titre), r); };
  const c = el('div', { class: 'choix carte ecran', role: 'navigation', 'aria-label': 'Every page' }, S.map(ligne)); c.style.gap = `${gs}px`; return c;
}
/** Ce qui s'ouvre à la place des écrans, dans toute section : son titre, puis de quoi choisir. */
const FEUILLES = { pistes: ['TRACKS', choixPistes], departs: ['NEW SONG', choixDeparts], carte: ['EVERY PAGE', choixCarte] };
function feuilleOuverte() { const [titre, faire] = FEUILLES[U.choix], k = etroit() ? 1.9 : 2.4 * Z(); return [el('nav', { class: 'legende rangee' }, el('span', {}, motEl(titre, { k, n: 8 })), el('span', { class: 'vide' }), bouton('Close', motEl('CLOSE', { k: etroit() ? 1.6 : 2.1 * Z(), n: 10, cadre: true }), { onclick: () => ouvrir(U.choix) })), faire()]; }
/** La page en entier : on a changé de section ou de piste. */
function batir() {
  briques = []; X.onglets = null; lieu.className = U.section.toLowerCase(); lieu.scrollTop = 0; const etabli = el('div', { class: 'etabli' }), bas = faireBande(); lieu.replaceChildren(etabli); if (vaste()) lieu.append(el('aside', { class: 'etagere' }));
  if (FEUILLES[U.choix]) { etabli.append(el('div', { class: 'tuiles' }), U.choix === 'carte' && (etroit() || court()) ? '' : bas); mesurer(true); $('.tuiles').replaceChildren(...feuilleOuverte()); garnir(); mesurer(); return; }
  if (auSon()) { etabli.append(el('div', { class: 'tete' }), el('nav', { class: 'onglets', role: 'tablist', 'aria-label': 'Sound' }), el('div', { class: 'tuiles' }), bas); dessinerOnglets(); refaire(); return; }
  mesurer(true); const nom = (f, noms) => (f === 'air' && piste().kit ? ['PATTERN'] : noms), large = U.section === 'COMPOSE' && innerWidth >= innerHeight, une = (x, i) => (x.volets ? volets(`${U.section}${i}`, x.volets, batir) : tuile(x[0], nom(x[0], x.slice(1))));
  etabli.append(el('div', { class: 'tuiles' }, etroit() ? [feuillets(), grand()] : large ? [une(PAGES.COMPOSE[0], 0), une(PAGES.COMPOSE[1], 1), el('section', { class: 'tuile large' }, legende('air', nom('air', ['NOTES']), ACTES.air()), legende('verbes', ['ASK TAKO']), brique('air'), el('div', { class: 'colonne' }, Object.keys(VERBES).map(brique)))] : PAGES[U.section].map(une)), bas); mesurer(true); garnir(); mesurer();
}
/** L'étagère : sur un grand moniteur, à portée de main, qui joue, ses notes, le morceau, l'espace ; un écran déjà sur l'établi y laisse sa place à un autre. */
function garnir() {
  const d = $('.etagere'); if (!d) return; const q = piste(), la = auSon() ? etape().f.map((f) => (f === 'vague' ? 'air' : f)) : PAGES[U.section].map((x, i) => (x.volets ? x.volets[borne(U.volet[`${U.section}${i}`] ?? 0, 0, x.volets.length - 1)][1] : x[0])), noms = { joue: ['TAKO'], carton: ['SCENE'], air: [q.kit ? 'PATTERN' : 'NOTES'], chant: ['PARTS'], phare: ['SPACE'], bougies: ['TRACKS 1-4', 'TRACKS 5-8'], metronome: ['TIME'] }, reste = ['bougies', 'metronome'].filter((f) => !la.includes(f));
  d.replaceChildren(...[U.section === 'LIVE' ? 'carton' : 'joue', 'air', 'chant', 'phare'].map((f) => (la.includes(f) ? reste.shift() : f)).filter(Boolean).slice(0, X.n).map((f) => tuile(f, noms[f])));
}
/** Le bas de la page du son : les deux écrans de l'étape, ou une liste ouverte. */
function refaire() {
  if (!auSon()) return; briques = []; const e = etape(), d = $('.tuiles'); mesurer(true); const l = []; if (e.rang) l.push(rangee(e.rang)); else if (etroit() && U.choix !== 'effets') l.push(feuillets()); if (U.choix === 'sons') l.push(choixSons()); else if (U.choix === 'effets') l.push(el('nav', { class: 'legende rangee' }, el('span', {}, motEl(`SLOT ${U.place}`, { k: etroit() ? 1.9 : 2.4 * Z(), n: 8 })), el('span', { class: 'vide' }), bouton('Close', motEl('CLOSE', { k: etroit() ? 1.6 : 2.1 * Z(), n: 10, cadre: true }), { onclick: () => ouvrir('effets') })), choixEffets()); else if (etroit()) l.push(grand()); else e.f.forEach((f, i) => l.push(f === 'effet' ? tuileEffet() : e.rang ? el('section', { class: 'tuile' }, brique(f)) : i && e.volets ? volets(e.id, e.volets, refaire) : tuile(f, e.l[i])));
  d.replaceChildren(...l); garnir(); entete(); mesurer();
}
/** Ce qui entoure l'écran qu'on tient suit, sans qu'on le lui retire des doigts : le nom, la famille, l'effet de la place choisie. */
function autour() {
  if (!auSon() || U.choix) return; const e = etape(); entete(); if (e.rang) $('.rangee')?.replaceWith(rangee(e.rang)); if (etroit()) { $('.feuillets')?.replaceWith(feuillets()); return; } if (e.id === 'effects' && !!effet() === !!$('.libre')) { briques = briques.filter((b) => b.f !== 'effet'); document.querySelectorAll('.tuiles .tuile')[1].replaceWith(tuileEffet()); mesurer(); }
}
/** La taille de tout : deux écrans côte à côte dès qu'ils restent lisibles, l'un sous l'autre sinon ; rien ne dépasse d'un écran d'ordinateur. */
function mesurer(seul = false) {
  let gv = bref() ? 8 : etroit() || court() ? 12 : borne(Math.round(innerHeight * 0.02), 12, 28); const e = etroit(), z = Z(), c = court(), g = e ? 14 : borne(Math.round(innerWidth * 0.017), 16, 40), H = lieu.clientHeight - (e ? 16 : 22), s = vaste() ? Math.round(borne(innerWidth * 0.16, 380, 560)) : 0, W = lieu.clientWidth - 2 * g - (s ? s + g : 0), hl = e || c ? 26 : Math.round(32 * z), col = e || innerHeight > innerWidth ? 1 : 2, lw = (W - (col - 1) * g) / col; let l; X.n = s ? borne(Math.floor((H + gv) / (s / 2 + hl + gv)), 1, 4) : 0;
  if (auSon()) {
    let ho = bref() ? 44 : e || c ? 54 : borne(Math.round(H * 0.125), 62, 150), hc = e || c ? 84 : borne(Math.round(H * 0.15), 70, 170); const ht = e || c ? 34 : Math.round(44 * z), rangs = col === 1 ? 2 : 1, deux = (X.deux = !e && etape().rang === 'familles' && Math.min(lw * col, H) < 700 && col === 1), reste = () => H - ht - ho - hc - (2 + rangs) * gv - (rangs + +deux) * hl; l = e || c ? lw : Math.min(lw, (2 * reste()) / rangs);
    // ce qui reste de hauteur : aux onglets, puis au clavier, enfin aux intervalles ; jamais plus qu'une légende, pour que rien ne se détache
    if (!e && !c) { const large = col * l + (col - 1) * g, libre = () => reste() - (rangs * l) / 2; if (libre() > 0) { ho += Math.round(borne(Math.min(libre() * 0.35, (0.68 * (large - 70)) / 6 - ho), 0, 80)); gv = Math.min(hl, gv + Math.min(10, libre() / (2 + rangs) / 2)); hc = Math.min(hc + Math.floor(Math.max(0, libre())), Math.max(200, large * 0.22)); if (libre() > 4) gv = Math.min(hl, gv + libre() / (2 + rangs)); } }
    Object.assign(X, { ho, hc });
  } else { const debout = col === 1 && !e && !c; if (debout) gv = Math.min(gv, 14); l = debout ? Math.min(lw, (H - 4 * hl - 5 * gv - 84) / (U.section === 'COMPOSE' ? 2.12 : 2)) : e || c ? lw : Math.min(lw, H - 2 * hl - 2 * gv - 78 * z); let reste = H - 2 * hl - 2 * gv - l; if (!e && col === 2 && reste > 130) { const d = borne(Math.min((reste - 130) / 4, hl - gv), 0, 24); gv += d; reste -= 2 * d; } X.hc = e || c || col === 1 ? 84 : borne(Math.floor(reste), 78, Math.max(190, l * 0.34)); }
  X.l = l = Math.floor(Math.max(l, 250)); X.large = col * l + (col - 1) * g; X.wo = Math.floor((X.large - 5 * (e ? 6 : 14)) / 6); if (sorte() === 'kit') X.wo = Math.floor((X.large - 4 * (e ? 6 : 14)) / 5); for (const [k, v] of Object.entries({ '--l': l, '--g': g, '--gv': gv, '--hl': hl, '--w': X.large, '--s': s, '--ht': e || c ? 34 : 44 * z })) lieu.style.setProperty(k, `${Math.floor(v)}px`); lieu.style.setProperty('--col', col); if (seul) return;
  X.q = 2 * Math.floor((l / 2 - 18) / 4); lieu.style.setProperty('--q', `${X.q}px`); const d = finesse(); for (const b of briques) { const dans = (q) => b.c.closest(q); if (b.libre) { const k = (dans('.etagere') ? s : l) / 172, [w, h] = dans('.etagere') ? [s, s / 2] : dans('.large') ? [X.large - Math.max(X.q, Math.ceil((largeurPetit('ASK TAKO') + 2) * 2.4 * z) + 8) - g, l / 2] : e ? [l, Math.round(l * 0.82)] : auSon() ? [l, l / 2] : [l, Math.round(l * 0.62)]; Object.assign(b, { w, h, k, L: w / k, H: h / k, marge: 0, l: w }); Object.assign(b.c.style, { width: `${w}px`, height: `${h}px`, borderWidth: '0' }); continue; } const L = dans('.etagere') ? s : dans('.colonne') ? X.q : dans('.quatre') ? (l - g) / 2 : l; b.marge = 2 * Math.round(L * 0.011); b.l = L - 2 * b.marge; b.c.style.borderWidth = `${b.marge / 2}px ${b.marge}px`; b.T.tailler(b.l * d); } if (auSon()) peindreOnglets(); if (e) { const b = bande.c, pose = (h) => { X.hc = h; if (b) b.style.height = `${h}px`; }; const min = bref() ? 62 : 84, m = getComputedStyle(lieu), libre = () => lieu.clientHeight - parseFloat(m.paddingTop) - parseFloat(m.paddingBottom) - $('.etabli').offsetHeight; pose(min); for (const q of briques) if (q.libre && libre() < 0) { q.h = Math.max(Math.round(l * 0.5), q.h + Math.floor(libre())); q.H = q.h / q.k; q.c.style.height = `${q.h}px`; } pose(borne(min + lieu.clientHeight - parseFloat(m.paddingTop) - parseFloat(m.paddingBottom) - $('.etabli').offsetHeight - 2, min, 230)); } Object.assign(bande, { w: X.large, h: X.hc, n: e ? 11 : X.large > 1500 ? 29 : X.large > 900 ? 22 : 15 }); tout();
}
function haut() {
  const e = etroit(), m = innerWidth < 1080, z = Z(); document.body.style.setProperty('--z', z); mot($('#titre canvas'), M.nom, { r: 2, k: e ? 1.8 : 2.2 * z }); $('#sections').replaceChildren(...SECTIONS.map((s) => { const la = s === U.section; return bouton(s, motEl(s, e ? { k: 2, n: la ? 15 : 8 } : { r: 2, k: m ? 1.8 : 2.2 * z, n: la ? 15 : 7 }), { role: 'tab', 'aria-selected': String(la), onclick: () => aller(s) }); }));
  const T = (X.lecture ??= new ToileLibre($('#lecture canvas'))); T.regler(28 * z, 28 * z, 2.4 * z); T.trait(P.joue ? [[2, 2], [9, 2], [9, 9], [2, 9], [2, 2]] : [[2, 1], [10, 5.5], [2, 10], [2, 1]], 15, { e: 1.1 }); T.finir(); mot($('#tempo canvas'), String(M.tempo), { r: 2, k: e ? 1.8 : 2.2 * z }); peindreFil();
}

/** Défaire et refaire, à l'écran comme au clavier : un seul fil pour le morceau et pour les sons, le plus récent des deux s'en va le premier. La flèche s'allume un instant ; le yo-yo ne le dit que sur l'étagère, pour ne pas couvrir l'écran qu'on règle. */
const refaits = []; let quandDefait = 0;
const peutDefaire = () => !!Mo.proposition || Mo.aDefaire() + Son.aDefaire() > 0, peutRefaire = () => refaits.length > 0 && Math.max(Mo.dernierGeste(), Son.dernierGeste()) <= quandDefait;
const cleFil = () => `${peutDefaire()}${peutRefaire()}${Z()}${X.filVif && maintenant() < X.filVif[1] ? X.filVif[0] : 0}`;
function apresFil(sens, quoi, morceau) { M = Mo.M; U.vue = {}; U.note = null; if (morceau) { haut(); batir(); } else { dessinerPistes(); if (auSon()) refaire(); } tout(); X.filVif = [sens, maintenant() + 0.35]; peindreFil(); if ($('.etagere')) annoncer('yoyo', { sens, quoi: String(quoi ?? '') }, 0.9); }
function annulerGeste() {
  if (Mo.proposition) { Mo.revenir(); return apresFil(-1, 'IDEA', true); } let quoi; const m = Mo.aDefaire() && Mo.quand() >= Son.quand();
  if (m) { quoi = Mo.defaire(); refaits.push('M'); } else { const q = Son.defaire(); if (!q) return; quoi = q.nom; refaits.push('S'); }
  quandDefait = performance.now(); apresFil(-1, quoi, m);
}
function retablirGeste() { if (!peutRefaire()) { refaits.length = 0; Mo.oublier(); Son.oublier(); return; } const m = refaits.pop() === 'M', quoi = m ? Mo.refaire() : Son.refaire()?.nom; apresFil(1, quoi, m); }
/** Les deux flèches, à côté de la lecture : celle qui défait s'éteint quand il n'y a rien à défaire, celle qui refait ne paraît que s'il y a à refaire. */
function peindreFil() {
  const z = Z(), a = peutDefaire(), r = peutRefaire(), vif = X.filVif && maintenant() < X.filVif[1] ? X.filVif[0] : 0; X.fil = cleFil();
  for (const [id, s, n] of [['#defaire', 1, a ? 12 : 4], ['#retablir', -1, 12]]) { const b = $(id), T = (b.toile ??= new ToileLibre(b.firstChild)), x = (u) => (s > 0 ? u : 13 - u), o = { e: vif === -s ? 1.7 : 1.1 }, g = vif === -s ? 15 : n; T.regler(26 * z, 26 * z, 2 * z); T.trait([[x(4.6), 1.8], [x(2), 4.2], [x(4.6), 6.6]], g, o); T.trait([[x(2), 4.2], ...arc(7.6, 7.2, 3, 3, 0, 0.5).map(([u, v]) => [x(u), v]), [x(4.2), 10.2]], g, o); T.finir(); }
  $('#retablir').classList.toggle('rien', !r);
}

// --- L'image : ce qui a changé, et rien d'autre ---------------------------------------------------------------------------------------
let aFaire = false, plusTard = 0, jouait = false; const tout = () => { aFaire = true; for (const b of briques) b.sale = true; };
function battre() {
  requestAnimationFrame(battre); if (P.joue) { P.p = (maintenant() - P.t0) * (M.tempo / 15); const q = M.parties[M.ici]; if (P.p >= q.mesures * 16) { if (!U.boucle && M.ici + 1 < M.parties.length) M.ici++; P.t0 = maintenant(); P.p = 0; } const mes = Math.floor(P.p / 16); if (mes !== P.mes) { P.mes = mes; if (mes > 0 && mes % 4 === 0) { U.scene = U.suite; U.suite = (U.suite + 1) % 8; dessinerBande(); tout(); } } MUSIQUE.lire({ bat: true, niveaux: [0.2, 0.25, 0.15, 0.2, 0.3, 0.2, 0.18, 0.22], rythme: Mo.kit().coups.map((c) => c.slice(0, 16)) }); } else MUSIQUE.lire({ bat: false });
  const moment = U.moment && maintenant() < U.moment.fin + 0.1, elle = jeuEnCours(); for (const b of briques) { if (!(b.sale || P.joue || moment || b.vivante())) { if (b.vivait) b.vivait = false; else continue; } else b.vivait = !b.sale || b.vivante(); b.sale = false; try { b.dessiner(); } catch (x) { if (!b.dit) console.error(b.f, x); b.dit = true; } }
  if (X.fil !== cleFil()) peindreFil();
  if (elle || jouait) X.pistes?.[M.voix]?.image?.(); if (jouait && !elle && auSon()) peindreOnglets(); jouait = elle; if (aFaire) { aFaire = false; dessinerBande(); if (auSon()) { clearTimeout(plusTard); plusTard = setTimeout(() => { if (!auSon()) return; peindreOnglets(); if (!U.compare && X.entete !== `${piste().titre}${Son.changeTout(piste())}`) entete(); }, 90); } }
}
await Promise.all([...new Set([...Son.INSTRUMENTS.map((x) => x.joue), ...FX, ...Object.values(ETAPES).flat().flatMap((e) => e.f), ...Object.values(PAGES).flat().flatMap(ecransDe).map(([f]) => f), ...VUES, ...ANNONCES, ...Object.keys(VERBES), 'bocal', ...['intro', 'verse', 'build', 'drop', 'break', 'rise', 'peak', 'outro'].map((n) => `carton-${n}`)])].filter((n) => !['joue', 'charge', 'effet', 'chant', 'accord', 'air', 'verbes', 'boulier', 'vue', 'echo-retour', 'reverbe-retour'].includes(n)).map(charger)); DESSINS['echo-retour'] = DESSINS.ricochets; DESSINS['reverbe-retour'] = DESSINS.cathedrale; apprendre();
$('#lecture').onclick = jouerMorceau; $('#defaire').onclick = annulerGeste; $('#retablir').onclick = retablirGeste; $('#titre').onclick = () => ouvrir('carte'); haut(); dessinerPistes(); batir(); battre(); document.body.classList.add('pret'); if (!/[?&]n=/.test(location.search)) annoncer('allume-reveil', {}, 2.6); let quand = 0; addEventListener('resize', () => { clearTimeout(quand); quand = setTimeout(() => { haut(); peindrePistes(); batir(); }, 80); });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) { if (e.key.toLowerCase() !== 'z') return; e.preventDefault(); if (e.shiftKey) retablirGeste(); else annulerGeste(); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jouerMorceau(); } else if (e.code === 'Escape' && U.choix) ouvrir(U.choix); else if (/^Digit[1-8]$/.test(e.code)) { if (Son.PISTES[+e.code.at(-1) - 1]) choisir(+e.code.at(-1) - 1); } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); const i = borne(M.voix + (e.code === 'ArrowUp' ? -1 : 1), 0, Son.PISTES.length - 1); if (i !== M.voix) choisir(i); } else if (auSon() && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) { const l = etapes(), i = l.indexOf(etape()) + (e.code === 'ArrowRight' ? 1 : -1); if (l[i]) { U.etape[sorte()] = l[i].id; U.choix = null; peindreOnglets(); refaire(); } }
});
Object.assign(window, { U, Son, Mo, ouvrir, choisirNote, ajouterPiste, voirPage: (s, id, i, o = {}) => { if (i !== undefined) M.voix = i; Object.assign(U, { choix: null }, o); if (id) U.etape[sorte()] = id; U.section = s; haut(); dessinerPistes(); batir(); }, briques: () => briques, valeurs, joue: () => P.joue });
