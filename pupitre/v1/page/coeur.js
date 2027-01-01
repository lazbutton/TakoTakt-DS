'use strict';
// Le Pupitre V1, sans la page : ce qu'on règle, ce que montre l'écran, ce que joue le synthé. Les gestes sont dans gestes.js.
// Quatre molettes sous l'écran (0 à 3) ; la cinquième, à sa gauche, est la molette Tako (4).
const { borne, hasard, mel } = M.toile, { secondes, pas, note, frappe, PISTES, SCENES, FUTS } = M.musique, { MODES, VUES, CARTONS, PIEUVRE, CHAINE, PORTE, SOURIS, SAMPLE } = M.pages;
const TAKO = 4, COMPO = 0, SOUND = 1, MIX = 2, LIVE = 3, MESURE = secondes(16), KIT = 4, TOUTES_VUES = VUES.flatMap((v, i) => [PIEUVRE.vues[i], v]).filter(Boolean);
const copie = (x) => JSON.parse(JSON.stringify(x)), boucler = (x, n) => ((x % n) + n) % n, RIEN = { nom: '' };
/** Ce qui part de son début quand on le montre ; le reste suit la musique. */
const UNE_FOIS = new Set([...CARTONS, ...M.pages.MOMENTS, ...PIEUVRE.cartons, ...PIEUVRE.annonces, ...PIEUVRE.veilles, ...PIEUVRE.allumages, 'pieuvre']);
const JOUE = { CHORDS: 'joue-piano', BASS: 'joue-contrebasse', ARP: 'joue-harpe', MELODY: 'joue-trompette', DRUMS: 'joue-batterie' };
const CARTON = Object.fromEntries(SCENES.map(({ nom }) => [nom, PIEUVRE.cartons.filter((f) => M[f].FICHE.repos.nom === nom)]));

// --- Les sons : les soixante-cinq de la DS, sous un nom court pour l'écran ---------------------------------------------------
const rangDuSon = (nom) => SONS.findIndex((p) => p[0] === nom), rangs = (l) => l.map(rangDuSon).filter((i) => i >= 0), suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const COURTS = { 'Pad chaud': 'WARM', 'Super scie': 'SUPER', 'Piano élec.': 'E-PIANO', Verre: 'GLASS', 'Basse ronde': 'ROUND', 'Basse acide': 'ACID', 'Basse FM': 'FM', 'Basse sync': 'SYNC', 'Basse boom': 'BOOM', 'Basse tenue': 'HOLD', 'Stab doux': 'STAB', 'Stab large': 'WIDE', 'Stab quinte': 'FIFTH', Cloche: 'BELL', 'Lead chant': 'SING', 'Lead carré': 'SQUARE', 'Sync lead': 'SYNC', 'Lead FM': 'FM LEAD', Thérémine: 'THEREMIN', Violon: 'VIOLIN', Voix: 'VOICE', Flûte: 'FLUTE', Clavinet: 'CLAV', 'Pad large': 'LARGE', 'Pad pulsé': 'PULSE', 'Pad octave': 'OCTAVE' };
const nomCourt = (i) => COURTS[SONS[i][0]] ?? SONS[i][0];
const FAMILLES = [suite(0, 10), suite(11, 21), suite(22, 33), rangs(['Lead carré', 'Lead chant', 'Sync lead', 'Lead FM', 'Cuivres', 'Flûte', 'Orgue', 'Accordéon', 'Thérémine', 'Violon', 'Clarinette', '8 bits']), suite(47, 52), suite(53, 59), rangs(['Laser', 'Souffle', 'Vagues', 'Oiseau', 'Robot']), rangs(['Brume', 'Aube', 'Pad pulsé', 'Souffle', 'Vagues']), rangs(['Chœur', 'Voix', 'Lead chant', 'Robot'])];
const KITS = M.verres.FICHE.repos.kits, NOM_EFFET = (s) => M.lampions.FICHE.molettes[1].choix[s];

// --- Quelle molette mène quel réglage du synthé --------------------------------------------------------------------------------
const lin = (id, k = 1.27) => [(p) => Math.round(p[id] / k), (p, x) => { p[id] = Math.round(borne(x * k, 0, 127)); }], ms = (...ids) => [(p) => (p[ids[0]] ? +(10 ** ((p[ids[0]] / 127) * 4)).toPrecision(3) : 0), (p, x) => { for (const id of ids) p[id] = x <= 1 ? 0 : Math.round((127 * Math.log10(x)) / 4); }];
const franc = (id) => [(p) => p[id], (p, x) => { p[id] = x; }], onde = (id) => [(p) => p[id], (p, x) => { p[id] = x > 4 ? 0 : x; }], UNISSON = [[(p) => p[36] + 1, (p, x) => { p[36] = Math.min(3, x - 1); }], lin(37, 2.54), lin(35)], FRANCS_DU_SON = [0, 1, 2, 7, 8, 24, 32, 36];
const LIENS = {
  iris: [lin(9), lin(10), lin(14), lin(15)], diapason: [lin(26, 0.7), [(p) => Math.round(p[21] / 1.27), (p, x) => { p[21] = p[17] = Math.round(x * 1.27); }], lin(38), lin(31)],
  spirographe0: [onde(0), ...UNISSON], spirographe1: [onde(1), ...UNISSON], kaleidoscope0: [null, lin(5)], kaleidoscope1: [null, lin(5)],
  boulier0: [null, null, [(p) => 100 - Math.round(p[4] / 1.27), (p, x) => { p[4] = Math.round(127 - x * 1.27); }], franc(32)], boulier1: [[(p) => p[2] - 24, (p, x) => { p[2] = borne(Math.round(x) + 24, 0, 48); }], [(p) => Math.round((p[3] - 64) / 1.26), (p, x) => { p[3] = Math.round(borne(64 + x * 1.26, 0, 127)); }], lin(4), franc(32)], boulier2: [null, null, null, franc(32)],
  montagnes0: [ms(20), ms(21, 17), lin(22), ms(23, 19)], montagnes1: [ms(16), ms(17), lin(18), ms(19)], patineur: [franc(7), ms(6), lin(13), null],
};
/** Les réglages sur un fil que ce synthé-ci sait jouer : ceux des filtres de la DS. Les autres se règlent sans s'entendre ici. */
const TYPES_DS = [0, 0, 2, 1, 1, 0, 1, 0, 1, 2, 1], RELIES = { 'filtre1.type': [null, (p, x) => { p[8] = TYPES_DS[x]; }], 'filtre1.env': [(p) => Math.round((p[11] - 64) * 1.14), (p, x) => { p[11] = Math.round(borne(64 + x / 1.14, 0, 127)); }], 'filtre1.suivi': lin(12), 'melange.fm': lin(33) };
/** Les fûts : TUNE TONE DRIVE NOISE (`g`), SNAP DECAY WIDTH SPACE (`r`), son kit, son niveau, son panoramique, son sample ; le neuvième est le kit entier. */
const futNeuf = () => ({ g: [0, 50, 50, 40], r: [40, 50, 60, 35], k: null, db: 0, pan: 0, s: [0, 100, 0, 100] });

