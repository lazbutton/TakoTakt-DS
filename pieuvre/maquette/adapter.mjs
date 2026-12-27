// Quelques dessins doivent dire les choses de la DS, pas celles de l'Atelier : trois fûts au lieu de huit, une scène qui
// tourne jusqu'à ce qu'on lance la suivante. On ne les récrit pas : on recopie le fichier en y changeant les lignes qu'il
// faut, et on s'arrête si l'une d'elles n'y est plus. `node adapter.mjs` refait `dessins-ds/`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ICI = new URL('.', import.meta.url).pathname;
// Sur la DS, un cadre dit « la croix est ici » et rien d'autre : les mots que trois dessins encadrent (la scène suivante, la
// famille, la tonalité) y sont écrits sans leur cadre.
const CHANGES = {
  // LES PAS DE LA BATTERIE : la DS a trois fûts. Trois lignes d'eau, plus écartées ; les noms viennent de la DS.
  vague: [
    ['const X = (s) => 4 + 8 * s, Y = (f) => 61 - 5 * f;', 'let ECART = 5, BAS = 61; const X = (s) => 4 + 8 * s, Y = (f) => BAS - ECART * f;'],
    ['export function dessiner(T, { v, actif, motif, rolls, mesure }, t) {', 'export function dessiner(T, { v, actif, motif, rolls, mesure, noms = FUTS }, t) {\n  const NF = motif.length; ECART = NF <= 3 ? 12 : 5; BAS = NF <= 3 ? 58 : 61;'],
    ['for (let f = 7; f >= 0; f--) {', 'for (let f = NF - 1; f >= 0; f--) {'],
    ['FUTS[choisi]', 'noms[choisi]'],
  ],
  // LIVE : sur la DS, une scène tourne en boucle tant qu'aucune autre n'attend (`attend: false`) : la jante montre son
  // cycle entier, le grand nombre la mesure où l'on est. Pas d'énergie sur la DS : la quatrième place reste vide.
  roue: [
    ['export function dessiner(T, { v, actif, noms, joue, fait }, t) {', 'export function dessiner(T, { v, actif, noms, joue, fait, attend = true }, t) {'],
    ['depart = Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), reste =', 'depart = !attend ? mesures : Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), reste ='],
    ["String(reste).padStart(2, '0')", "String(attend ? reste : Math.floor(ici) + 1).padStart(2, '0')"],
    ['m + 1 <= ici ? (actif === 2 ? 5 : 3) : m < depart ? 15 * Math.max(part(2), part(1))', 'm + 1 <= ici ? (actif === 2 ? 5 : 3) : m < depart && (attend || m < ici + 1) ? 15 * Math.max(part(2), part(1)) : !attend ? 8'],
    ['if (!i) T.trait(cadre(x, 48, l, 9), libre ? 7 : actif === i ? 15 : 3); ', ''],
    ["FICHE.molettes.forEach(({ nom: s }, i) => petitAuCentre(", "FICHE.molettes.forEach(({ nom: s }, i) => i < 3 && petitAuCentre("],
    ['export function cachette(T, { v, noms, joue, fait }, t, vie) {', 'export function cachette(T, { v, noms, joue, fait, attend = true }, t, vie) {'],
    ['depart = Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), saut =', 'depart = !attend ? mesures : Math.min(mesures, quand === 0 ? Math.floor(ici) + 1 : quand === 1 ? (Math.floor(ici / 4) + 1) * 4 : mesures), saut ='],
  ],
  // LE FILTRE : sur la DS, la piste et le nom du son sont écrits sous le dessin ; pas de cartouche vide. Les quatre valeurs se
  // lisent comme sur l'écran du bas (`dits` : 3.2K et non 66).
  iris: [
    ['String(Math.round(v[i]))', 'dits?.[i] ?? String(Math.round(v[i]))'],
    ['export function dessiner(T, { v, actif, nom, piste }, t) {', 'export function dessiner(T, { v, actif, nom, piste, dits }, t) {'],
    ['const ou = bref(piste, 36), l = largeurPetit(ou) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, ou, 7);', 'if (piste) { const ou = bref(piste, 36), l = largeurPetit(ou) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, ou, 7); }'],
  ],
  // LES ENVELOPPES : la DS en a trois par son (le volume, le filtre, la hauteur), avec une tenue en haut et une courbe. Celle
  // qu'on règle est la voie ; les autres, si le son s'en sert, passent derrière en pointillé (`autres`). Quand la croix est sur
  // la seconde rangée du panneau, ce sont ses noms et ses valeurs qu'on lit (`noms`, `dits`).
  montagnes: [
    ['const pente = (xa, ya, xb, yb) => { const m = (xb - xa) * 0.5; return bezier([xa, ya], [xa + m, ya], [xb - m, yb], [xb, yb], 20); };',
      '/** `c` : la courbe, de −1 (sèche) à 1 (ronde) ; 0, telle quelle. */\nconst pente = (xa, ya, xb, yb, c = 0) => { const m = (xb - xa) * 0.5, vers = c > 0 ? Math.min(ya, yb) : Math.max(ya, yb), k = Math.abs(c) * 0.85; return bezier([xa, ya], [xa + m, mel(ya, vers, k)], [xb - m, mel(yb, vers, k)], [xb, yb], 20); };'],
    ['function voie(v) {\n', 'function voie(v, [tenue = 0, courbe = 0] = []) {\n'],
    ['la = large(a), ld = large(d), lr = large(r),', 'la = large(a), lt = tenue ? mel(3, 14, part(tenue)) : 0, ld = Math.min(large(d), COL - lt), lr = large(r),'],
    ['...pente(xs - la, SOL - 1, xs, CIME)], [...pente(xs, CIME, xs + ld, plat), [xp, plat]]', '...pente(xs - la, SOL - 1, xs, CIME, courbe)], [[xs, CIME], ...pente(xs + lt, CIME, xs + lt + ld, plat, courbe), [xp, plat]]'],
    ['[...pente(xr, plat, xr + lr, SOL - 1), [126, SOL - 1]]', '[...pente(xr, plat, xr + lr, SOL - 1, courbe), [126, SOL - 1]]'],
    ['mel(xs, xs + ld, (ms - a) / d) : mel(xs + ld, xr,', 'mel(xs, xs + lt + ld, (ms - a) / d) : mel(xs + lt + ld, xr,'],
    ['export function dessiner(T, { v, actif }, t) {\n  const libre = actif < 0, { P, haut, train } = voie(v);', 'export function dessiner(T, { v, actif, forme, autres = [], noms, dits, tout }, t) {\n  const libre = actif < 0, { P, haut, train } = voie(v, forme);'],
    ['  const g = (i) => (libre ? 14 : actif === i ? 15 : 6);', '  const g = (i) => (libre || tout ? 14 : actif === i ? 15 : 6);'],
    ['  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);\n', '  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);\n  for (const q of autres) voie(q.v, q.forme).P.forEach((l) => T.trait(l, 5, { tirets: [1, 2] }));\n'],
    ["[q, u] = i === 2 ? [String(v[2]), ''] : ecrire(v[i]), l =", "[q, u] = dits ? [dits[i], ''] : i === 2 ? [String(v[2]), ''] : ecrire(v[i]), l ="],
    ['petitAuCentre(T, x0, 0, nom, grisMot(actif, i));', 'petitAuCentre(T, x0, 0, noms?.[i] ?? nom, grisMot(actif, i));'],
    ['export function cachette(T, { v }, t, vie) {', 'export function cachette(T, { v, forme }, t, vie) {'],
    ['  const { haut, train } = voie(v), avant', '  const { haut, train } = voie(v, forme), avant'],
  ],
  // LE LFO : ses huit formes sur la DS (deux de plus : DRIFT, un hasard lisse, et PUMP, qui remonte d'un coup puis s'arrondit),
  // libre ou au tempo ; il vise plusieurs choses à la fois, on dit celle où est la croix. L'autre LFO passe derrière (`autre`).
  bateau: [
    ['hasard(k, 5) * 2 - 1, Math.floor(q * 5) / 2 - 1][f];', 'hasard(k, 5) * 2 - 1, Math.floor(q * 5) / 2 - 1, mel(hasard(k, 5), hasard(k + 1, 5), lisse(q)) * 2 - 1, 1 - 2 * (1 - q) ** 3][f];'],
    ['export function dessiner(T, { v, actif, lfo }, t) {', 'export function dessiner(T, { v, actif, lfo, dits, vers: ou, autre }, t) {'],
    ["T.trait(F, libre ? 5 : 3, { tirets: [9, 6, pas(t) * 2] });", "if (!autre) T.trait(F, libre ? 5 : 3, { tirets: [9, 6, pas(t) * 2] });\n  // l'autre LFO, s'il mène quelque chose : son onde, en pointillé\n  if (autre) { const [f2, r2, d2] = autre, l2 = [120, 106, 94, 82, 70, 58, 48, 40, 34][r2], O = []; for (let x = 0; x <= 127; x += 0.5) O.push([x, MER - (d2 / 100) * 11 * onde(f2, (x - BATEAU) / l2 + pas(t) / PAS[r2])]); T.trait(O, 5, { tirets: [1, 2] }); }"],
    ['finADroite(T, 126, 8, VERS[vers], 3,', 'finADroite(T, 126, 8, ou ?? VERS[vers], 3,'],
    ['petitAuCentre(T, 16, 58, FORMES[f],', 'petitAuCentre(T, 16, 58, dits?.[0] ?? FORMES[f],'],
    ['petitAuCentre(T, 48, 58, DIVISIONS[r],', 'petitAuCentre(T, 48, 58, dits?.[1] ?? DIVISIONS[r],'],
  ],
  // LA PLACE D'UNE PISTE : la valeur qu'on tourne, dite comme sur l'écran du bas (`dit`).
  phare: [
    ['export function dessiner(T, { v, actif, piste, force }, t) {', 'export function dessiner(T, { v, actif, piste, force, dit }, t) {'],
    ['finADroite(T, 126, 1, actif ? String(v[actif])', 'finADroite(T, 126, 1, dit !== undefined ? dit : actif ? String(v[actif])'],
  ],
  // LE JEU D'UNE PISTE : la DS a le mode et la glisse ; ni vélocité ni molette de hauteur à cet endroit.
  patineur: [
    ['const [ms, unite] = temps(glisse),', 'const [ms, unite] = dit !== undefined ? [dit, \'\'] : temps(glisse),'],
    ['export function dessiner(T, { v, actif, notes }, t) {', 'export function dessiner(T, { v, actif, notes, dit }, t) {'],
    ['  [[2, velo], [3, bend]].forEach(([i, s]) =>', '  [[2, velo], [3, bend]].filter(([i]) => FICHE.molettes[i].nom).forEach(([i, s]) =>'],
  ],
  // LA PLACE DANS UN SON, SOUS LE STYLET (Live) : le kaléidoscope tourne avec elle ; ni torsion ni dose sur la DS.
  kaleidoscope: [
    ["import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from '../dessins/lettres.js';", "import { fin, finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from '../dessins/lettres.js';"],
    ["  petitAuCentre(T, 80, 37, 'WARP', grisMot(actif, 2)); petitAuCentre(T, 80, 45, TORSIONS[sorte], grisNombre(actif, 2));\n", ''],
    ["  petitAuCentre(T, 112, 48, 'AMOUNT', grisMot(actif, 3)); finAuCentre(T, 112, 55, String(dose), 2, grisNombre(actif, 3));\n", ''],
    ["petitAuCentre(T, 48, 37, 'POSITION', grisMot(actif, 1)); finAuCentre(T, 48, 44, String(position), 2, grisNombre(actif, 1));", "petitAuCentre(T, 112, 41, 'PLACE', grisMot(actif, 1)); finAuCentre(T, 112, 48, String(position), 3, grisNombre(actif, 1));"],
    ["petitAuCentre(T, 16, 48, 'TABLE', grisMot(actif, 0)); fin(T, 4, 55, TABLES[table], 2, grisNombre(actif, 0));", "petit(T, 2, 41, 'TABLE', grisMot(actif, 0)); fin(T, 1, 48, piste, 3, grisNombre(actif, 0));"],
    ['export function dessiner(T, { v, actif, onde, niveau }, t) {', 'export function dessiner(T, { v, actif, onde, niveau, piste }, t) {'],
  ],
  // UN NOM À ÉCRIRE : la plume, telle quelle ; ses minuscules servent aussi au clavier de l'écran du bas.
  plume: [
    ['function lettre(T, x, y, c, n) {', 'export function lettre(T, x, y, c, n) {'],
  ],
  // UN SON DU LAB : la DS ne coupe pas le sample, elle le joue ; à la place des coupes, ce qu'on y règle (`noms`, `dits`).
  ciseaux: [
    ['export function dessiner(T, { v, actif, forme, lecture }, t) {', 'export function dessiner(T, { v, actif, forme, lecture, noms, dits }, t) {'],
    ['  const mots = [String(debut), String(fin0), FICHE.molettes[2].choix[sens], String(niveau)];\n  FICHE.molettes.forEach(({ nom }, i) => { const x = 16 + i * 32; petitAuCentre(T, x, 59, nom, grisMot(actif, i)); if (i === 2)', '  const mots = dits ?? [String(debut), String(fin0), FICHE.molettes[2].choix[sens], String(niveau)];\n  FICHE.molettes.forEach(({ nom: nom0 }, i) => { const nom = noms?.[i] ?? nom0, x = 16 + i * 32; petitAuCentre(T, x, 59, nom, grisMot(actif, i)); if (dits ? /[A-Z]/.test(mots[i]) : i === 2)'],
  ],
  // RIEN SUR LA CARTE : le même désert, d'autres mots.
  cactus: [
    ['export function dessiner(T, _, t) {', 'export function dessiner(T, { mots }, t) {'],
    ["fin(T, 3, 9, 'NO TRACK', 3, 15); petit(T, 4, 29, 'ADD A TRACK', 8);", "fin(T, 3, 9, mots?.[0] ?? 'NO TRACK', 3, 15); petit(T, 4, 29, mots?.[1] ?? 'ADD A TRACK', 8);"],
  ],
  // LE LO-FI : un seul réglage sur la DS, qui prend à la fois les bits et la fréquence.
  colline: [
    ["fin(T, 1, 1, 'BITS', 3, libre ? 15 : actif === 0 ? 15 : 6, 2); finAuCentre(T, 16, 18, String(bits), 3, grisNombre(actif, 0));", "fin(T, 1, 1, 'LO-FI', 3, 15, 2); fin(T, 1, 18, String(dose), 3, 15);"],
    ['export function dessiner(T, { v, actif, force }, t) {', 'export function dessiner(T, { v, actif, force, dose }, t) {'],
    ["  const F = frequence(freq); let x = 48; petitAuCentre(T, x, 1, 'FREQ', grisMot(actif, 1));\n  if (!F[1]) finAuCentre(T, x, 9, F[0], 2, grisNombre(actif, 1)); else { const l = largeurFin(F[0], 2) + 6, g = grille(x - l / 2 + 0.5); fin(T, g, 9, F[0], 2, grisNombre(actif, 1)); petit(T, g + l - 4, 13, F[1], grisMot(actif, 1)); }\n  [[80, 'JITTER', gigue, 2], [112, 'MIX', mix, 3]].forEach(([x, nom, q, i]) => { petitAuCentre(T, x, 1, nom, grisMot(actif, i)); finAuCentre(T, x, 9, String(q), 2, grisNombre(actif, i)); });\n", ''],
  ],
  // LA SATURATION : sa sorte et sa dose ; ni biais ni mélange sur la DS.
  ampoule: [
    ["petitAuCentre(T, 16, 2, 'TYPE', grisMot(actif, 0));", "petitAuCentre(T, 16, 2, 'CLIP', grisMot(actif, 0));"],
    ["finAuCentre(T, 16, 9, FICHE.molettes[0].choix[type], 2, grisNombre(actif, 0));", "finAuCentre(T, 16, 9, dit, 2, grisNombre(actif, 0));"],
    ["petitAuCentre(T, 48, 2, 'GAIN', grisMot(actif, 1)); finAuCentre(T, 48, 9, (gain > 0 ? '+' : '') + Math.round(gain), 2, grisNombre(actif, 1));", "petitAuCentre(T, 48, 2, 'DRIVE', grisMot(actif, 1)); finAuCentre(T, 48, 9, String(dose), 2, grisNombre(actif, 1));"],
    ["  petitAuCentre(T, 80, 48, 'BIAS', grisMot(actif, 2)); finAuCentre(T, 80, 55, String(Math.round(biais)), 2, grisNombre(actif, 2));\n  petitAuCentre(T, 112, 48, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 55, String(Math.round(mix)), 2, grisNombre(actif, 3));\n  fin(T, 1, 32, 'SATURATION', 2, repos ? 15 : 6);", "  fin(T, 1, 44, 'DRIVE', 4, repos ? 15 : 6);"],
    ['export function dessiner(T, { v, actif, force }, t) {', 'export function dessiner(T, { v, actif, force, dit, dose }, t) {'],
  ],
  // LES MORCEAUX : la tonalité sans son cadre. La pochette, elle, est un objet : elle garde son bord.
  disques: [
    ['T.trait(cadre(99 - l, 55, l, 9), libre ? 7 : 3); ', ''],
  ],
  // L'ÉCHO : la DS n'a pas de dérive. Une molette sans nom ne s'écrit pas, ni son nombre.
  ricochets: [
    ['  FICHE.molettes.forEach(({ nom }, i) => {\n    petitAuCentre(T, 16 + i * 32, 44, nom, grisMot(actif, i));', '  FICHE.molettes.forEach(({ nom }, i) => {\n    if (!nom) return;\n    petitAuCentre(T, 16 + i * 32, 44, nom, grisMot(actif, i));'],
  ],
  // CHOISIR UN SON : la DS n'a pas de variations, et le volume se règle ailleurs. Il reste la famille, le ciel, le nom.
  ciel: [
    ['const fam = FAMILLES[f],', 'const fam = famille ?? FAMILLES[f],'],
    ['export function dessiner(T, { v, actif, nom, piste, sons }, t) {', 'export function dessiner(T, { v, actif, nom, piste, sons, famille }, t) {'],
    ['T.trait(cadre(x0, 1, l, 9), grisMot(actif, 0)); ', ''],
    ["cote(78, 'VARY', String(vary), 2); cote(112, 'DB', dB > 0 ? '+' + dB : String(dB), 3);", ''],
  ],
};
mkdirSync(`${ICI}dessins-ds`, { recursive: true });
for (const [nom, changes] of Object.entries(CHANGES)) {
  let s = readFileSync(`${ICI}dessins/${nom}.js`, 'utf8').replace(/from '\.\//g, "from '../dessins/");
  for (const [de, a] of changes) { if (!s.includes(de)) throw new Error(`${nom}.js : la ligne à changer n'y est plus : ${de.slice(0, 60)}`); s = s.replace(de, a); }
  writeFileSync(`${ICI}dessins-ds/${nom}.js`, `// Fabriqué par adapter.mjs à partir de dessins/${nom}.js : ne pas modifier à la main.\n${s}`);
  console.log(`dessins-ds/${nom}.js`);
}
