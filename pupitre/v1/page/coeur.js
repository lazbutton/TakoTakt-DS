'use strict';
// Le Pupitre V1, sans la page : ce qu'on règle, ce que font les cinq molettes, ce que montre l'écran. Quatre molettes sous
// l'écran (0 à 3) ; la cinquième, à sa gauche, est la molette Tako (4) : elle va d'un écran à l'autre.
//   tourner : la valeur ; cliquer : avant, après ; tenir et tourner : le réglage se met à bouger tout seul.
//   Tako tournée : l'écran d'après ; cliquée : SOUND ou LIVE ; tenue : le plan, la piste, et quatre commandes.
const { borne, hasard } = M.toile, { secondes, pas, note, frappe, PISTES, SCENES } = M.musique, { MODES, EFFETS, VUES, CARTONS, PIEUVRE, CHAINE } = M.pages;
const TAKO = 4, MESURE = secondes(16), SCENE = 8, LIGNE_SOUND = 0, LIGNE_LIVE = 3, TOUTES_VUES = VUES.flatMap((v, i) => [PIEUVRE.vues[i], v]).filter(Boolean);
const copie = (x) => JSON.parse(JSON.stringify(x)), boucler = (x, n) => ((x % n) + n) % n;
/** Ce qui part de son début quand on le montre ; le reste suit la musique. */
const UNE_FOIS = new Set([...CARTONS, ...M.pages.MOMENTS, ...PIEUVRE.cartons, ...PIEUVRE.annonces, ...PIEUVRE.veilles, ...PIEUVRE.allumages, 'pieuvre']);
const JOUE = { CHORDS: 'joue-piano', BASS: 'joue-contrebasse', ARP: 'joue-harpe', MELODY: 'joue-trompette', DRUMS: 'joue-batterie' };
const CARTON = Object.fromEntries(SCENES.map(({ nom }) => [nom, PIEUVRE.cartons.filter((f) => M[f].FICHE.repos.nom === nom)]));

// --- Les sons : les soixante-cinq de la DS, sous un nom court pour l'écran ---------------------------------------------------
const rangDuSon = (nom) => SONS.findIndex((p) => p[0] === nom), rangs = (l) => l.map(rangDuSon).filter((i) => i >= 0), suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const COURTS = { 'Pad chaud': 'WARM', 'Super scie': 'SUPER', 'Piano élec.': 'E-PIANO', Verre: 'GLASS', 'Basse ronde': 'ROUND', 'Basse acide': 'ACID', 'Basse FM': 'FM', 'Basse sync': 'SYNC', 'Basse boom': 'BOOM', 'Basse tenue': 'HOLD', 'Stab doux': 'STAB', 'Stab large': 'WIDE', 'Stab quinte': 'FIFTH', Cloche: 'BELL', 'Lead chant': 'SING', 'Lead carré': 'SQUARE', 'Sync lead': 'SYNC', 'Lead FM': 'FM LEAD', Thérémine: 'THEREMIN', Violon: 'VIOLIN', Voix: 'VOICE', Flûte: 'FLUTE', Clavinet: 'CLAV', 'Pad large': 'LARGE', 'Pad pulsé': 'PULSE', 'Pad octave': 'OCTAVE' };
const nomCourt = (i) => COURTS[SONS[i][0]] ?? SONS[i][0];
const FAMILLES = [suite(0, 10), suite(11, 21), suite(22, 33), rangs(['Lead carré', 'Lead chant', 'Sync lead', 'Lead FM', 'Cuivres', 'Flûte', 'Orgue', 'Accordéon', 'Thérémine', 'Violon', 'Clarinette', '8 bits']), suite(47, 52), suite(53, 59), rangs(['Laser', 'Souffle', 'Vagues', 'Oiseau', 'Robot']), rangs(['Brume', 'Aube', 'Pad pulsé', 'Souffle', 'Vagues']), rangs(['Chœur', 'Voix', 'Lead chant', 'Robot'])];

// --- Quelle molette mène quel réglage du synthé --------------------------------------------------------------------------------
const lin = (id, k = 1.27) => [(p) => Math.round(p[id] / k), (p, x) => { p[id] = Math.round(borne(x * k, 0, 127)); }], ms = (...ids) => [(p) => (p[ids[0]] ? +(10 ** ((p[ids[0]] / 127) * 4)).toPrecision(3) : 0), (p, x) => { for (const id of ids) p[id] = x <= 1 ? 0 : Math.round((127 * Math.log10(x)) / 4); }];
const FORME_LFO = [4, 0, 1, 2, 2, 3, 3], FRANCS_DU_SON = [0, 1, 2, 7, 8, 24, 32, 36];
const LIENS = {
  iris: [lin(9), lin(10), lin(14), lin(15)], diapason: [lin(26, 0.7), [(p) => Math.round(p[21] / 1.27), (p, x) => { p[21] = p[17] = Math.round(x * 1.27); }], lin(38), lin(31)],
  boulier: [[(p) => p[2] - 24, (p, x) => { p[2] = borne(Math.round(x) + 24, 0, 48); }], [(p) => Math.round((p[3] - 64) / 1.26), (p, x) => { p[3] = Math.round(borne(64 + x * 1.26, 0, 127)); }], lin(4), [(p) => p[32], (p, x) => { p[32] = x; }]],
  spirographe: [[(p) => p[0], (p, x) => { p[0] = p[1] = Math.min(4, x); }], [(p) => p[36] + 1, (p, x) => { p[36] = Math.min(3, x - 1); }], lin(37, 2.54), lin(35)], montagnes: [ms(20), ms(21, 17), lin(22), ms(23, 19)],
  patineur: [[(p) => p[7], (p, x) => { p[7] = x; }], ms(6), lin(13), null],
};
/** Les fûts : accord, déclin, timbre. */
const FUTS_DE = { goutte: { 0: [0, 0, 1], 1: [2, 50, 1], 2: [2, 50, 1] }, ronds: { 1: [1, 50, 1] }, parapluie: { 2: [0, 0, 1], 3: [1, 50, 1] } };

