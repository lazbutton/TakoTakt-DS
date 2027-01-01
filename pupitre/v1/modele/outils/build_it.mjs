// L'onglet « Build it » : les vingt étapes d'etapes.mjs, mot pour mot, et ce que le modèle montre à chacune.
// node build_it.mjs DOSSIER_V1 PROJET
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const [V1, PROJET] = process.argv.slice(2), { PARTIES, PIECES, OUTILS } = await import(resolve(V1, 'etapes.mjs')), { J1, J3, PINS } = await import(resolve(V1, 'cotes.mjs'));
const mm = (...p) => p.map((v) => (v === 0 ? 0 : `${+v.toFixed(2)} mm`));
// --- les bouts des fils, dans les axes de chaque pièce
const PATTE = { A: [2.5, 7], masse: [0, 7], B: [-2.5, 7], clic: [2.5, -7], 'masse du clic': [-2.5, -7] }, patte = (e, p) => [`encodeurs[${e}]`, ...mm(...PATTE[p], -9.9)];
const broche = (lot, rangee, rang) => [lot, ...mm(rangee === 'J1' ? 12.7 : -12.7, -60.61 + 2.54 * rang, -18.2)], rang = (r, n) => (r === 'J1' ? J1 : J3).indexOf(n);
const COUL = ['blue', 'green', 'yellow', 'purple', '#ff6fb0'], NOIR = '#5a5e66', BLANC = '#f4f4f8';
const nappeDe = (e, p) => ({ color: Array(3).fill(COUL[e]), d: '1.4 mm', ends: ['attached', 'attached'], from: ['A', 'B', 'clic'].map((q) => patte(e, q)), to: p.broches.map(([n]) => broche('prises_molettes', p.rangee, rang(p.rangee, n))) });
const molettes = PINS.filter((p) => p.quoi.startsWith('Molette')).sort((a, b) => (a.court === 'Tako') - (b.court === 'Tako') || a.court - b.court), ecran = PINS.find((p) => p.quoi === 'Écran');
const Y = { 'D/C': -2.8, '/CS': -0.6, SDIN: 1.6, SCLK: 3.8, '/RES': 6 };   // sur l'adaptateur : place de principe
const FILS_ECRAN = [
  { color: Array(5).fill(BLANC), d: '1.4 mm', ends: ['attached', 'attached'], from: ecran.broches.map(([, r]) => ['adaptateur', ...mm(-12.5, Y[r], 2.7)]), to: ecran.broches.map(([n]) => broche('prises_ecran', 'J1', rang('J1', n))) },
  { color: ['red', NOIR], d: '1.4 mm', ends: ['attached', 'attached'], from: [['adaptateur', ...mm(12.5, 6, 2.7)], ['adaptateur', ...mm(12.5, 3.8, 2.7)]], to: [broche('prises_ecran', 'J1', 0), broche('prises_ecran', 'J1', 21)] }];
