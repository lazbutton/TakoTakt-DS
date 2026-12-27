// Le morceau : cinq pistes, quatre accords, un train de parties. Ici, ce qu'il est, ce qu'on en fait, ce qu'on défait, et ce que
// le fil du son en reçoit. L'app n'écrit jamais dans le dos de personne : ce qu'elle propose reste à part tant qu'on ne l'a pas pris.
import * as O from './theorie.js';
import { FAMILLES, KITS, SONS } from './sons.js';

const N = (l) => l.map(([p, d, l_, f = 0.85]) => ({ p, d, l: l_, f }));
/** Les effets qu'une piste reçoit : les écrans d'effets, et leurs quatre valeurs. */
const FX = (...l) => l.map(([nom, ...v]) => ({ nom, v }));
const DEPART = () => ({
  nom: 'OCTOPUS', tempo: 140, ton: 6, accords: [0, 1, 2, 5], voix: 3, ici: 3, vague: [13, 1, 110, 1],
  pistes: [
    { nom: 'CHORDS', titre: 'AMBRE', son: 'Stab doux', volume: -5, n: 16, notes: N([[0, 6, 6, 0.9], [6, 6, 4, 0.7], [10, 4, 6, 0.8]]), effets: FX(['cathedrale', 2, 70, 2.4, 40], ['poissons', 1, 0.6, 50, 40]) },
    { nom: 'BASS', titre: 'ACID', son: 'Basse acide', volume: -5, n: 16, notes: N([[0, -14, 2, 1], [3, -14, 1, 0.6], [4, -7, 1, 0.75], [6, -12, 2, 0.8], [8, -14, 2, 1], [11, -10, 1, 0.7], [12, -7, 1, 0.8], [14, -15, 2, 0.9]]), effets: FX(['herisson', 1, 14, 10, 45], ['cafe', 1, 2400, 30, 20]) },
    { nom: 'ARP', titre: 'GOMME', son: 'Pluck', volume: -5, n: 16, notes: N([0, 2, 4, 7, 4, 2, 0, 4].map((d, i) => [i * 2, d, 1.5, i % 2 ? 0.6 : 0.9])), effets: FX(['ricochets', 321, 46, 12, 45], ['cathedrale', 2, 60, 1.8, 25]) },
    { nom: 'MELODY', titre: 'SIFFLEUR', son: 'Flûte', volume: -6, n: 16, notes: N([[0, 2, 3, 0.9], [3, 4, 1, 0.7], [4, 6, 3, 0.85], [7, 7, 2, 0.95], [9, 6, 2, 0.8], [11, 4, 1, 0.7]]), effets: FX(['ricochets', 321, 42, 0, 40], ['cathedrale', 4, 80, 3, 35]) },
    { nom: 'DRUMS', titre: 'TEK', kit: true, volume: 0, n: 16, coups: ['9...9...9...9...', '....9.......9...', '..7...7...7...7.', '..........7.....', '............8...', '..............67', '...6..5....6....', '5...5...5...5...'], effets: FX(['ampoule', 1, 6, 10, 40], ['cathedrale', 0, 30, 0.4, 12]) },
  ],
  parties: [{ nom: 'INTRO', mesures: 8, energie: 25 }, { nom: 'VERSE', mesures: 16, energie: 45 }, { nom: 'BUILD', mesures: 8, energie: 70 }, { nom: 'DROP', mesures: 16, energie: 100 }],
  coupees: [0, 0, 0, 0, 0], seule: -1,
});
export let M = DEPART();
const copie = (x) => JSON.parse(JSON.stringify(x));

// --- Défaire ------------------------------------------------------------------------------------------------------------
const passe = [], futur = []; let geste = null, dernier = 0;
/** Avant de changer quelque chose. Le même geste continu (`cle`) ne se garde qu'une fois. */
export function garder(quoi, cle = null) { if (cle && cle === geste) return; geste = cle; futur.length = 0; dernier = performance.now(); passe.push({ quoi, M: copie(M), t: dernier }); if (passe.length > 80) passe.shift(); }
export const finGeste = () => { geste = null; };
const rendre = (d, vers) => { vers.push({ quoi: d.quoi, M: copie(M), t: d.t }); const { voix, ici } = M; M = d.M; M.voix = Math.min(voix, M.pistes.length - 1); M.ici = Math.min(ici, M.parties.length - 1); proposition = null; return d.quoi; };
export function defaire() { const d = passe.pop(); return d ? rendre(d, futur) : null; }
/** Refaire ce qu'on vient de défaire : tant qu'on n'a rien changé depuis. */
export function refaire() { const d = futur.pop(); return d ? rendre(d, passe) : null; }
/** De quoi tenir un seul fil avec les sons : s'il y a à défaire, à refaire, et de quand date le dernier geste gardé. */
export const aDefaire = () => passe.length, aRefaire = () => futur.length, quand = () => passe.at(-1)?.t ?? 0, dernierGeste = () => dernier, oublier = () => { futur.length = 0; };
export function reprendre(x) { if (x?.pistes?.length !== 5 || x.accords?.length !== 4 || !x.parties?.length) return; M = { ...DEPART(), ...x }; for (const q of M.pistes) for (const n of q.notes ?? []) delete n.neuf; }
export function recommencer() { garder('SONG'); M = DEPART(); proposition = null; }