// --- Le document : tout ce que « annuler » sait rendre -----------------------------------------------------------------------------
const chaine = (...l) => Array.from({ length: 8 }, (_, i) => (l[i] ? { s: l[i][0], v: l[i][1], a: 1 } : null));
function documentNeuf() {
  const sons = rangs(['Stab doux', 'Basse acide', 'Pluck', 'Flûte']), gardes = [['Pad chaud', 'Super scie', 'Piano élec.', 'Verre'], ['Basse ronde', 'Basse sync', 'Wobble', 'Basse FM'], ['Marimba', 'Clavinet', 'Cloche', '8 bits'], ['Lead chant', 'Thérémine', 'Violon', 'Voix']];
  const chaines = [chaine([4, [3, 0.6, 55, 60]], [3, [2, 70, 2.4, 35]]), chaine([12, [0, 12, 10, 40]], [1, [214, 35, 0, 0]]), chaine([1, [321, 45, 10, 40]]), chaine([1, [428, 40, 0, 35]], [3, [2, 80, 2, 30]]), chaine([9, [-8, 3, 12, 2]])];
  return { sons, noms: sons.map(nomCourt), patches: sons.map((i) => [...SONS[i][1]]), poids: [0, 1, 2, 3].map(() => [0, 0, 0, 0]), gardes: gardes.map((l) => l.map((n) => ({ nom: nomCourt(rangDuSon(n)), p: [...SONS[rangDuSon(n)][1]] }))), bouge: [{}, {}, {}, {}, {}], chaines, vitesse: [0, 5], fut: [0, 0, 0], kit: 0, volumes: [-5, -5, -4, -6, 0], panos: [0, 0, -30, 25, 0], coupees: [0, 0, 0, 0, 0], seul: 0, bras: 8, general: 0, tempo: 140, swing: 50, ton: 6, scene: 3, valeurs: {} };
}
let D = documentNeuf();
/** Le son d'où l'on est parti : ce que rend un clic. */
let REPERES = { patches: copie(D.patches), chaines: copie(D.chaines) };
const S = { ligne: LIGNE_SOUND, retour: LIGNE_SOUND, page: ['iris', 'oiseaux', 'phare', 'mobile', 'metronome'], pageDuKit: 'goutte', piste: 1, place: 0, vue: 0, joue: true, temps: 0, depuis: 0, demande: null, actif: -1, lache: 0, touche: -1e9, tako: false, commandes: false, choisitPiste: 0, annonce: null, debut: 0, libre: null, avant: false, fil: null, tenues: {}, autre: {}, defaire: [], dernier: null, vie: 0, allume: null, arret: 0, veille: null, tour: 0, coup: 0 };
let MAINTENANT = 0; const maintenant = () => MAINTENANT;
const estKit = (i = S.piste) => !!PISTES[i].kit;

// --- Les écrans, dans l'ordre ---------------------------------------------------------------------------------------------------------
const INSTRUMENT = [...MODES[LIGNE_SOUND].pages], KIT = [...MODES[LIGNE_SOUND].kit], NOM_EFFET = (s) => M.lampions.FICHE.molettes[1].choix[s];
/** La ligne SOUND suit le son : une table d'ondes s'il en a une, puis un écran par effet posé. */
function pagesDe(ligne = S.ligne) {
  if (ligne !== LIGNE_SOUND) { const m = MODES[ligne]; return estKit() && m.kit ? m.kit : m.pages; }
  const base = estKit() ? KIT : INSTRUMENT.filter((p) => p.f !== 'kaleidoscope' || D.valeurs.spirographe?.[S.piste] === 5);
  return [...base, ...D.chaines[S.piste].flatMap((c, i) => (c ? [{ nom: NOM_EFFET(c.s), f: CHAINE[c.s].f, place: i }] : []))];
}
const cleDePage = (p) => (p.place === undefined ? (p.nom === '5-8' ? 'bougies2' : p.f) : `fx${p.place}`);
/** Où l'on est sur la ligne : l'écran qu'on y a laissé, par son nom ; il a pu disparaître (un effet ôté) : alors le dernier. */
function rang(ligne = S.ligne) { const l = pagesDe(ligne), r = l.findIndex((p) => cleDePage(p) === (ligne === LIGNE_SOUND && estKit() ? S.pageDuKit : S.page[ligne])); return r >= 0 ? r : l.length - 1; }
function allerA(r, ligne = S.ligne) { const k = cleDePage(pagesDe(ligne)[r]); if (ligne === LIGNE_SOUND && estKit()) S.pageDuKit = k; else S.page[ligne] = k; }
/** L'écran d'ici. */
function ici() { if (S.libre) return S.libre; const p = pagesDe()[rang()]; return p.nom === 'VIEW' ? { nom: 'VIEW', f: TOUTES_VUES[S.vue], vue: true } : p; }
const ficheDe = (p) => M[p.f].FICHE, cleDe = (p, i) => `${p.f}|${p.place ?? ''}|${i}`;

