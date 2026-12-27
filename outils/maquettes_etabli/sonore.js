// Le son de chaque piste, tel que ses écrans le montrent. Rien ne sonne ici : c'est une maquette. Un instrument : les quarante
// réglages d'un son de la DS, et ce que l'Atelier a en plus (trois oscillateurs, deux filtres, trois enveloppes, quatre LFO, des
// liens, huit places d'effets ; l'accord et le niveau de chaque oscillateur, leur mélange). Une batterie : huit fûts. `r`, le son en cours ; `garde`, le dernier qu'on a gardé.
import { SONS } from './sons.js';
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), NOMS = Object.keys(SONS), rang = (l) => l.map((n) => NOMS.indexOf(n)).filter((i) => i >= 0), suite = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), copie = (x) => structuredClone(x);
/** Les neuf constellations de `ciel` : nappes, basses, claviers, solos, cloches, percussions, bruitages, textures, voix. */
export const FAMILLES = [suite(0, 10), suite(11, 21), suite(22, 33), rang(['Lead carré', 'Lead chant', 'Sync lead', 'Lead FM', 'Cuivres', 'Flûte', 'Orgue', 'Accordéon', 'Thérémine', 'Violon', 'Clarinette', '8 bits']), suite(47, 52), suite(53, 59), rang(['Laser', 'Souffle', 'Vagues', 'Oiseau', 'Robot']), rang(['Brume', 'Aube', 'Pad pulsé', 'Souffle', 'Vagues']), rang(['Chœur', 'Voix', 'Lead chant', 'Robot'])];
const TITRES = { 'Stab doux': 'AMBRE', 'Basse acide': 'ACID', Pluck: 'GOMME', Flûte: 'SIFFLEUR' };
export const titre = (i) => TITRES[NOMS[i]] ?? NOMS[i].toUpperCase();
export const TYPES = ['LP 12', 'LP 24', 'HP', 'BP', 'NOTCH', 'COMB', 'FORMANT'], KITS = ['TEK', '808', '909', 'BETON', 'FORGE', 'ACID', 'DUST', 'GLASS'];
/** Le rang de chaque LFO dans la liste des sources de la marionnette. */
export const LFOS = [0, 1, 9, 10];