// --- Ce que l'app propose -------------------------------------------------------------------------------------------------
/** Ce qu'on lui a demandé (IDEAS, VARY, DOUBLE) : on l'entend, en pointillé, jusqu'à ce qu'on le garde ou qu'on revienne. */
export let proposition = null;
export function proposer(neuf) { const i = M.voix; if (!proposition || proposition.i !== i) { garder('IDEA'); proposition = { i, avant: copie(M.pistes[i]) }; } Object.assign(M.pistes[i], neuf); }
export function garderIdee() { if (!proposition) return; for (const q of M.pistes[proposition.i].notes ?? []) delete q.neuf; proposition = null; }
export function revenir() { if (!proposition) return; M.pistes[proposition.i] = proposition.avant; proposition = null; passe.pop(); }
/** Ce qu'elle glisse d'elle-même au bout de la ligne : une fin, de la place pour le kick, une réponse. */
export function suggestion() {
  const q = M.pistes[M.voix]; if (q.kit || proposition) return null;
  if (q.nom === 'BASS') return O.degager(q.notes, kit().coups) ?? (q.n < 32 ? O.repondre(q.notes, q.n) : null); if (q.nom === 'CHORDS') return q.n < 32 && q.notes.length > 1 ? O.repondre(q.notes, q.n) : null;
  return O.finir(q.notes, q.n) ?? (q.n < 32 && q.notes.length > 1 ? O.repondre(q.notes, q.n) : null);
}
/** La prendre, tout entière ou une seule note. */
export function prendre(s, une = null) { garder('NOTES'); const q = M.pistes[M.voix]; if (s.ote) { const o = [s.ote].flat().map((x) => x.p); q.notes = q.notes.filter((x) => !o.includes(x.p)); } if (s.n) q.n = s.n; q.notes = [...q.notes, ...(une ? [une] : s.notes)].sort((a, b) => a.p - b.p); }
export const accord = (k) => O.ACCORDS[M.accords[k]];
export function meilleurAccord(k) { const q = M.pistes.find((x) => x.nom === 'MELODY') ?? M.pistes.find((x) => !x.kit) ?? { n: 16, notes: [] }, notes = q.n > 16 ? q.notes.filter((x) => Math.floor(x.p / 16) === k % (q.n / 16)) : q.notes, a = O.mieux(M.accords.map((i) => O.ACCORDS[i]), k, notes); return a ? O.ACCORDS.indexOf(a) : -1; }
export const suite = () => O.partieSuivante(M.parties);
/** La batterie du morceau : la première piste qui en est une. */
export const kit = () => M.pistes.find((q) => q.kit) ?? { coups: Array(8).fill('................') };
// --- Les pistes : une de plus, une de moins. Ce qu'on avait de quoi défaire ne vaut plus : la maquette l'oublie. -----------------
export function ajouterPiste(nom, estKit, modele = null) { M.pistes.push(modele ? { ...copie(modele), nom } : estKit ? { nom, titre: 'TEK', kit: true, volume: 0, n: 16, coups: Array(8).fill('................'), effets: [] } : { nom, titre: '', son: 'Flûte', volume: -6, n: 16, notes: [], effets: [] }); passe.length = futur.length = 0; proposition = null; }
export function retirerPiste(i) { const [q] = M.pistes.splice(i, 1); M.voix = Math.min(M.voix, M.pistes.length - 1); passe.length = futur.length = 0; proposition = null; return q; }
export function remettrePiste(i, q) { M.pistes.splice(i, 0, q); passe.length = futur.length = 0; }

// --- Pour le fil du son ----------------------------------------------------------------------------------------------------
/** Les notes d'une piste à un pas des quatre mesures : ce qu'on y a écrit, passé par l'accord du moment. */
export function midi(q, d, p) { const a = accord(Math.floor(p / 16) % 4); if (q.nom === 'CHORDS') return O.plaque(a, d, M.ton); return [O.sensible(O.hauteur(d + (q.nom === 'MELODY' ? 0 : O.deplacement(a)), M.ton), a, M.ton)]; }
export function evenements(i) {
  const q = M.pistes[i], E = []; for (let b = 0; b < 64; b += q.n) { if (q.kit) q.coups.forEach((c, fut) => { for (let s = 0; s < q.n; s++) if (c[s] && c[s] !== '.') { const r = q.rolls?.[`${fut}-${s}`] ?? 1; for (let k = 0; k < r; k++) E.push({ p: b + s + k / r, fut, f: (+c[s] / 9) * (k ? 0.75 : 1) }); } }); else for (const x of q.notes) if (x.p < q.n) E.push({ p: b + x.p, n: midi(q, x.d, b + x.p), l: Math.max(0.4, x.l * (q.nom === 'BASS' && x.l < 1.5 ? 1.02 : 0.94)), f: x.f }); }
  return E.sort((a, b) => a.p - b.p);
}
const FORCE = [1.45, 0.62, 4.4, 2.2, 1.3];
export const jouent = (i) => (M.seule >= 0 ? M.seule === i : !M.coupees[i]);
export const pourPiste = (i) => { const q = M.pistes[i]; return { piste: i, ev: evenements(i), volume: jouent(i) ? FORCE[i] * 10 ** (q.volume / 20) : 0, effets: q.effets, ...(q.kit ? { numero: q.numero ?? 0 } : { patch: q.patch ?? SONS[q.son] }) }; };
export const patchDe = (i) => (M.pistes[i].patch ??= [...SONS[M.pistes[i].son]]);
/** Le son d'après dans sa famille ; pour la batterie, le kit d'après. */
export function autreSon(i) { const q = M.pistes[i]; garder('SOUND'); if (q.kit) { q.numero = ((q.numero ?? 0) + 1) % KITS.length; q.titre = KITS[q.numero]; return; } const l = FAMILLES[q.nom], k = (l.indexOf(q.son) + 1) % l.length; q.son = l[k]; q.titre = l[k]; delete q.patch; }
export const profondeur = () => passe.length;
export const pourParties = () => M.parties.map((p) => ({ mesures: p.mesures, jouent: O.quiJoue(p), energie: O.clarte(p), monte: O.monte(p) }));