// --- Lire et écrire un réglage --------------------------------------------------------------------------------------------------------
const pese = (i) => D.poids[i]?.some((x) => x > 0);
/** Quatre sons et celui d'où l'on part, chacun pour sa part. Un choix ne se mélange pas : c'est celui qui pèse le plus. */
function melange(i) {
  const base = D.patches[i]; if (!pese(i)) return base; const w = D.poids[i], s = Math.max(100, w.reduce((a, b) => a + b, 0)), P = w.map((x) => x / s), moi = 1 - P.reduce((a, b) => a + b, 0), fort = Math.max(moi, ...P), qui = moi === fort ? base : D.gardes[i][P.indexOf(fort)].p;
  return base.map((x, id) => (FRANCS_DU_SON.includes(id) ? qui[id] : Math.round(x * moi + P.reduce((a, k, j) => a + k * D.gardes[i][j].p[id], 0))));
}
/** Un réglage qu'on touche ailleurs fait du mélange le nouveau son. */
function engager(i) { if (i < 4 && pese(i)) { D.patches[i] = [...melange(i)]; D.poids[i] = [0, 0, 0, 0]; } }
const DEPART = { mobile: [0, 0, 0, 0], ruban: [0, 0, 0, 0], ruban2: [0, 0, 0, 0], goutte: [0, 50, 50, 40], ronds: [40, 50, 60, 35], parapluie: [10, 2, 0, 50], roue: [4, 2, 8, 20] };
/** Les valeurs d'un écran, sans ce qui les fait bouger. */
function lire(p) {
  const { f } = p, i = S.piste, repos = M[f].FICHE.repos.v;
  if (p.place !== undefined) return [...(D.chaines[i][p.place]?.v ?? repos)];
  if (f === 'mime') return [...(D.poids[i] ?? [0, 0, 0, 0])];
  if (f === 'lampions') { const c = D.chaines[i][S.place]; if (!c) return [S.place + 1, 0, 0, 0]; const { f: g, dose, part } = CHAINE[c.s], m = M[g].FICHE.molettes, q = m[dose]; return [S.place + 1, c.s, Math.round(partDe(q, c.v[dose]) * 100), part === undefined ? 100 : Math.round(c.v[part])]; }
  if (f === 'ciel') { const n = D.sons[i] ?? 0, k = Math.max(0, FAMILLES.findIndex((l) => l.includes(n))), fam = D.valeurs.famille?.[i] ?? k; return [fam, Math.max(0, FAMILLES[fam].indexOf(n)), D.valeurs.vary?.[i] ?? 0, D.volumes[i]]; }
  if (f === 'marionnette') { const l = Object.values(D.bouge[i]), q = D.bouge[i][S.fil] ?? l.at(-1); return q ? [q.de, 0, q.dose, q.courbe] : [0, 0, 0, 0]; }
  if (f === 'bateau') { const v = D.valeurs.bateau?.[i] ?? [...repos]; return [D.vitesse[0], D.vitesse[1], v[2], v[3]]; }
  if (f === 'bras-pistes') return [S.piste, D.volumes[i], D.seul, D.bras]; if (f === 'bras-mixage') return [S.piste, D.volumes[i], D.panos[i], D.general];
  if (f === 'bougies') { const de = 4 * +(pagesDe()[rang()].nom === '5-8'); return [0, 1, 2, 3].map((k) => D.volumes[de + k] ?? 0); }
  if (f === 'phare') return [D.panos[i], i < 4 ? Math.round(melange(i)[38] / 0.63) : 100, i < 4 ? Math.round(melange(i)[31] / 1.27) : 0, D.valeurs.phare?.[3] ?? 30];
  if (f === 'metronome') return [D.tempo, D.swing, D.ton, D.valeurs.metronome?.[3] ?? repos[3]];
  if (f === 'verres') return [D.valeurs.verres?.[0] ?? 0, D.kit, D.valeurs.verres?.[2] ?? 0, D.valeurs.verres?.[3] ?? 0];
  const v = [...(D.valeurs[f] ?? DEPART[f] ?? repos)];
  if (LIENS[f] && i < 4) { const q = melange(i); LIENS[f].forEach((l, k) => { if (l) v[k] = l[0](q); }); if (f === 'spirographe' && D.valeurs.spirographe?.[i] === 5) v[0] = 5; }
  if (FUTS_DE[f]) for (const [k, [n, zero]] of Object.entries(FUTS_DE[f])) v[k] = D.fut[n] + zero;
  return v;
}
/** Où en est une valeur sur sa course, de 0 à 1, comme la molette la parcourt. */
function partDe(m, x) { if (m.choix) return x / (m.choix.length - 1 || 1); const { de = 0, a = 100 } = m; if (de >= 0 && a - de > 200) return borne(Math.log(Math.max(x, a / 4000) / (a / 4000)) / Math.log(4000)); return borne((x - de) / (a - de)); }
function valeurDe(m, k) { if (m.choix) return Math.round(k * (m.choix.length - 1)); const { de = 0, a = 100 } = m, x = de >= 0 && a - de > 200 ? Math.max(de, (a / 4000) * 4000 ** k) : de + (a - de) * k; return Number.isInteger(de) && Number.isInteger(a) && a - de < 1000 ? Math.round(x) : +x.toPrecision(3); }
function ecrire(p, k, x) {
  const { f } = p, i = S.piste;
  if (p.place !== undefined) { const c = D.chaines[i][p.place]; if (c) c.v[k] = x; return; }
  if (f === 'mime') { if (D.poids[i]) D.poids[i][k] = x; return; }
  if (f === 'lampions') {
    if (k === 0) { S.place = x - 1; return; }
    if (k === 1) { D.chaines[i][S.place] = x ? { s: x, v: [...M[CHAINE[x].f].FICHE.repos.v], a: 1 } : null; return; }
    const c = D.chaines[i][S.place]; if (!c) return; const { f: g, dose, part } = CHAINE[c.s]; if (k === 2) c.v[dose] = valeurDe(M[g].FICHE.molettes[dose], x / 100); else if (part !== undefined) c.v[part] = x; return;
  }
  if (f === 'ciel') {
    if (i > 3) return; const fam = lire(p)[0]; if (k === 3) { D.volumes[i] = x; return; }
    D.valeurs.famille ??= [null, null, null, null]; D.valeurs.vary ??= [0, 0, 0, 0];
    if (k < 2) { const l = FAMILLES[k === 0 ? x : fam]; D.valeurs.famille[i] = k === 0 ? x : fam; prendre(i, l[k === 0 ? 0 : Math.min(x, l.length - 1)]); return; }
    D.valeurs.vary[i] = x; const b = SONS[D.sons[i]][1]; D.poids[i] = [0, 0, 0, 0]; D.patches[i] = b.map((q, id) => ([5, 9, 10, 11, 14, 17, 21, 26, 27, 33, 37].includes(id) ? Math.round(borne(q + Math.sin(id * 7 + x * 3) * x * 4, 0, 127)) : q)); return;
  }
  if (f === 'marionnette') { const l = Object.keys(D.bouge[i]), cle = D.bouge[i][S.fil] ? S.fil : l.at(-1); if (k === 1) { if (l.length) S.fil = l[boucler(l.indexOf(cle) + 1, l.length)]; return; } const q = D.bouge[i][cle]; if (q) q[['de', '', 'dose', 'courbe'][k]] = x; return; }
  if (f === 'bateau') { if (k < 2) D.vitesse[k] = x; else { D.valeurs.bateau ??= []; const v = (D.valeurs.bateau[i] = [...lire(p)]); v[k] = x; if (i < 4) { engager(i); if (v[3] === 0) D.patches[i][27] = Math.round(v[2] * 0.8); } } if (i < 4 && k < 2) { engager(i); D.patches[i][24] = FORME_LFO[D.vitesse[0]]; D.patches[i][25] = 8 + D.vitesse[1] * 14; } return; }
  if (f === 'bras-pistes' || f === 'bras-mixage') { if (k === 0) choisirPiste(x); else if (k === 1) D.volumes[i] = x; else if (f === 'bras-mixage') { if (k === 2) D.panos[i] = x; else D.general = x; } else if (k === 2) D.seul = x; else D.bras = x; return; }
  if (f === 'bougies') { const q = 4 * +(pagesDe()[rang()].nom === '5-8') + k; if (q < PISTES.length) D.volumes[q] = x; return; }
  if (f === 'phare') { if (k === 0) D.panos[i] = x; else if (i < 4 && k < 3) { engager(i); D.patches[i][k === 1 ? 38 : 31] = Math.round(borne(x * (k === 1 ? 0.63 : 1.27), 0, 127)); } if (k === 3) (D.valeurs.phare ??= [])[3] = x; return; }
  if (f === 'metronome' && k < 3) { D[['tempo', 'swing', 'ton'][k]] = x; return; }
  if (f === 'verres' && k === 1) { D.kit = x; return; }
  if (LIENS[f]?.[k] && i < 4) { engager(i); D.patches[i] = [...D.patches[i]]; LIENS[f][k][1](D.patches[i], x); if (f === 'spirographe' && k === 0) (D.valeurs.spirographe ??= [])[i] = x; return; }
  if (FUTS_DE[f]?.[k]) { const [n, zero] = FUTS_DE[f][k]; D.fut[n] = x - zero; return; }
  const v = lire(p); v[k] = x; D.valeurs[f] = v;
}
/** Prendre un son de la bibliothèque : il devient celui de la piste, et le repère d'où l'on part. */
function prendre(i, son) { D.sons[i] = son; D.noms[i] = nomCourt(son); D.patches[i] = [...SONS[son][1]]; D.poids[i] = [0, 0, 0, 0]; if (D.valeurs.vary) D.valeurs.vary[i] = 0; REPERES.patches[i] = [...D.patches[i]]; S.autre = {}; }
function choisirPiste(i) { S.piste = boucler(i, PISTES.length); S.place = 0; S.avant = false; S.fil = null; }

