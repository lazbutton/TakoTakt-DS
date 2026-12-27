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
  // LE FILTRE : sur la DS, la piste et le nom du son sont écrits sous le dessin ; pas de cartouche vide.
  iris: [
    ['const ou = bref(piste, 36), l = largeurPetit(ou) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, ou, 7);', 'if (piste) { const ou = bref(piste, 36), l = largeurPetit(ou) + 6; T.trait(cadre(127 - l, 1, l, 9), 7); petit(T, 130 - l, 3, ou, 7); }'],
  ],
  // LES ENVELOPPES : la DS en a deux par son, celle du volume et celle du filtre. Celle où est la croix est la voie ; l'autre
  // passe derrière, en pointillé (`autre`).
  montagnes: [
    ['export function dessiner(T, { v, actif }, t) {', 'export function dessiner(T, { v, actif, autre }, t) {'],
    ['  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);\n', '  T.trait([[0, SOL], [127, SOL]], libre ? 5 : 3);\n  if (autre) voie(autre).P.forEach((q) => T.trait(q, 5, { tirets: [1, 2] }));\n'],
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