// --- Le document : tout ce que « annuler » sait rendre -----------------------------------------------------------------------------
const chaine = (...l) => Array.from({ length: 8 }, (_, i) => (l[i] ? { s: l[i][0], v: l[i][1], a: 1 } : null)), cinq = (f) => [0, 1, 2, 3, 4].map(f);
function documentNeuf() {
  const sons = rangs(['Stab doux', 'Basse acide', 'Pluck', 'Flûte']), gardes = [['Pad chaud', 'Super scie', 'Piano élec.', 'Verre'], ['Basse ronde', 'Basse sync', 'Wobble', 'Basse FM'], ['Marimba', 'Clavinet', 'Cloche', '8 bits'], ['Lead chant', 'Thérémine', 'Violon', 'Voix']];
  return {
    sons, noms: sons.map(nomCourt), patches: sons.map((i) => [...SONS[i][1]]), poids: [0, 1, 2, 3].map(() => [0, 0, 0, 0]), gardes: gardes.map((l) => l.map((n) => ({ nom: nomCourt(rangDuSon(n)), p: [...SONS[rangDuSon(n)][1]] }))), familles: [null, null, null, null], varies: [0, 0, 0, 0],
    chaines: [chaine([4, [1, 0.6, 55, 60]], [3, [2, 70, 2.4, 35]]), chaine([12, [0, 12, 10, 40]], [1, [214, 35, 0, 0]]), chaine([1, [321, 45, 10, 40]]), chaine([1, [428, 40, 0, 35]], [3, [2, 80, 2, 30]]), chaine([9, [-8, 3, 12, 2]])],
    bouge: cinq(() => ({})), ecrits: cinq(() => ({})), lfo: cinq(() => [[0, 5], [1, 3]]), oscs: cinq(() => [0, 1, 2].map((o) => ({ spirographe: [o === 2 ? 3 : 0, 1, 0, 0], boulier: [0, 0, o === 2 ? 0 : 100, 0], kaleidoscope: [0, 50, 0, 0] }))), tous: [0, 0, 0, 0, 0, 0, 0, 0], reglages: {},
    kit: 0, futs: Array.from({ length: 9 }, futNeuf), motifs: motifsNeufs(), lettres: [0, 0, 0, 0, 0], idees: cinq(() => ({ n: 0, v: [5, 16, 50], moi: null })), suite: [[6, 4, 0, 0, 0, 4], [2, 3, 0, 0, 0, 4], [9, 0, 0, 0, 0, 4], [4, 0, 0, 0, 0, 4]], septiemes: 0, gamme: 1,
    volumes: [-5, -5, -4, -6, 0], panos: [0, 0, -30, 25, 0], larges: cinq(() => 100), envois: cinq(() => [0, 0]), coupees: cinq(() => 0), jouent: [...SCENES[3].jouent], seul: 0, bras: 8, general: 0, eq: cinq(() => [0, 0, 0, 0]), pompe: cinq(() => [0, 0, 30, 210]), retours: [[321, 45, 10, 100], [2, 60, 2.4, 100], [-18, 1, 10, 0]], sortie: [0, -0.3, -8, -8], retoursCoupes: [0, 0],
    tempo: 140, swing: 50, ton: 6, scene: 3, roue: [4, 0, 16, 20], mobile: [0, 0, 0, 0], ruban: [0, 0, 0, 0], ruban2: [0, 0, 0, 0], relance: 0, ordre: copie(M.gue.FICHE.repos.ordre), place: 1, titre: 'Octopus 2', epingles: Array(8).fill(null), souris: [null, null, null, null], valeurs: {},
  };
}
let D = documentNeuf();
/** Le document d'où l'on est parti : ce que rend un clic. */
let REPERES = copie(D);
const S = {
  ligne: SOUND, avantLui: LIVE, page: MODES.map((m) => ({ i: m.pages[0].nom, k: (m.kit ?? m.pages)[0].nom })), etage: 0, piste: 1, fut: -1, osc: 0, lfo: 0, pas: 1, accord: 0, place: 0, vue: 0, fil: null,
  joue: true, rec: false, temps: 0, depuis: 0, demande: null, lettres: {}, actif: -1, lache: 0, touche: -1e9, tako: false, commandes: false, choisitPiste: 0, annonce: null, debut: 0, libre: null, avant: false, enfonce: {}, tenues: {}, autre: {}, defaire: [], refaire: [], dernier: null, yoyo: 0, drapeau: null, tire: false, seulTenu: -1, prise: null, tape: [], clic: null, sourisSuivante: 0, sourisVue: -9, jouer: null,
  vie: 0, allume: null, arret: 0, veille: null, tour: 0, coup: 0, ideeVue: -9,
};
S.page[SOUND] = { i: 'TONE', k: 'TONE' };
let MAINTENANT = 0; const maintenant = () => MAINTENANT;
const estKit = (i = S.piste) => !!PISTES[i].kit, TON = () => (D.ton > 11 ? 0 : D.ton - 6), nomDuBras = (i = S.piste, f = S.fut) => (i === KIT && f >= 0 ? FUTS[f] : PISTES[i].nom);