// --- Ce qui bouge tout seul -------------------------------------------------------------------------------------------------------------
const PAS_LFO = [128, 64, 32, 16, 8, 4, 2, 1, 0.5];
/** Ce que vaut une source, de −1 à 1 : deux LFO, deux enveloppes, la force, la note, deux mains, le hasard. */
function source(de, t, piste) {
  const p = pas(t), u = p / PAS_LFO[D.vitesse[1]], q = u - Math.floor(u);
  if (de < 2) { const w = de ? (u / 2) % 1 : q; return [Math.sin(w * 2 * Math.PI), w < 0.25 ? w * 4 : w < 0.75 ? 2 - w * 4 : w * 4 - 4, w < 0.5 ? 1 : -1, w * 2 - 1, 1 - w * 2, hasard(Math.floor(de ? u / 2 : u), 5) * 2 - 1, Math.floor(w * 5) / 2 - 1][D.vitesse[0]]; }
  const n = note(piste, t); if (de < 4) return 2 * Math.exp(-n.age * (de === 2 ? 0.7 : 0.35)) - 1; if (de === 4) return 2 * n.f - 1; if (de === 5) return borne((n.n - 60) / 24, -1, 1); if (de === 6) return Math.sin(p / 6); if (de === 7) return Math.exp(-frappe(0, t).age * 0.5) * 2 - 1; return hasard(Math.floor(p / 2), 3) * 2 - 1;
}
/** Une valeur poussée d'un côté et de l'autre, le long de sa course. */
function pousser(m, x, { de, dose, courbe }, t, piste) { const s = source(de, t, piste), g = Math.sign(s) * Math.abs(s) ** [1, 2.2, 0.45][courbe]; return valeurDe(m, borne(partDe(m, x) + g * (dose / 100) * 0.5)); }
/** Les valeurs d'un écran, avec leur mouvement. */
function valeurs(p, t = S.temps) { const v = lire(p), b = D.bouge[S.piste]; if (S.avant) return v; v.forEach((x, i) => { const q = b[cleDe(p, i)]; if (q?.dose) v[i] = pousser(ficheDe(p).molettes[i], x, q, t, S.piste); }); return v; }
/** Ce que joue le moteur : les sons mélangés, puis bougés ; ou celui d'avant, tant qu'on compare. */
function pourLeSon(t = S.temps) {
  const patches = [0, 1, 2, 3].map((i) => { if (S.avant && i === S.piste) return REPERES.patches[i]; let p = melange(i); for (const [cle, q] of Object.entries(D.bouge[i])) { const [f, place, k] = cle.split('|'), l = LIENS[f]?.[k]; if (!l || place !== '' || !q.dose) continue; p = [...p]; l[1](p, pousser(M[f].FICHE.molettes[k], l[0](p), q, t, i)); } return p; });
  const fut = [...D.fut]; for (const [cle, q] of Object.entries(D.bouge[4])) { const [f, , k] = cle.split('|'), l = FUTS_DE[f]?.[k]; if (l && q.dose) fut[l[0]] = Math.round(pousser(M[f].FICHE.molettes[k], fut[l[0]] + l[1], q, t, 4) - l[1]); }
  const chaines = (S.avant ? D.chaines.map((c, i) => (i === S.piste ? REPERES.chaines[i] : c)) : D.chaines).map((l, i) => l.flatMap((c, place) => { if (!c || !c.a) return []; const f = CHAINE[c.s].f, v = [...c.v]; if (!(S.avant && i === S.piste)) v.forEach((x, k) => { const q = D.bouge[i][`${f}|${place}|${k}`]; if (q?.dose) v[k] = pousser(M[f].FICHE.molettes[k], x, q, t, i); }); return [{ place, nom: f, v }]; }));
  return { patches, fut, chaines, kit: D.kit, pistes: quiJoue(), volumes: D.volumes.map((v) => v + D.general), panos: D.panos, tempo: D.tempo, swing: D.swing, ton: D.ton > 11 ? 0 : boucler(D.ton, 12) - 6, live: (D.valeurs.mobile ?? DEPART.mobile).map((x) => x / 100), tenir: [...(D.valeurs.ruban ?? DEPART.ruban), ...(D.valeurs.ruban2 ?? DEPART.ruban2)].map((x) => x / 100), joue: S.joue };
}
/** En SOUND, la piste qu'on règle s'entend toujours, quelle que soit la scène. */
function quiJoue() { return PISTES.map((_, i) => +((SCENES[D.scene].jouent[i] || (S.ligne === LIGNE_SOUND && i === S.piste)) && !D.coupees[i] && (!D.seul || i === S.piste) && i < D.bras)); }