const lin = (id, k = 1.27) => [(p) => Math.round(p[id] / k), (p, x) => { p[id] = Math.round(borne(x * k, 0, 127)); }], ms = (...ids) => [(p) => (p[ids[0]] ? +(10 ** ((p[ids[0]] / 127) * 4)).toPrecision(3) : 0), (p, x) => { for (const id of ids) p[id] = x <= 1 ? 0 : Math.round((127 * Math.log10(x)) / 4); }];
/** Quelle molette règle quoi, dans les quarante réglages. */
const LIENS = {
  iris: [lin(9), lin(10), lin(14), lin(15)], diapason: [lin(26, 0.7), [(p) => Math.round(p[21] / 1.27), (p, x) => { p[21] = p[17] = Math.round(x * 1.27); }], lin(38), lin(31)],
  spirographe: [[(p) => p[0], (p, x) => { p[0] = p[1] = x; }], [(p) => p[36] + 1, (p, x) => { p[36] = x - 1; }], lin(37, 2.54), lin(35)], montagnes: [ms(20), ms(21, 17), lin(22), ms(23, 19)], patineur: [[(p) => p[7], (p, x) => { p[7] = x; }], ms(6), lin(13), null],
};
const chaineDe = (...l) => Array.from({ length: 8 }, (_, i) => [...(l[i] ?? [0, 0, 0, 1])]);
function instrument(son, chaine) {
  const n = NOMS.indexOf(son); return {
    patch: [...SONS[son]], vary: 0, types: [1, 0], lfos: [[n % 2 ? 1 : 0, 3 + (n % 3)], [1, 5], [5, 6], [3, 1]], liens: [[0, [0, 3, 0, 2][n % 4], 34 + ((n * 7) % 30), 0], [4, 0, 25, 0], [1, 5, 0, 0], [6, 4, 0, 0]], chaine: copie(chaine), fx: [],
    autres: { 'spirographe:1': [1, 1, 0, 0], 'spirographe:2': [5, 3, 22, 0], 'kaleidoscope:0': [3, 50, 1, 20], 'kaleidoscope:1': [0, 30, 0, 0], 'kaleidoscope:2': [1, 62, 2, 40], 'boulier:0': [0, 0, 100, 0], 'boulier:1': [n % 2 ? 7 : 12, n % 3 ? 0 : 6, n % 2 ? 0 : 45, 0], 'boulier:2': [-12, 0, n % 4 === 1 ? 50 : 0, 0], 'iris:1': [100, 0, 0, 0], 'montagnes:1': [4, 320, 0, 260], 'montagnes:2': [400, 900, 40, 1200], 'patineur.3': 2 },
  };
}
const batterie = (chaine) => ({
  parapluie: [10, 2, 0, 45], chaine: copie(chaine), fx: [], kits: [0, 2, 1, 1, 0, 4, 7, 3], niveaux: [0, -6, -14, -12, -8, -5, -9, -16], panos: [0, 0, 15, -15, 0, -30, 40, 25],
  goutte: [[0, 50, 55, 10], [2, 60, 30, 70], [0, 80, 10, 90], [0, 75, 10, 90], [0, 65, 20, 85], [-5, 45, 20, 10], [3, 70, 15, 20], [0, 85, 5, 60]], ronds: [[60, 45, 0, 5], [70, 35, 30, 20], [80, 10, 40, 10], [60, 45, 50, 20], [65, 30, 60, 30], [40, 50, 30, 25], [70, 20, 50, 30], [50, 80, 60, 30]], ciseaux: Array.from({ length: 8 }, (_, i) => [0, [62, 48, 20, 55, 40, 70, 30, 88][i], 0, 85]), prises: [1, 2, 3, 4, 5, 6, 7, 8],
});
const piste = (nom, son, niveau, pano, ...fx) => { const c = chaineDe(...fx), r = instrument(son, c); return { nom, son, titre: titre(NOMS.indexOf(son)), niveau, pano, espace: [100, 20, 25], r, garde: copie(r) }; };
/** La chaîne : pour chaque place, l'effet (son rang chez `lampions`), sa dose, sa part, allumé. */
const depart = () => { const tambours = batterie(chaineDe([9, 70, 40, 1], [3, 40, 12, 1])); return [
  piste('CHORDS', 'Stab doux', -5, 0, [4, 80, 62, 1], [3, 100, 40, 1]), piste('BASS', 'Basse acide', -4, 0, [12, 60, 45, 1], [8, 60, 100, 1]), piste('ARP', 'Pluck', -9, -30, [1, 70, 45, 1], [3, 60, 25, 1]), piste('MELODY', 'Flûte', -6, 25, [1, 90, 40, 1], [4, 40, 30, 1], [3, 100, 35, 1]),
  { nom: 'DRUMS', titre: 'TEK', kit: true, niveau: 0, pano: 0, espace: [100, 5, 12], r: tambours, garde: copie(tambours) },
]; };
export const PISTES = depart();

/** Les huit instruments qu'une piste peut prendre : son nom, le dessin où elle en joue, son premier son. */
export const INSTRUMENTS = [{ nom: 'CHORDS', joue: 'joue-piano', son: 'Stab doux' }, { nom: 'BASS', joue: 'joue-contrebasse', son: 'Basse acide' }, { nom: 'ARP', joue: 'joue-harpe', son: 'Pluck' }, { nom: 'MELODY', joue: 'joue-trompette', son: 'Flûte' }, { nom: 'DRUMS', joue: 'joue-batterie', kit: true }, { nom: 'STRINGS', joue: 'joue-violon', son: 'Violon' }, { nom: 'VOICE', joue: 'joue-micro', son: 'Chœur' }, { nom: 'SAMPLES', joue: 'joue-platine', son: 'Robot' }];
PISTES.forEach((q, i) => { q.joue = INSTRUMENTS[i].joue; });
export const PISTES_MAX = 8;
/** Un morceau neuf : les cinq pistes du départ, et plus rien à défaire. */
export function recommencer() { PISTES.splice(0, PISTES.length, ...depart()); PISTES.forEach((q, i) => { q.joue = INSTRUMENTS[i].joue; }); avant.length = apres.length = 0; }
/** Une piste de plus, de cet instrument. Rend sa place ; -1 s'il y en a déjà huit. */
export function ajouter(k) {
  if (PISTES.length >= PISTES_MAX) return -1; const I = INSTRUMENTS[k], n = PISTES.filter((q) => q.nom.split(' ')[0] === I.nom).length, nom = n ? `${I.nom} ${n + 1}` : I.nom; let q;
  if (I.kit) { const r = batterie(chaineDe([9, 70, 40, 1])); q = { nom, titre: KITS[(n + 1) % KITS.length], kit: true, niveau: -3, pano: 0, espace: [100, 5, 12], r, garde: copie(r) }; } else q = piste(nom, I.son, -8, 0, [3, 60, 25, 1]);
  q.joue = I.joue; PISTES.push(q); return PISTES.length - 1;
}
/** La même, une seconde fois. */
export function doubler(i) { if (PISTES.length >= PISTES_MAX) return -1; const q = copie(PISTES[i]), base = q.nom.split(' ')[0]; q.nom = `${base} ${PISTES.filter((p) => p.nom.split(' ')[0] === base).length + 1}`; PISTES.push(q); return PISTES.length - 1; }
/** Retirer une piste (il en reste toujours une), et la remettre à sa place si on se ravise. */
export const retirer = (i) => (PISTES.length > 1 ? PISTES.splice(i, 1)[0] : null), remettre = (i, q) => { PISTES.splice(i, 0, q); };