// --- Où l'on est ------------------------------------------------------------------------------------------------------------------------
/** Ce qu'il faut pour relire un réglage plus tard, d'où qu'on soit : la piste, le fût, l'oscillateur… */
const CADRE = ['piste', 'fut', 'osc', 'lfo', 'pas', 'accord', 'place'], cadre = () => Object.fromEntries(CADRE.map((k) => [k, S[k]]));
function dans(c, f) { const la = CADRE.map((k) => S[k]); for (const k of CADRE) if (c[k] !== undefined) S[k] = c[k]; try { return f(); } finally { CADRE.forEach((k, i) => { S[k] = la[i]; }); } }
/** Lire dans un autre document : celui d'où l'on est parti, ou celui qui bouge. */
function avec(doc, f) { const la = D; D = doc; try { return f(); } finally { D = la; } }
const cote = (l = S.ligne) => (MODES[l].kit && estKit() ? 'k' : 'i');
/** Les écrans d'un lieu, pour la piste choisie. */
function famillesDe(l = S.ligne) { const m = MODES[l], L = estKit() && m.kit ? m.kit : m.pages; return l === SOUND && D.souris.some(Boolean) ? [...L, SOURIS] : L; }
function rang(l = S.ligne) { const r = famillesDe(l).findIndex((q) => q.nom === S.page[l][cote(l)]); return Math.max(0, r); }
function allerA(r, l = S.ligne) { S.page[l][cote(l)] = famillesDe(l)[r].nom; S.etage = 0; }
/** Un écran et ce qu'il y a derrière ; derrière la guirlande, l'effet de la place choisie. */
function etagesDe(q = famillesDe()[rang()]) {
  let L = [q, ...(q.derriere ?? [])]; if (q.nom === 'OSC') L = L.filter((p) => p.f !== 'kaleidoscope' || lire({ f: 'spirographe' })[0] === 5);
  const c = q.nom === 'FX' && D.chaines[S.piste][S.place]; if (c) L.splice(1, 0, { nom: NOM_EFFET(c.s), f: CHAINE[c.s].f, place: S.place, s: c.s }, { nom: `${NOM_EFFET(c.s)} 2`, f: 'fils', ids: CHAINE[c.s].suite, place: S.place, s: c.s }); return L;
}
/** L'écran d'ici. */
function ici() { if (S.libre) return S.libre; const L = etagesDe(), p = L[Math.min(S.etage, L.length - 1)]; return p.vue ? { ...p, f: TOUTES_VUES[S.vue] } : p; }
/** Un réglage d'effet dont on se souvient : son effet est-il encore à sa place ? Un autre y a peut-être été posé. */
const encoreLa = (e) => e.p.place === undefined || D.chaines[e.piste][e.p.place]?.s === e.p.s;
/** Les réglages venus d'ailleurs qu'un écran montre : les tiens (MINE), ou ceux de la souris (MOUSE). */
const renvois = (p) => (p.mine !== undefined ? D.epingles.slice(p.mine, p.mine + 4) : p.souris ? D.souris : null)?.map((e) => (e && encoreLa(e) ? e : null)) ?? null;
function ficheDe(p) {
  const R = renvois(p); if (R) return { titre: p.nom, molettes: R.map((e) => (e ? dans(e, () => ficheDe(e.p).molettes[e.k]) : RIEN)) };
  if (p.ids) return { titre: p.nom, molettes: p.ids.map((id) => REGLAGES[id] ?? RIEN) }; const q = p.place !== undefined && CHAINE[D.chaines[S.piste][p.place]?.s]; if (q?.titre) return { titre: q.titre, molettes: q.porte.map((id) => REGLAGES[id] ?? RIEN) }; const F = M[p.f].FICHE; if (p.f === 'bougies' || p.f === 'variations') return { ...F, molettes: F.molettes.map((m, k) => { const q = PISTES[(p.de ?? 0) + k]; return q ? { ...m, nom: q.nom, fil: p.f === 'bougies' ? 'LEVEL' : 'LETTER' } : RIEN; }) }; return p.f === 'verres' ? { ...F, molettes: [{ ...F.molettes[0], mini: -1 }, ...F.molettes.slice(1)] } : F;
}
/** Le nom d'un réglage, le même d'où qu'on le regarde : pour ses mouvements, ses repères, sa place parmi les tiens. */
function cleDe(p, k) {
  const R = renvois(p); if (R) return R[k] ? dans(R[k], () => cleDe(R[k].p, R[k].k)) : ''; if (p.ids) return `${p.ids[k]}|${p.place ?? ''}${porteeDe(p.ids[k])}`; if (p.tous !== undefined) return `tous|${p.tous + k}`;
  const ou = { spirographe: S.osc, boulier: S.osc, kaleidoscope: S.osc, montagnes: p.env ?? 0, bateau: S.lfo, goutte: S.fut, ronds: S.fut, verres: S.fut, ciseaux: S.fut, oiseaux: S.pas, nid: S.pas, vague: `${S.fut}-${S.pas}`, flute: S.accord, bougies: p.de, variations: p.de }[p.f]; return `${p.f}|${p.place ?? ou ?? ''}|${k}`;
}

// --- Les motifs, les accords ------------------------------------------------------------------------------------------------------------
const motifDe = (i = S.piste) => D.motifs[i][D.lettres[i]] ?? D.motifs[i][0];
/** La note du pas choisi, ou sa case dans un kit ; `cree` : la poser s'il n'y en a pas. */
function notePosee(i = S.piste) { const m = motifDe(i); if (!m.rythme) return m.notes.find((q) => Math.floor(q.p) === S.pas - 1); const f = Math.max(0, S.fut); return m.rythme[f][S.pas - 1] === '.' ? undefined : (m.cases[`${f}-${S.pas - 1}`] ??= {}); }
const accords = () => D.suite.map((a) => ({ notes: notesDeLAccord(a, D.septiemes), pas: a[5] * 4 }));
/** Ce que joue un bras, tout compris : son arpège s'il en a un. */
function joueDe(i) { const m = motifDe(i); if (!m.arp) return m; return { ...m, ...arpeger(m.arp, accords()) }; }
const changerMotif = (i, f) => { const l = D.lettres[i]; D.motifs[i][l] = { ...D.motifs[i][l] }; f(D.motifs[i][l]); };