const MASSE = { color: NOIR, d: '1.4 mm', ends: ['attached', 'attached'], from: patte(3, 'masse'), to: broche('prises_molettes', 'J3', 0) };
const soude = (a, b) => ({ color: NOIR, d: '1.2 mm', ends: ['solder', 'solder'], from: a, to: b });
const PONTS = [0, 1, 2, 3, 4].map((e) => soude(patte(e, 'masse'), patte(e, 'masse du clic'))), CHAINE = [[3, 2], [2, 1], [1, 0], [0, 4]].map(([a, b]) => soude(patte(a, 'masse du clic'), patte(b, 'masse du clic')));
const NAPPE = { color: Array(20).fill('#e9e5da'), d: '1 mm', ends: ['plug', 'plug'], from: [['ecran', ...mm(-9.5, 21.1, -4.8)], ['ecran', ...mm(9.5, 21.1, -4.8)]], to: [['adaptateur', ...mm(9.5, 11.9, 3.8)], ['adaptateur', ...mm(-9.5, 11.9, 3.8)]] };
const AXES = ['axe_1', 'axe_2', 'axe_3', 'axe_4', 'axe_tako'], BOUTONS = ['bouton_1', 'bouton_2', 'bouton_3', 'bouton_4', 'bouton_tako'];
// --- ce que le modèle montre, étape par étape
const MONTRE = {
  'Mettre le logiciel': { show: ['carte'], do: 'laptop' },
  'Souder trois fils par molette': { show: ['encodeurs'], do: { tool: 'soldering_iron', on: 'encodeurs.pins' }, wires: PONTS },
  'Relier les cinq masses': { show: ['encodeurs'], wires: CHAINE },
  'Essayer les cinq molettes': { show: ['encodeurs', 'carte'] },
  'Préparer l’adaptateur de l’écran': { show: ['adaptateur'] },
  'Vérifier le sens de la nappe': { show: ['ecran', 'adaptateur'] },
  'Allumer l’écran': { show: ['ecran', 'adaptateur', 'carte'] },
  'Vider la boîte': { moves: [{ on: 'couvercle', up: '+z' }] },
  'Coller la façade': { moves: [{ add: 'facade', on: 'couvercle', from: '+z', glue: true }] },
  'Découper la fenêtre': { do: { tool: 'utility_knife', on: 'couvercle.window + facade.openings', using: ['straightedge'] } },
  'Percer les cinq trous': { do: [{ tool: 'awl', on: 'couvercle.knob_holes + facade.knob_holes' }, { tool: 'crayon', on: 'couvercle.knob_holes + facade.knob_holes' }] },
  'Noircir les tranches': { do: { tool: 'marker', on: 'couvercle.window', color: '#141418' } },
  'Coller l’écran': { moves: [{ on: 'couvercle', up: '-z' }, { add: 'ecran', on: 'couvercle', from: '-z', glue: true }] },
  'Coller l’adaptateur derrière lui': { moves: [{ on: 'couvercle', up: '-z' }, { add: 'plaque', on: 'ecran', from: '-z', glue: true }, { add: 'adaptateur', on: 'plaque', from: '-z', glue: true }], wires: [NAPPE] },
  'Monter les cinq molettes': { moves: [{ add: ['encodeurs', ...AXES], on: 'couvercle', from: '-z' }, { on: 'couvercle', up: '+z' }, { add: 'ecrous', on: 'couvercle', from: '+z', by: 'screw', with: 'hand' }] },
  'Caler la carte au fond du bac': { moves: [{ on: 'bac', up: '+z' }, { add: ['cale_1', 'cale_2', 'cale_3', 'cale_4'], on: 'bac', from: '+z' }, { add: 'carte', on: 'cale_2', from: '+z' }] },
  'Ouvrir le dos': { moves: [{ on: 'bac', up: '+z' }, { tool: 'utility_knife', on: 'bac.usb_opening', from: '+y' }, { on: 'couvercle', up: '+z' }, { tool: 'utility_knife', on: 'couvercle.usb_notch', from: '+y' }] },
  'Enficher les nappes': { moves: [{ on: 'couvercle', up: '-y' }, { on: 'bac', up: '+z' }, { add: ['prises_ecran', 'prises_molettes'], on: 'carte', from: '+z' }], wires: [...FILS_ECRAN, ...molettes.map((p, e) => nappeDe(e, p)), MASSE] },
  'Tout essayer, encore ouvert': { do: 'laptop' },
  'Refermer et poser les boutons': { moves: [{ on: 'bac', up: '+z' }, { add: 'couvercle', on: 'bac', from: '+z' }, ...BOUTONS.map((b, i) => ({ add: b, on: AXES[i], from: '+z', by: 'press', with: 'hand' }))] },
};
// --- les mots : ceux du plan ; « page N » y est une page du PDF, et deux précisions viennent du modèle
const REDIT = [
  ['Enficher les cinq nappes et la masse (page 4)', 'Enficher les cinq nappes et la masse (onglet « Voir dedans »)'], ['Imprimer la page 1 à 100 %', 'Imprimer la page 1 du plan PDF à 100 %'],
  ['Garder la plateforme en carton : la plaque et les cales s’y taillent.', 'Garder la plateforme en carton : la plaque et les quatre cales ({cale_1.wide as length} sur {cale_1.long as length}) s’y taillent.'],
  ['Marquer la prise USB, pas UART, sur la paroi.', 'Marquer la prise USB, pas UART, sur la paroi. Ici, elle est en rose, du côté de TX et RX.'], ['ouvrir 14 sur 9 mm dans le bac.', 'ouvrir {bac.usb_w as length} sur {bac.usb_h as length} dans le bac.'], ['une encoche de 16 mm, haute de 13.', 'une encoche de {couvercle.notch_w as length}, haute de {couvercle.notch_h as length}.'],
];
// une ligne de plus là où il faut savoir quelle broche
const dit = (p) => p.broches.map(([n]) => n).join(', '), PLUS = {
  'Enficher les nappes': [2, `Dans l’ordre A, B, clic. ${molettes.map((p) => `${p.court} : ${dit(p)}`).join('. ')}.\nÉcran : ${ecran.broches.map(([n, r]) => `${n} ${r}`).join(', ')}. Le 3V3 est la première broche de la rangée, la masse la dernière.`],
};
const vus = new Set(), redire = (t) => REDIT.reduce((s, [a, b]) => (s.includes(a) ? (vus.add(a), s.replace(a, b)) : s), t), petit = (s) => s[0].toLowerCase() + s.slice(1);
const steps = PARTIES.flatMap((p) => p.etapes).map((e) => {
  const m = MONTRE[e.titre]; if (!m) throw new Error(`étape inconnue : ${e.titre}`); m.fait = true;
  const { fait, ...reste } = m, mots = e.texte.map(redire); if (PLUS[e.titre]) mots.splice(PLUS[e.titre][0], 0, PLUS[e.titre][1]);
  return { title: e.titre, note: [...mots, ...(e.ok ? [`À voir : ${/^([A-Z][A-Z]|Tako)/.test(e.ok) ? e.ok : petit(e.ok)}`] : [])].join('\n'), ...reste };
});
for (const [t, m] of Object.entries(MONTRE)) if (!m.fait) throw new Error(`plus dans le plan : ${t}`);
for (const [a] of REDIT) if (!vus.has(a)) console.log(`!! ne se trouve plus dans le plan : ${a}`);
const achat = (nom, note) => ({ name: nom, ...(note ? { note } : {}) }), trouve = (m) => PIECES.find(([q]) => q.startsWith(m)), piece = (m) => { const [q, n] = trouve(m); return achat(q, n && n[0].toUpperCase() + n.slice(1)); };
const o = {
  title: 'Build it', about: 'Les vingt étapes du montage', show: 'build', format: '4.161',
  flexible: AXES,
  inputs: ['127 mm <= couvercle.width <= 135 mm', '102 mm <= couvercle.depth <= 110 mm', 'couvercle.board = 2 mm', 'couvercle.knob_d <= 7.2 mm', 'bac.board_x = 30 mm'],
  buy: [piece('Fils femelle-femelle'), piece('Nappe de 20'), piece('Câble USB'), achat('Double-face fin', 'Écran, plaque, adaptateur, cales, carte'), achat('Colle en bâton', 'La façade'), achat('Étain, 0,5 à 0,8 mm')],
  tools: [...OUTILS.map((t) => t[0].toUpperCase() + t.slice(1)), 'Un Mac, avec le dossier logiciel'],
  making: [{ parts: ['facade.part'], inputs: ['method = Papercraft'], steps: [
    { title: 'Imprimer la façade', note: 'La page 1 du plan PDF, à 100 %, sans « ajuster à la page ».\nUne pièce de 2 € remplit son rond.', do: 'paper_printer' },
    { title: 'Couper seulement le tour', note: 'La fenêtre et les trous se coupent plus tard, avec le carton.', do: { tool: 'scissors', on: 'outline' } }] }],
  ownTools: { crayon: { like: 'awl', does: 'drill', pieces: [
    { round: [['0.4 mm', 0], ['3.5 mm', '20 mm']], color: 'wood' }, { round: [['0.1 mm', '-0.5 mm'], ['0.9 mm', '4 mm']], color: '#2a2a2e' },
    { rod: [[0, 0, '20 mm'], [0, 0, '130 mm']], d: '7 mm', color: '#d9a21b' }, { rod: [[0, 0, '130 mm'], [0, 0, '138 mm']], d: '7 mm', color: '#c9ccd2' }] } },
  steps,
};
writeFileSync(`${PROJET}/build_it.tab.txt`, JSON.stringify(o, null, 1)); console.log(`${steps.length} étapes`); for (const [i, s] of steps.entries()) console.log(i + 1, s.title, '|', s.note.replaceAll('\n', ' / '));