/** Les quatre valeurs d'un écran ; `k` : lequel des oscillateurs, des filtres, des fûts… `r` : le son en cours, ou le gardé. */
export function lire(q, f, k = 0, r = q.r) {
  if (q.kit) { if (f === 'verres') return [k, r.kits[k], r.niveaux[k], r.panos[k]]; const v = r[f]; return Array.isArray(v?.[0]) ? v[k] : v ?? null; }
  if (f === 'bateau') { const l = r.liens.find((x) => x[0] === LFOS[k]); return [...r.lfos[k], l ? Math.abs(l[2]) : 0, l ? l[1] : 0]; } if (f === 'marionnette') return r.liens[k]; if (f === 'ciel') return [...place(q), r.vary, q.niveau]; if (r.autres[`${f}:${k}`]) return r.autres[`${f}:${k}`]; if (LIENS[f]) return LIENS[f].map((l, i) => (l ? l[0](r.patch) : r.autres[`${f}.${i}`])); return null;
}
export function ecrire(q, f, k, i, x) {
  const r = q.r; if (q.kit) { if (f === 'verres') { if (i) [r.kits, r.niveaux, r.panos][i - 1][k] = x; } else lire(q, f, k)[i] = x; return; }
  if (f === 'bateau') { if (i < 2) { r.lfos[k][i] = x; return; } let l = r.liens.find((y) => y[0] === LFOS[k]); if (!l) { l = r.liens.find((y) => !y[2]) ?? r.liens[3]; l[0] = LFOS[k]; l[2] = 40; } if (i === 2) l[2] = (Math.sign(l[2]) || 1) * x; else l[1] = x; return; }
  if (f === 'marionnette') { r.liens[k][i] = x; return; } if (f === 'ciel') { if (i === 0) prendre(q, FAMILLES[x][0], x); else if (i === 1) prendre(q, FAMILLES[place(q)[0]][x], place(q)[0]); else if (i === 2) varier(q, x); else q.niveau = x; return; }
  if (r.autres[`${f}:${k}`]) { r.autres[`${f}:${k}`][i] = x; if (f === 'kaleidoscope') onde(q, k, 5); if (f === 'boulier' && i === 3) for (const j of [0, 1, 2]) r.autres[`boulier:${j}`][3] = x; return; } const l = LIENS[f]?.[i]; if (l) l[1](r.patch, x); else r.autres[`${f}.${i}`] = x;
}
/** Toucher à la table, c'est choisir la table : l'oscillateur la prend pour onde. */
function onde(q, k, x) { if (k) q.r.autres[`spirographe:${k}`][0] = x; else q.r.patch[0] = q.r.patch[1] = x; }