// --- Lire et écrire un réglage --------------------------------------------------------------------------------------------------------
const pese = (i) => D.poids[i]?.some((x) => x > 0);
/** Quatre sons et celui d'où l'on part, chacun pour sa part. Un choix ne se mélange pas : c'est celui qui pèse le plus. */
function melange(i) {
  const base = D.patches[i]; if (!pese(i)) return base; const w = D.poids[i], s = Math.max(100, w.reduce((a, b) => a + b, 0)), P = w.map((x) => x / s), moi = 1 - P.reduce((a, b) => a + b, 0), fort = Math.max(moi, ...P), qui = moi === fort ? base : D.gardes[i][P.indexOf(fort)].p;
  return base.map((x, id) => (FRANCS_DU_SON.includes(id) ? qui[id] : Math.round(x * moi + P.reduce((a, k, j) => a + k * D.gardes[i][j].p[id], 0))));
}
/** Un réglage qu'on touche ailleurs fait du mélange le nouveau son. */
function engager(i) { if (i < 4 && pese(i)) { D.patches[i] = [...melange(i)]; D.poids[i] = [0, 0, 0, 0]; } }
const liensDe = (p) => (S.piste === KIT ? undefined : LIENS[p.f] ?? LIENS[`${p.f}${p.f === 'montagnes' ? p.env ?? 0 : S.osc}`]), leFut = () => D.futs[S.fut < 0 ? 8 : S.fut], ideeDe = (i = S.piste) => D.idees[i];
/** Les fils d'une piste : ce qu'un LFO, une enveloppe… y fait bouger. Les dix cibles que leurs dessins savent nommer. */
const CIBLES = () => { const i = S.piste, c = { piste: i, fut: -1, osc: 1 }; return [[{ f: 'iris' }, 0], [{ f: 'iris' }, 1], [{ f: 'boulier' }, 1], [{ f: 'kaleidoscope' }, 1], [{ f: 'bougies', de: i < 4 ? 0 : 4 }, i % 4], [{ f: 'phare' }, 0], [{ f: 'diapason' }, 2], [{ f: 'iris' }, 2], [{ f: 'diapason' }, 1], [{ f: 'iris' }, 3]].map(([p, k], n) => ({ p, k, ...c, nom: M.marionnette.FICHE.molettes[1].choix[n] })); };
const cleDeCible = (c) => dans(c, () => cleDe(c.p, c.k)), rangDeCible = (cle) => CIBLES().findIndex((c) => cleDeCible(c) === cle), filDuLfo = () => Object.keys(D.bouge[S.piste]).find((c) => D.bouge[S.piste][c].de === S.lfo), filChoisi = () => { const B = D.bouge[S.piste]; return B[S.fil] ? S.fil : Object.keys(B).at(-1); };
/** Un fil change de cible : son ancien réglage redevient calme. */
function viser(vieux, n, defaut) { const B = D.bouge[S.piste], c = CIBLES()[n], cle = cleDeCible(c), q = B[vieux] ?? defaut; delete B[vieux]; B[cle] = { ...q, nom: c.nom, ref: { p: c.p, k: c.k, ...cadreDe(c) } }; S.fil = cle; }
const cadreDe = (c) => Object.fromEntries(CADRE.filter((k) => c[k] !== undefined).map((k) => [k, c[k]]));
/** À qui est un réglage sur un fil : au morceau, à l'accord, à la note, au fût, ou à la piste. */
function porteeDe(id) { const m = id.split('.')[0]; return m === 'morceau' || m === 'general' || m === 'sonotheque' || m === 'importer' ? '' : m === 'accord' ? `a${S.accord}` : m === 'pas' ? `p${S.pas}` : m === 'frappe' ? `f${S.fut}-${S.pas}` : m.startsWith('fut') ? `${S.piste}.${S.fut}` : m === 'scene' ? `s${D.scene}` : String(S.piste); }
const DU_PAS = { 'pas.condition': 'q', 'pas.part': 'w', 'pas.elan': 'e', 'frappe.condition': 'q', 'frappe.elan': 'e' }, DU_MOTIF = { 'motif.transposition': 'tr', 'motif.egrenage': 'strum', 'motif.humain': 'humain', 'motif.swing': 'swing' }, DE_L_ACCORD = { 'accord.voicing': 3, 'accord.octave': 4, 'accord.duree': 5 };
function lireReglage(id, place) {
  const i = S.piste, r = REGLAGES[id]; if (!r) return 0; if (place !== undefined) return D.chaines[i][place]?.suite?.[id] ?? r.repos;
  if (DU_PAS[id]) return notePosee()?.[DU_PAS[id]] ?? RESTE[DU_PAS[id]]; if (DU_MOTIF[id]) return motifDe()[DU_MOTIF[id]]; if (DE_L_ACCORD[id]) return D.suite[S.accord][DE_L_ACCORD[id]]; if (id === 'motif.depart') return D.lettres[i]; if (id === 'morceau.septiemes') return D.septiemes;
  if (RELIES[id]?.[0] && i < 4) return RELIES[id][0](melange(i)); return D.reglages[`${id}|${porteeDe(id)}`] ?? r.repos;
}
function ecrireReglage(id, x, place) {
  const i = S.piste; if (place !== undefined) { const c = D.chaines[i][place]; if (c) (c.suite ??= {})[id] = x; return; }
  if (DU_PAS[id]) { const q = notePosee(); if (q) q[DU_PAS[id]] = x; return; } if (DU_MOTIF[id]) { changerMotif(i, (m) => { m[DU_MOTIF[id]] = x; }); return; } if (DE_L_ACCORD[id]) { D.suite[S.accord][DE_L_ACCORD[id]] = x; return; } if (id === 'morceau.septiemes') { D.septiemes = x; return; }
  // une lettre qui n'est pas encore écrite commence par une copie de celle d'où l'on vient
  if (id === 'motif.depart') { if (!D.motifs[i][x]) { D.motifs[i][x] = copie(motifDe()); S.copiee = LETTRES[x]; } D.lettres[i] = x; return; }
  if (RELIES[id] && i < 4) { engager(i); D.patches[i] = [...D.patches[i]]; RELIES[id][1](D.patches[i], x); } D.reglages[`${id}|${porteeDe(id)}`] = x;
}
/** Le réglage que chaque molette de KNOBS mène dans le kit : [l'écran, sa molette]. */
const AU_KIT = [['goutte', 1], null, ['goutte', 2], ['goutte', 3], null, ['ronds', 1], ['ronds', 2], ['ronds', 3]], DES_BRAS = (k) => (k < 4 ? ['iris', k] : ['diapason', k - 4]);
/** La molette qui dose un effet, dans sa propre fiche. */
const doseDe = (s) => { const c = CHAINE[s]; return c.titre ? REGLAGES[c.porte[c.dose]] : M[c.f].FICHE.molettes[c.dose]; };
const LIRE = {
  mime: (p, i) => [...(D.poids[i] ?? [0, 0, 0, 0])],
  lampions: (p, i) => { const c = D.chaines[i][S.place]; if (!c) return [S.place + 1, 0, 0, 0]; const { part } = CHAINE[c.s]; return [S.place + 1, c.s, Math.round(partDe(doseDe(c.s), c.v[CHAINE[c.s].dose]) * 100), part === undefined ? 100 : Math.round(c.v[part])]; },
  ciel: (p, i) => { const n = D.sons[i] ?? 0, k = Math.max(0, FAMILLES.findIndex((l) => l.includes(n))), fam = D.familles[i] ?? k; return [fam, Math.max(0, FAMILLES[fam].indexOf(n)), D.varies[i] ?? 0, D.volumes[i]]; },
  marionnette: () => { const cle = filChoisi(), q = D.bouge[S.piste][cle]; return q ? [q.de, Math.max(0, rangDeCible(cle)), q.dose, q.courbe] : [0, 0, 0, 0]; },
  bateau: (p, i) => { const cle = filDuLfo(), q = D.bouge[i][cle]; return [...D.lfo[i][S.lfo], q ? Math.max(0, q.dose) : 0, borne(rangDeCible(cle), 0, 7)]; },
  spirographe: (p, i) => lireOsc('spirographe', i), boulier: (p, i) => lireOsc('boulier', i), kaleidoscope: (p, i) => lireOsc('kaleidoscope', i),
  goutte: () => [...leFut().g], ronds: () => [...leFut().r], ciseaux: () => [...leFut().s], verres: () => (S.fut < 0 ? [-1, D.kit, D.volumes[KIT], D.panos[KIT]] : [S.fut, leFut().k ?? D.kit, leFut().db, leFut().pan]),
  'bras-pistes': (p, i) => [i, D.volumes[i], D.seul, D.bras], 'bras-mixage': (p, i) => [i, D.volumes[i], D.panos[i], D.general], bougies: (p) => [0, 1, 2, 3].map((k) => D.volumes[(p.de ?? 0) + k] ?? 0), phare: (p, i) => [D.panos[i], D.larges[i], ...D.envois[i]], plafond: () => [...D.sortie],
  variations: (p) => [0, 1, 2, 3].map((k) => S.lettres[p.de + k]?.x ?? D.lettres[p.de + k] ?? 0), roue: () => [...D.roue], mobile: () => [...D.mobile], ruban: () => [...D.ruban], ruban2: () => [...D.ruban2], 'bras-relance': () => [D.relance || 1, 0, 0, 0],
  parapluie: () => { const m = motifDe(KIT); return [m.energie, m.relance, D.futs[8].g[0], D.futs[8].r[1]]; }, metronome: () => [D.tempo, D.swing, D.ton, D.gamme],
  oiseaux: () => { const q = notePosee(), m = motifDe(); return [S.pas, (q ?? m.notes.findLast?.((n) => n.p < S.pas) ?? m.notes[0] ?? { n: 60 }).n + TON(), q ? q.l : 1, q ? Math.round(q.f * 127) : 100]; },
  vague: () => { const f = Math.max(0, S.fut), m = motifDe(), c = m.rythme[f][S.pas - 1]; const q = m.cases[`${f}-${S.pas - 1}`]; return [S.pas, f, c === '.' ? 100 : q?.v ?? Math.round((+c / 9) * 127), q?.r ?? 1]; },
  nid: () => { const q = notePosee() ?? {}; return [q.c ?? 100, q.r ?? 1, q.d ?? 0, q.g ?? 0]; }, escargot: () => { const m = motifDe(); return [m.long, m.vite, m.swing, m.octave]; },
  flute: () => { const a = D.suite[S.accord] ?? D.suite[0]; return [S.accord + 1, boucler(a[0] + TON(), 12), a[1], a[2]]; }, grenouille: () => { const a = motifDe().arp ?? { ordre: 2, octaves: 1, vit: 1, humain: 0 }; return [a.ordre, a.octaves, a.vit, a.humain]; }, idee: () => [ideeDe().n, ...ideeDe().v],
  gue: () => { const o = D.ordre[D.place - 1] ?? [0, 1, 8]; return [D.place, ...o]; },
};
function lireOsc(f, i) { const v = [...D.oscs[i][S.osc][f]]; if (i < 4) { const q = melange(i), choisi = v[0]; liensDe({ f })?.forEach((l, k) => { if (l) v[k] = l[0](q); }); if (f === 'spirographe' && choisi === 5) v[0] = 5; } return v; }
/** Les valeurs d'un écran, sans ce qui les fait bouger. */
function lire(p) {
  const i = S.piste, R = renvois(p); if (R) return R.map((e) => (e ? dans(e, () => lire(e.p)[e.k]) : 0)); if (p.ids) return p.ids.map((id) => lireReglage(id, p.place)); if (p.place !== undefined) return [...(D.chaines[i][p.place]?.v ?? M[p.f].FICHE.repos.v)];
  if (p.tous !== undefined) return [0, 1, 2, 3].map((k) => { const [f, j] = DES_BRAS(p.tous + k), x = [0, 1, 2, 3].reduce((s, b) => s + dans({ piste: b }, () => lire({ f })[j]), 0) / 4; return Math.round(borne(x + D.tous[p.tous + k], 0, 100)); });
  if (p.retour !== undefined) return [...D.retours[p.retour]]; if (p.bras) return [...D[p.bras][i]]; if (LIRE[p.f]) return LIRE[p.f](p, i);
  const v = [...(D.valeurs[p.f] ?? M[p.f].FICHE.repos.v)], L = liensDe(p); if (L && i < 4) { const q = melange(i); L.forEach((l, k) => { if (l) v[k] = l[0](q); }); } return v;
}
/** Où en est une valeur sur sa course, de 0 à 1, comme la molette la parcourt. */
function partDe(m, x) { if (m.choix) return borne(x / (m.choix.length - 1 || 1)); const { de = 0, a = 100 } = m; if (de >= 0 && a - de > 200) return borne(Math.log(Math.max(x, a / 4000) / (a / 4000)) / Math.log(4000)); return borne((x - de) / (a - de)); }
function valeurDe(m, k) { if (m.choix) return Math.round(k * (m.choix.length - 1)); const { de = 0, a = 100 } = m, x = de >= 0 && a - de > 200 ? Math.max(de, (a / 4000) * 4000 ** k) : de + (a - de) * k; return Number.isInteger(de) && Number.isInteger(a) && Math.abs(a - de) < 1000 ? Math.round(x) : +x.toPrecision(3); }
const ECRIRE = {
  mime: (p, k, x, i) => { if (D.poids[i]) D.poids[i][k] = x; },
  lampions: (p, k, x, i) => {
    if (k === 0) { S.place = x - 1; return; } if (k === 1) { D.chaines[i][S.place] = x ? { s: x, v: [...(CHAINE[x].v ?? M[CHAINE[x].f].FICHE.repos.v)], a: 1 } : null; return; }
    const c = D.chaines[i][S.place]; if (!c) return; const { dose, part } = CHAINE[c.s]; if (k === 2) c.v[dose] = valeurDe(doseDe(c.s), x / 100); else if (part !== undefined) c.v[part] = x;
  },
  ciel: (p, k, x, i) => {
    if (i > 3) return; if (k === 3) { D.volumes[i] = x; return; } if (k < 2) { const fam = k === 0 ? x : LIRE.ciel(p, i)[0], l = FAMILLES[fam]; D.familles[i] = fam; prendre(i, l[k === 0 ? 0 : Math.min(x, l.length - 1)]); return; }
    D.varies[i] = x; const b = SONS[D.sons[i]][1]; D.poids[i] = [0, 0, 0, 0]; D.patches[i] = b.map((q, id) => ([5, 9, 10, 11, 14, 17, 21, 26, 27, 33, 37].includes(id) ? Math.round(borne(q + Math.sin(id * 7 + x * 3) * x * 4, 0, 127)) : q));
  },
  marionnette: (p, k, x, i) => { const cle = filChoisi(); if (k === 1) { viser(cle, x, { de: 0, dose: 50, courbe: 0 }); return; } if (!cle) { viser('', 0, { de: 0, dose: 0, courbe: 0 }); return; } D.bouge[i][cle][['de', , 'dose', 'courbe'][k]] = x; },
  bateau: (p, k, x, i) => { if (k < 2) { D.lfo[i][S.lfo][k] = x; return; } const cle = filDuLfo(); if (k === 3) viser(cle, x, { de: S.lfo, dose: 50, courbe: 0 }); else if (cle) D.bouge[i][cle].dose = x; else viser('', 0, { de: S.lfo, dose: x, courbe: 0 }); },
  goutte: (p, k, x) => { leFut().g[k] = x; }, ronds: (p, k, x) => { leFut().r[k] = x; }, ciseaux: (p, k, x) => { const s = leFut().s; s[k] = k === 0 ? Math.min(x, s[1] - 1) : k === 1 ? Math.max(x, s[0] + 1) : x; },
  verres: (p, k, x) => { if (k === 0) { S.fut = x; return; } if (S.fut < 0) { if (k === 1) D.kit = x; else D[k === 2 ? 'volumes' : 'panos'][KIT] = x; } else leFut()[['', 'k', 'db', 'pan'][k]] = x; },
  'bras-pistes': (p, k, x, i) => { if (k === 0) choisirPiste(x); else if (k === 1) D.volumes[i] = x; else D[k === 2 ? 'seul' : 'bras'] = x; }, 'bras-mixage': (p, k, x, i) => { if (k === 0) choisirPiste(x); else if (k === 3) D.general = x; else D[k === 1 ? 'volumes' : 'panos'][i] = x; },
  bougies: (p, k, x) => { const q = (p.de ?? 0) + k; if (q < PISTES.length) D.volumes[q] = x; }, phare: (p, k, x, i) => { if (k < 2) D[k ? 'larges' : 'panos'][i] = x; else D.envois[i][k - 2] = x; }, plafond: (p, k, x) => { D.sortie[k] = x; if (k > 1) D.retoursCoupes[k - 2] = 0; },
  variations: (p, k, x) => { const i = p.de + k; if (i < PISTES.length) { if (x === D.lettres[i] && D.jouent[i]) delete S.lettres[i]; else S.lettres[i] = { x, vu: maintenant() }; } },
  roue: (p, k, x) => { D.roue[k] = x; }, mobile: (p, k, x) => { D.mobile[k] = x; }, ruban: (p, k, x) => { D.ruban[k] = x; }, ruban2: (p, k, x) => { D.ruban2[k] = x; }, 'bras-relance': (p, k, x) => { D.relance = x; },
  parapluie: (p, k, x) => { if (k < 2) changerMotif(KIT, (m) => { m[k ? 'relance' : 'energie'] = x; }); else if (k === 2) D.futs[8].g[0] = x; else D.futs[8].r[1] = x; }, metronome: (p, k, x) => { D[['tempo', 'swing', 'ton', 'gamme'][k]] = x; },
  oiseaux: (p, k, x, i) => { if (k === 0) { S.pas = x; return; } sansArpege(i); const q = notePosee() ?? poserNote(i); q[['', 'n', 'l', 'f'][k]] = k === 1 ? x - TON() : k === 3 ? x / 127 : x; },
  vague: (p, k, x, i) => { if (k === 0) { S.pas = x; return; } if (k === 1) { S.fut = x; return; } const q = notePosee() ?? poserNote(i), f = Math.max(0, S.fut); if (k === 3) q.r = x; else forceDe(i, f, S.pas - 1, x); },
  nid: (p, k, x, i) => { const q = notePosee() ?? poserNote(i); q['crdg'[k]] = x; }, escargot: (p, k, x, i) => changerMotif(i, (m) => { m[['long', 'vite', 'swing', 'octave'][k]] = x; }),
  flute: (p, k, x) => { if (k === 0) { S.accord = borne(x - 1, 0, D.suite.length - 1); return; } D.suite[S.accord][k - 1] = k === 1 ? boucler(x - TON(), 12) : x; }, grenouille: (p, k, x, i) => changerMotif(i, (m) => { const [ordre, octaves, vit, humain] = LIRE.grenouille(); m.arp = { ordre, octaves, vit, humain, [['ordre', 'octaves', 'vit', 'humain'][k]]: x }; }),
  idee: (p, k, x, i) => imaginer(i, k, x), gue: (p, k, x) => { if (k === 0) { D.place = x; return; } const o = (D.ordre[D.place - 1] ??= [0, 1, 8]); o[k - 1] = x; },
};
function ecrire(p, k, x) {
  const i = S.piste, R = renvois(p); if (R) { const e = R[k]; if (e) dans(e, () => ecrire(e.p, e.k, x)); return; } if (p.ids) { ecrireReglage(p.ids[k], x, p.place); return; } if (p.place !== undefined) { const c = D.chaines[i][p.place]; if (c) c.v[k] = x; return; }
  if (p.tous !== undefined) { D.tous[p.tous + k] = borne(D.tous[p.tous + k] + x - lire(p)[k], -100, 100); return; } if (p.retour !== undefined) { D.retours[p.retour][k] = x; return; } if (p.bras) { D[p.bras][i][k] = x; return; } if (ECRIRE[p.f]) { ECRIRE[p.f](p, k, x, i); return; }
  const l = liensDe(p)?.[k]; if (D.oscs[i][0][p.f]) { D.oscs[i][S.osc][p.f][k] = x; } if (l && i < 4) { engager(i); D.patches[i] = [...D.patches[i]]; l[1](D.patches[i], x); return; } if (!D.oscs[i][0][p.f]) { const v = lire(p); v[k] = x; D.valeurs[p.f] = v; }
}
/** Prendre un son de la bibliothèque : il devient celui de la piste, et le repère d'où l'on part. */
function prendre(i, son) { D.sons[i] = son; D.noms[i] = nomCourt(son); D.patches[i] = [...SONS[son][1]]; D.poids[i] = [0, 0, 0, 0]; D.varies[i] = 0; REPERES.patches[i] = [...D.patches[i]]; REPERES.poids[i] = [0, 0, 0, 0]; REPERES.bouge[i] = {}; S.autre = {}; }
/** Poser une note au pas choisi : celle d'avant elle, à sa force. */
function poserNote(i) {
  const m = motifDe(i); if (m.rythme) { const f = Math.max(0, S.fut); forceDe(i, f, S.pas - 1, 100); return motifDe(i).cases[`${f}-${S.pas - 1}`]; }
  const q = { p: S.pas - 1, n: LIRE.oiseaux()[1] - TON(), l: 1, f: 0.79 }; changerMotif(i, (x) => { x.notes = [...x.notes, q].sort((a, b) => a.p - b.p); }); return motifDe(i).notes.find((x) => x.p === q.p);
}
function oterNote(i) { const s = S.pas - 1; changerMotif(i, (m) => { if (m.rythme) { const f = Math.max(0, S.fut); m.rythme = m.rythme.map((l, g) => (g === f ? `${l.slice(0, s)}.${l.slice(s + 1)}` : l)); m.cases = { ...m.cases }; delete m.cases[`${f}-${s}`]; } else m.notes = m.notes.filter((q) => Math.floor(q.p) !== s); }); }
function forceDe(i, f, s, x) { const c = String(borne(Math.round((x / 127) * 9), 1, 9)); changerMotif(i, (m) => { m.rythme = m.rythme.map((l, g) => (g === f ? l.slice(0, s) + c + l.slice(s + 1) : l)); m.cases = { ...m.cases, [`${f}-${s}`]: { ...m.cases[`${f}-${s}`], v: x } }; }); }
const sansArpege = (i) => { if (motifDe(i).arp) changerMotif(i, (m) => { m.arp = null; }); };
/** Une idée pour une piste : son numéro, ou ce qu'elle doit être. À zéro, le motif d'avant elle. */
function imaginer(i, k, x) {
  const q = D.idees[i]; if (q.n === 0 && !q.moi) q.moi = copie(motifDe(i)); if (k === 0) q.n = x; else { q.v[k - 1] = x; if (!q.n) q.n = 1; } const l = D.lettres[i], moi = q.moi ?? motifDe(i);
  D.motifs[i][l] = q.n ? idee(q.n, i, { coups: Math.min(q.v[0], q.v[1]), sur: q.v[1], energie: q.v[2] }, moi, { ton: 6, gamme: Math.min(D.gamme, GAMMES.length - 1), fut: i === KIT ? S.fut : -1 }) : copie(moi); if (!q.n) q.moi = null; if (k === 0) S.ideeVue = S.temps;
}
function choisirPiste(i) { S.piste = boucler(i, PISTES.length); S.fut = -1; S.place = 0; S.avant = false; S.fil = null; }