// --- Ce que montre l'écran ---------------------------------------------------------------------------------------------------------------
function etat(p) {
  const { f } = p, r = M[f].FICHE.repos, v = valeurs(p), i = S.piste, P = PISTES[i], e = { ...r, actif: S.actif === TAKO ? -1 : S.actif, v }, nom = i < 4 ? D.noms[i] : 'TEK', fait = S.temps / MESURE - S.depuis;
  if (typeof r.piste === 'string') e.piste = P.nom; if (['iris', 'diapason', 'ciel', 'mime'].includes(f)) e.nom = nom;
  if (f === 'mime') e.sons = (D.gardes[i] ?? []).map((g) => g.nom);
  if (f === 'boulier') { const q = i < 4 ? melange(i) : SONS[0][1], mix = Math.round(q[4] / 1.27); e.osc = 1; e.tous = [[0, 0, 100 - mix], v, [-12, 0, Math.round(q[35] / 1.27)]]; }
  if (f === 'lampions') { e.nom = P.nom; e.piste = i; e.chaine = D.chaines[i].map((c) => (c ? [c.s, Math.round(partDe(M[CHAINE[c.s].f].FICHE.molettes[CHAINE[c.s].dose], c.v[CHAINE[c.s].dose]) * 100), CHAINE[c.s].part === undefined ? 100 : c.v[CHAINE[c.s].part], c.a] : [0, 0, 0, 1])); }
  if (f === 'ciel') { e.sons = FAMILLES.map((l) => l.length); v[1] = Math.min(v[1], FAMILLES[v[0]].length - 1); }
  if (f === 'marionnette') { const l = D.bouge[i], cle = l[S.fil] ? S.fil : Object.keys(l).at(-1); if (cle) { const [g, , k] = cle.split('|'); e.mot = M[g].FICHE.molettes[k].nom; } else e.mot = '-'; }
  if ('noms' in r && 'coupees' in r) { e.noms = PISTES.map((q) => q.nom); e.coupees = D.coupees; e.volumes = D.volumes; e.panos = D.panos; }
  if (f === 'bougies') { e.premiere = 4 * +(p.nom === '5-8'); e.coupees = D.coupees; }
  if (f === 'mobile') { e.scene = SCENES[D.scene].nom; e.suite = SCENES[(S.demande ?? D.scene + 1) % 8].nom; e.reste = Math.max(1, SCENE - Math.floor(fait)); }
  if (f === 'roue') { e.joue = D.scene; e.fait = Math.min(SCENE, Math.max(0, fait)); v[2] = SCENE; }
  if (f === 'verres') e.futs = r.futs.map(([forme, db], k) => [k === v[0] ? D.kit : forme, k === v[0] ? v[2] : db]);
  return e;
}
const heure = (f) => { const F = M[f].FICHE; return UNE_FOIS.has(f) ? (maintenant() - S.debut) % secondes(F.boucle ?? 32) : S.temps; };
/** Une image. `T` : une toile, en points ou en courbes. */
function composer(T) {
  const n = maintenant(); T.effacer(); T.sansTexte = false;
  if (S.allume) { if (n - S.allume.debut < S.allume.duree) { M[S.allume.f].dessiner(T, { ...M[S.allume.f].FICHE.repos }, Math.max(0, n - S.allume.debut)); return; } S.allume = null; }
  if (S.annonce && n > S.annonce.debut + S.annonce.duree) S.annonce = null;
  if (S.tako && S.choisitPiste && S.choisitPiste > n - 1.4) { const f = JOUE[PISTES[S.piste].nom]; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, piste: PISTES[S.piste].nom, son: S.piste < 4 ? D.noms[S.piste] : 'TEK' }, S.temps); return; }
  if (S.tako && S.commandes) { MODES[LIGNE_SOUND].pages = estKit() ? INSTRUMENT : pagesDe(LIGNE_SOUND); MODES[LIGNE_SOUND].kit = estKit() ? pagesDe(LIGNE_SOUND) : KIT; M.metro.dessiner(T, { actif: S.actif === TAKO ? -1 : S.actif, v: [S.ligne, rang(), S.piste, D.tempo], pages: MODES.map((_, i) => rang(i)) }, S.temps); return; }
  if (S.annonce) { const { f, e, debut } = S.annonce; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, ...e }, UNE_FOIS.has(f) ? n - debut : S.temps); return; }
  // on tient une molette et on la tourne : la marionnette dit qui tire son fil, et de combien
  if (S.tire) { const p = { nom: 'LINK', f: 'marionnette' }; M.marionnette.dessiner(T, { ...etat(p), actif: 2 }, S.temps); return; }
  if (!S.joue && !S.libre && n > Math.max(S.arret, S.touche) + 12) { if (!S.veille || n > S.veille.debut + 24) S.veille = { f: PIEUVRE.veilles[Math.floor(Math.random() * PIEUVRE.veilles.length)], debut: n, place: Math.random() * 2 - 1 }; const { f, debut, place } = S.veille; M[f].dessiner(T, { ...M[f].FICHE.repos, actif: -1, place }, n - debut); return; }
  S.veille = null; const p = ici(), e = etat(p), t = heure(p.f), { dessiner, cachette, FICHE } = M[p.f]; dessiner(T, e, t);
  if (cachette) { const sort = S.actif < 0 && S.joue && n > S.touche + 9; S.vie = borne(S.vie + (sort ? 0.04 : -0.16)); if (S.vie > 0) cachette(T, FICHE.calme && e.v.every((x) => !x) ? { ...e, ...FICHE.calme } : e, t, S.vie); }
}