export const place = (q) => { const n = NOMS.indexOf(q.son); if (FAMILLES[q.famille]?.includes(n)) return [q.famille, FAMILLES[q.famille].indexOf(n)]; const f = FAMILLES.findIndex((l) => l.includes(n)); return [f, FAMILLES[f].indexOf(n)]; };
/** Prendre un son : tous les onglets changent d'un coup ; les effets restent, ils sont à la piste. */
export function prendre(q, n, famille) { q.son = NOMS[n]; q.famille = famille; q.titre = titre(n); const { chaine, fx } = q.r; q.r = { ...instrument(q.son, chaine), fx }; q.garde = copie(q.r); }
export function voisin(q, d) { if (q.kit) { const k = KITS.indexOf(q.titre); prendreKit(q, (k + d + 8) % 8); return; } const [f, k] = place(q), l = FAMILLES[f]; prendre(q, l[(k + d + l.length) % l.length], f); }
export function prendreKit(q, k) { q.titre = KITS[k]; q.r.kits = q.r.kits.map(() => k); q.r.goutte = q.r.goutte.map((v, i) => [v[0], borne(v[1] + ((k * 13 + i * 7) % 21) - 10, 0, 100), borne((k * 17 + i * 9) % 70, 0, 100), v[3]]); q.garde = copie(q.r); }
/** Une autre version du même son : ce qui fait son caractère s'écarte un peu. */
export function varier(q, x) { q.r.vary = x; if (q.kit) { q.r.goutte = q.garde.goutte.map((v, i) => v.map((y, j) => (j ? Math.round(borne(y + Math.sin(i * 7 + j * 3 + x * 5) * x * 4, 0, 100)) : y))); return; } q.r.patch = q.garde.patch.map((v, id) => ([5, 9, 10, 14, 15, 17, 21, 22, 26, 37].includes(id) ? Math.round(borne(v + Math.sin(id * 7 + x * 3) * (8 + x * 4), 0, 127)) : v)); }
export const garder = (q) => { q.r.vary = 0; q.garde = copie(q.r); };

/** Ce que porte chaque onglet : de quoi dire lequel on a touché. */
const autres = (r, ...f) => Object.entries(r.autres).filter(([k]) => f.some((n) => k.startsWith(n))), ids = (r, ...l) => l.map((i) => r.patch[i]);
const PORTE = { source: (r) => [ids(r, 0, 1, 35, 36, 37), autres(r, 'spirographe', 'kaleidoscope', 'boulier')], tone: (r) => [ids(r, 9, 10, 14, 15, 26, 38, 31), autres(r, 'iris'), r.types], shape: (r) => [ids(r, 6, 7, 13, 20, 21, 22, 23), autres(r, 'montagnes', 'patineur')], motion: (r) => [r.lfos, r.liens], effects: (r) => [r.chaine, r.fx], hit: (r) => [r.goutte, r.ronds], feel: (r) => r.parapluie, sample: (r) => [r.ciseaux, r.prises], kit: (r) => [r.kits, r.niveaux, r.panos] };
export const change = (q, id) => { const p = PORTE[q.kit && id === 'pick' ? 'kit' : id]; return !!p && JSON.stringify(p(q.r)) !== JSON.stringify(p(q.garde)); }, changeTout = (q) => JSON.stringify({ ...q.r, vary: 0 }) !== JSON.stringify({ ...q.garde, vary: 0 });

/** Défaire : l'état d'avant chaque geste. */
const avant = [], apres = []; let dernier = 0; const etatDe = (q) => copie({ son: q.son, famille: q.famille, titre: q.titre, niveau: q.niveau, pano: q.pano, r: q.r, garde: q.garde });
export const retenir = (q) => { apres.length = 0; dernier = performance.now(); avant.push([q, etatDe(q), dernier]); if (avant.length > 60) avant.shift(); };
/** D'une pile à l'autre : l'état d'aujourd'hui s'y garde, celui d'alors revient. Une piste retirée depuis ne compte plus. */
const rendre = (de, vers) => { let l; do l = de.pop(); while (l && !PISTES.includes(l[0])); if (l) { vers.push([l[0], etatDe(l[0]), l[2]]); Object.assign(l[0], l[1]); } return l?.[0]; };
export const defaire = () => rendre(avant, apres), refaire = () => rendre(apres, avant);
const vivant = (p) => p.filter((l) => PISTES.includes(l[0]));
export const aDefaire = () => vivant(avant).length, aRefaire = () => vivant(apres).length, quand = () => vivant(avant).at(-1)?.[2] ?? 0, dernierGeste = () => dernier, oublier = () => { apres.length = 0; };