// --- Ce qui bouge tout seul -------------------------------------------------------------------------------------------------------------
const PAS_LFO = [128, 64, 32, 16, 8, 4, 2, 1, 0.5];
/** Ce que vaut une source, de −1 à 1 : deux LFO, deux enveloppes, la force, la note, deux mains, le hasard. */
function source(de, t, piste) {
  const p = pas(t); if (de < 2) { const [forme, vit] = D.lfo[piste][de], u = p / PAS_LFO[vit], w = u - Math.floor(u); return [Math.sin(w * 2 * Math.PI), w < 0.25 ? w * 4 : w < 0.75 ? 2 - w * 4 : w * 4 - 4, w < 0.5 ? 1 : -1, w * 2 - 1, 1 - w * 2, hasard(Math.floor(u), 5 + de) * 2 - 1, Math.floor(w * 5) / 2 - 1][forme]; }
  const n = note(piste, t); if (de < 4) return 2 * Math.exp(-n.age * (de === 2 ? 0.7 : 0.35)) - 1; if (de === 4) return 2 * n.f - 1; if (de === 5) return borne((n.n - 60) / 24, -1, 1); if (de === 6) return Math.sin(p / 6); if (de === 7) return Math.exp(-frappe(0, t).age * 0.5) * 2 - 1; return hasard(Math.floor(p / 2), 3) * 2 - 1;
}
/** Une valeur poussée d'un côté et de l'autre, le long de sa course. */
function pousser(m, x, { de, dose, courbe }, t, piste) { const s = source(de, t, piste), g = Math.sign(s) * Math.abs(s) ** [1, 2.2, 0.45][courbe]; return valeurDe(m, borne(partDe(m, x) + g * (dose / 100) * 0.5)); }
/** Le document tel qu'il sonne à cet instant : ce que REC a écrit dans les pas, KNOBS sur tous les bras, puis les fils. */
let vif = { t: -1, de: null, doc: null };
function vivant(t = S.temps) {
  const calme = D.tous.every((x) => !x) && D.bouge.every((b) => !Object.keys(b).length) && D.ecrits.every((b) => !Object.keys(b).length); if (calme) return D; if (vif.t === t && vif.de === D && vif.n === S.defaire.length && !S.enfonce[S.actif]) return vif.doc;
  const base = D, doc = structuredClone(D), pasDe = Math.floor(pas(t)); D = doc;
  try {
    doc.ecrits.forEach((b) => { for (const q of Object.values(b)) { if (!encoreLa(q.ref)) continue; const x = q.v[boucler(pasDe, q.v.length)]; if (x !== null) dans(q.ref, () => ecrire(q.ref.p, q.ref.k, x)); } });
    doc.tous.forEach((d, k) => { if (!d) return; const [f, j] = DES_BRAS(k); for (let i = 0; i < 4; i++) dans({ piste: i }, () => ecrire({ f }, j, borne(lire({ f })[j] + d, 0, 100))); if (AU_KIT[k]) { const [g, l] = AU_KIT[k]; dans({ piste: KIT, fut: -1 }, () => ecrire({ f: g }, l, borne(lire({ f: g })[l] + d, 0, 100))); } });
    doc.bouge.forEach((b, i) => { for (const q of Object.values(b)) if (q.dose && encoreLa(q.ref)) dans(q.ref, () => { const m = ficheDe(q.ref.p).molettes[q.ref.k]; if (m) ecrire(q.ref.p, q.ref.k, pousser(m, lire(q.ref.p)[q.ref.k], q, t, i)); }); });
  } finally { D = base; } vif = { t, de: D, n: S.defaire.length, doc }; return doc;
}
/** Les valeurs d'un écran, avec leur mouvement. */
const valeurs = (p) => (S.avant || p.tous !== undefined || p.f === 'bateau' || p.f === 'marionnette' ? lire(p) : avec(vivant(), () => lire(p)));