// --- Les gestes ----------------------------------------------------------------------------------------------------------------------------
/** Un cran : un choix, un centième de la course, ou une part de la valeur quand la course est large. */
function cranDe(m, v, n) {
  if (m.choix) return borne(v + n, 0, m.choix.length - 1);
  const { de = 0, a = 100 } = m, fine = !Number.isInteger(de) || !Number.isInteger(v);
  if (de >= 0 && (a - de > 200 || fine)) { const bas = Math.max(de, a / 2000), x = v <= bas ? (n > 0 ? bas * 1.12 ** n : de) : v * 1.07 ** n; return borne(+(Math.abs(x - v) < 1 && !fine ? v + Math.sign(n) : x).toPrecision(3), de, a); }
  return borne(v + n * Math.max(1, Math.round((a - de) / 100)), de, a);
}
function annoncer(f, e, duree) { S.annonce = { f, e, debut: maintenant(), duree }; }
/** Avant un geste neuf, on garde tout : « annuler » le rendra. */
function noter(quoi, cle) { const n = maintenant(); if (S.dernier?.cle === cle && n - S.dernier.vu < 0.9) { S.dernier.vu = n; return; } S.defaire.push({ quoi, avant: JSON.stringify({ D, REPERES }) }); if (S.defaire.length > 60) S.defaire.shift(); S.dernier = { cle, vu: n }; }
function toucher() { S.touche = maintenant(); S.allume = null; S.veille = null; }
/** Une molette tourne de n crans ; `tenue` : enfoncée en même temps. */
function tourner(i, n, tenue = false) {
  if (!n) return; toucher(); S.actif = i; S.lache = maintenant() + 1.1;
  if (i === TAKO) { S.annonce = null; if (tenue || S.tako) { choisirPiste(S.piste + n); S.choisitPiste = maintenant(); } else { S.libre = null; S.vie = 0; allerA(boucler(rang() + n, pagesDe().length)); S.debut = maintenant(); } return; }
  if (S.tako) { // le plan : la ligne, l'écran, la piste, le tempo
    S.commandes = true; S.choisitPiste = 0; S.libre = null;
    if (i === 0) S.ligne = boucler(S.ligne + n, MODES.length); else if (i === 1) allerA(boucler(rang() + n, pagesDe().length)); else if (i === 2) choisirPiste(S.piste + n); else { noter('TEMPO', 'tempo'); D.tempo = borne(D.tempo + n, 40, 240); } return;
  }
  S.annonce = null; const p = ici(); if (p.vue) { if (i === 0) S.vue = boucler(S.vue + Math.sign(n), TOUTES_VUES.length); return; }
  const m = ficheDe(p).molettes[i]; if (!m?.nom) return; const cle = cleDe(p, i), v = lire(p);
  if (tenue && S.ligne === LIGNE_SOUND && !['ciel', 'mime', 'lampions', 'marionnette', 'bateau', 'verres'].includes(p.f)) { // il se met à bouger
    noter(`MOVE ${m.nom}`, `bouge ${cle}`); const b = D.bouge[S.piste]; b[cle] ??= { de: 0, dose: 0, courbe: 0 }; b[cle].dose = borne(b[cle].dose + n * 2, -100, 100); S.fil = cle; S.tire = true; S.tenues[i] = { bouge: true }; return;
  }
  if (tenue && S.ligne === LIGNE_LIVE && !S.tenues[i]) S.tenues[i] = { p, rendre: /^ruban/.test(p.f) ? 0 : v[i] };
  noter(m.nom, cle); S.avant = false; delete S.autre[cle]; ecrire(p, i, cranDe(m, v[i], n)); if (tenue) S.tenues[i] ??= {};
}
/** La molette remonte : en LIVE, ce qu'elle tenait revient ; ce qui bouge, bouge encore. */
function lacher(i) { const q = S.tenues[i]; delete S.tenues[i]; S.tire = false; if (q?.p) ecrire(q.p, i, q.rendre); if (q) { S.lache = maintenant() + 0.5; return true; } return false; }
/** Un clic. */
function cliquer(i) {
  toucher(); S.lache = maintenant() + 0.9;
  if (i === TAKO) { if (S.tako) { plan(false); return; } S.actif = -1; S.annonce = null; S.libre = null; S.vie = 0; if (S.ligne === LIGNE_LIVE) S.ligne = S.retour; else { S.retour = S.ligne; S.ligne = LIGNE_LIVE; S.depuis = Math.floor(S.temps / MESURE); } S.debut = maintenant(); return; }
  if (S.tako) { S.actif = -1; plan(false); [comparer, () => lecture(!S.joue), annuler, garder][i](); return; }
  S.annonce = null; const p = ici(); if (p.vue) return; const m = ficheDe(p).molettes[i], f = p.f, v = lire(p), cle = cleDe(p, i); if (!m?.nom) return; S.actif = i;
  if ((f === 'bras-pistes' || f === 'bras-mixage') && i === 0) return couper(S.piste); if (f === 'bougies') return couper(4 * +(p.nom === '5-8') + i);
  if (f === 'bras-pistes' && i === 2) { noter('SOLO', cle); D.seul = +!D.seul; if (D.seul) annoncer('pieuvre-seule', { piste: PISTES[S.piste].nom }, 1.2); return; }
  if (f === 'roue' && i === 0) return partir(v[0]);
  if (f === 'lampions' && i === 0) { const c = D.chaines[S.piste][S.place]; if (c) { noter(NOM_EFFET(c.s), cle); c.a = +!c.a; } return; }
  if (f === 'verres' && i === 0) { S.coup = v[0] + 1; return; }
  if (S.ligne === LIGNE_LIVE && /^(mobile|ruban)/.test(f)) { noter(m.nom, cle); ecrire(p, i, 0); return; }
  // avant, après : la valeur d'où l'on est parti, puis la sienne, autant de fois qu'on veut
  noter(m.nom, `${cle} clic`); const d = depart(p, i); if (d === undefined) return;
  if (D.bouge[S.piste][cle]?.dose && v[i] === d) { S.autre[cle] = { bouge: D.bouge[S.piste][cle] }; delete D.bouge[S.piste][cle]; return; }
  if (v[i] !== d) { S.autre[cle] = { x: v[i] }; ecrire(p, i, d); } else if (S.autre[cle]) { const q = S.autre[cle]; if (q.bouge) D.bouge[S.piste][cle] = q.bouge; else ecrire(p, i, q.x); }
}
/** La valeur d'où l'on est parti. */
function depart(p, i) {
  const k = S.piste; if (p.place !== undefined) return REPERES.chaines[k][p.place]?.v[i] ?? ficheDe(p).repos.v[i]; if (p.f === 'mime') return 0; if (p.f === 'ciel') return i === 2 ? 0 : i === 3 ? -5 : undefined;
  if (LIENS[p.f]?.[i] && k < 4) return LIENS[p.f][i][0](REPERES.patches[k]); if (FUTS_DE[p.f]?.[i]) return FUTS_DE[p.f][i][1]; if (p.f === 'marionnette') return i === 2 ? 0 : undefined; const m = ficheDe(p).molettes[i];
  return /zéro|à 0|0 dB|milieu/.test(m.clic ?? '') ? borne(0, m.de ?? 0, m.a ?? 0) : (DEPART[p.f] ?? ficheDe(p).repos.v)[i];
}
function couper(k) { if (k >= PISTES.length) return; noter('MUTE', `mute ${k}`); D.coupees[k] = +!D.coupees[k]; if (D.coupees[k]) annoncer('pieuvre-chut', { piste: PISTES[k].nom }, 1.1); }
/** Tako tenue : le plan, et sous les quatre molettes, avant/après, lecture, annuler, garder. */
function plan(oui) { if (S.tako === oui) return; S.tako = oui; S.commandes = oui; S.actif = -1; S.choisitPiste = 0; if (oui) { toucher(); S.annonce = null; } else S.debut = maintenant(); }
function comparer() { S.avant = !S.avant; annoncer('annonce-casque', { nom: S.avant ? 'BEFORE' : 'NOW', piste: PISTES[S.piste].nom }, 1.3); }
function lecture(oui) { S.joue = oui; S.arret = maintenant(); annoncer('lance-yeux', { joue: +oui, ou: oui ? SCENES[D.scene].nom : `BAR ${Math.floor(S.temps / MESURE) + 1}`, film: '', depuis: 0 }, oui ? 1.25 : 1.45); }
function annuler() { const d = S.defaire.pop(); S.dernier = null; if (!d) return; ({ D, REPERES } = JSON.parse(d.avant)); S.autre = {}; S.avant = false; annoncer('yoyo', { sens: -1, quoi: d.quoi }, 0.9); }
/** Garder le son : il devient le premier des quatre que la pieuvre sait mimer, et le nouveau point de départ. */
function garder() {
  const i = S.piste; if (i > 3) { annoncer('bocal', { quoi: 'KEPT', nom: 'KIT' }, 1.3); return; } noter('KEEP', 'garder'); engager(i); const base = D.noms[i].replace(/ \d+$/, ''), pris = D.gardes[i].filter((g) => g.nom.replace(/ \d+$/, '') === base).length, nom = `${base} ${pris + 2}`;
  D.gardes[i] = [{ nom, p: [...D.patches[i]] }, ...D.gardes[i].slice(0, 3)]; REPERES.patches[i] = [...D.patches[i]]; REPERES.chaines[i] = copie(D.chaines[i]); S.autre = {}; annoncer('bocal', { quoi: 'KEPT', nom }, 1.4);
}
/** Une scène part à la mesure ; son carton passe quand on l'entend. */
function partir(scene) { S.demande = scene; }
function lancer(scene) { D.scene = scene; S.demande = null; S.depuis = Math.floor(S.temps / MESURE); const l = CARTON[SCENES[scene].nom]; if (l?.length && S.ligne === LIGNE_LIVE) annoncer(l[S.tour++ % l.length], { nom: SCENES[scene].nom }, 1.9); }
/** Montrer un écran précis. */
function montrer(p) { plan(false); S.annonce = null; S.actif = -1; S.vie = 0; S.debut = maintenant(); for (let l = 0; l < MODES.length; l++) { const r = pagesDe(l).findIndex((q) => q.f === p.f); if (r >= 0) { S.ligne = l; allerA(r, l); S.libre = null; return; } } S.libre = { nom: '', ...p }; }
/** Le temps passe. `n` : l'heure, en secondes ; `temps` : celle du morceau, si le son la donne. */
function avancer(n, temps) {
  const dt = borne(n - MAINTENANT, 0, 0.1); MAINTENANT = n; if (S.joue) S.temps = temps ?? S.temps + (dt * D.tempo) / 140;
  if (S.actif >= 0 && n > S.lache && !Object.keys(S.tenues).length) S.actif = -1;
  if (S.joue) { const m = Math.floor(S.temps / MESURE); if (S.demande !== null && m > (S.mesure ?? m)) lancer(S.demande); else if (S.ligne === LIGNE_LIVE && !S.libre && S.temps / MESURE - S.depuis >= SCENE) lancer((D.scene + 1) % 8); S.mesure = m; }
  M.musique.JEU.pistes = quiJoue();
}