// --- Ce que joue le moteur ------------------------------------------------------------------------------------------------------------------
/** Qui sonne. En SOUND et en COMPO, la piste qu'on règle s'entend toujours, quelle que soit la scène. */
function quiJoue() { const seul = S.seulTenu >= 0 ? S.seulTenu : D.seul ? S.piste : -1; return PISTES.map((_, i) => +((D.jouent[i] || (S.ligne < MIX && i === S.piste) || i === seul) && (!D.coupees[i] || i === S.seulTenu) && (seul < 0 || i === seul) && i < D.bras)); }
function pourLeSon(t = S.temps) {
  const V = S.avant ? { ...D, ...Object.fromEntries(['patches', 'poids', 'chaines'].map((k) => [k, D[k].map((x, i) => (i === S.piste ? REPERES[k][i] : x))])) } : vivant(t), kit = V.futs[8];
  return avec(V, () => ({
    patches: [0, 1, 2, 3].map((i) => melange(i)), tons: [0, 1, 2, 3].map((i) => D.oscs[i][0].boulier[0] + TON()),
    futs: V.futs.slice(0, 8).map((f) => [f.k ?? D.kit, kit.g[0] + f.g[0], kit.r[1] + f.r[1] - 100, kit.g[1] + f.g[1] - 100, f.db]), bus: [Math.max(0, kit.g[2] - 50) / 50, Math.max(0, kit.r[3] - 35) / 65],
    chaines: V.chaines.map((l, i) => [...l.flatMap((c, place) => (c?.a ? [{ place, nom: CHAINE[c.s].titre ? CHAINE[c.s].titre.toLowerCase() : CHAINE[c.s].f, v: [...c.v] }] : [])), ...(D.eq[i].some(Boolean) ? [{ place: 8, nom: 'arbres', v: [...D.eq[i]] }] : []), ...(D.pompe[i][1] ? [{ place: 9, nom: 'accordeon', v: [...D.pompe[i]] }] : [])]),
    pistes: quiJoue(), volumes: D.volumes.map((v) => v + D.general), panos: [...D.panos], larges: [...D.larges], envois: D.envois.map((e) => [...e]), retours: D.retours.map((v) => [...v]), sortie: [D.sortie[0], D.sortie[1], ...[0, 1].map((k) => (D.retoursCoupes[k] ? -60 : D.sortie[k + 2]))],
    tempo: D.tempo, swing: D.swing, live: D.mobile.map((x) => x / 100), tenir: [...D.ruban, ...D.ruban2].map((x) => x / 100), relance: S.relanceTenue ? D.relance : 0, joue: S.joue, accords: accords(),
    motifs: cinq((i) => { const m = joueDe(i), c = { long: m.long, vite: m.vite, swing: m.swing, tr: m.tr + 12 * m.octave, strum: m.strum, humain: m.humain }; if (!m.rythme) return { ...c, n: m.notes.map((q) => { const r = { ...RESTE, ...q }; return [r.p, r.n, r.l, +r.f.toFixed(3), r.c, r.r, r.d, r.g, r.q, r.e, r.w]; }) }; return { ...c, rythme: m.rythme, cases: m.cases, energie: borne(m.energie + (D.roue[3] - 20), -50, 50), relance: m.relance }; }),
  }));
}
