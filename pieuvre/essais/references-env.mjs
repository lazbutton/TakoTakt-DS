// Les images que l'essai des dessins de Son › ENV, LFO et du phare attend (planche_env.c, commun_env.h) : la maquette les dessine
// elle-même, avec les vraies lois du synthé à la place des siennes.
//   node references-env.mjs [--verifier]
//
// Ce que la maquette dit autrement que le jeu, et qui est changé ici, à la lecture de ses modules (aucun de ses fichiers ne l'est) :
// - montagnes : ses pentes sont des S ; celles du synthé sont une droite et deux exponentielles (un millième en leur durée), la courbe
//   par-dessus tout, plat compris (env_lue) ; le wagon attend la tenue ; une attaque de « 0 ms » en dure une ;
// - bateau : neuf vitesses ; le jeu les a toutes, la longueur des vagues va de l'une à l'autre ; le triangle part d'en haut ;
// - phare : PAN va jusqu'à 50, 64 dans le jeu.
import { registerHooks } from 'node:module';
const LOIS = {
  'dessins-ds/montagnes.js': [
    [/\/\*\* `c` : la courbe.*\nconst pente = .*\n/, `const lue = (e, c) => e + c * e * (1 - e), chute = (u) => (Math.exp(-6.907755 * u) - 0.001) / 0.999;
const suite = (xa, ya, xb, yb, k) => Array.from({ length: 65 }, (_, i) => { const u = (i / 64) ** 2; return [mel(xa, xb, u), yb + (ya - yb) * k(u)]; });
const monte = (xa, ya, xb, yb, c) => suite(xa, ya, xb, yb, (u) => 1 - lue(u, c));
const tombe = (xa, ya, xb, yb, m, c) => suite(xa, ya, xb, yb, (u) => (lue(m, c) < 0.998 ? (lue(m + (1 - m) * chute(u), c) - lue(m, c)) / (1 - lue(m, c)) : chute(u)));
const lache = (xa, ya, xb, yb, m, c) => suite(xa, ya, xb, yb, (u) => (lue(m, c) > 0.002 ? lue(m * chute(u), c) / lue(m, c) : chute(u)));\n`],
    ['s / 100)), la', 'lue(s / 100, courbe))), la'], ['...pente(xs - la, SOL - 1, xs, CIME, courbe)', '...monte(xs - la, SOL - 1, xs, CIME, courbe)'],
    ['...pente(xs + lt, CIME, xs + lt + ld, plat, courbe)', '...tombe(xs + lt, CIME, xs + lt + ld, plat, s / 100, courbe)'],
    ['...pente(xr, plat, xr + lr, SOL - 1, courbe)', '...lache(xr, plat, xr + lr, SOL - 1, s / 100, courbe)'],
    ['ms < a + d ? mel(xs, xs + lt + ld, (ms - a) / d) : mel(xs + lt + ld, xr, borne((ms - a - d) / Math.max(1, tenue - a - d)))',
      'ms < a + h ? mel(xs, xs + lt, (ms - a) / h) : ms < a + h + d ? mel(xs + lt, xs + lt + ld, (ms - a - h) / d) : mel(xs + lt + ld, xr, borne((ms - a - h - d) / Math.max(1, tenue - a - h - d)))'],
    ["function voie(v, [tenue = 0, courbe = 0] = []) {\n", "function voie(v, [tenue = 0, courbe = 0] = []) {\n  const h = tenue; v = v.map((q, i) => (i === 2 ? q : Math.max(1, q)));\n"],
  ],
  'dessins-ds/bateau.js': [
    ['q < 0.25 ? q * 4 : q < 0.75 ? 2 - q * 4 : q * 4 - 4', 'q < 0.5 ? 1 - q * 4 : q * 4 - 3'],
    ['/** L\'onde à la phase p', 'const longs = (r) => { const L = [120, 106, 94, 82, 70, 58, 48, 40, 34, 34], k = Math.floor(r); return mel(L[k], L[k + 1], r - k); }, tour = (r) => 2 ** (7 - r);\n/** L\'onde à la phase p'],
    ['long = [120, 106, 94, 82, 70, 58, 48, 40, 34][r], phase = pas(t) / PAS[r];', 'long = longs(r), phase = pas(t) / tour(r);'], ['l2 = [120, 106, 94, 82, 70, 58, 48, 40, 34][r2]', 'l2 = longs(r2)'], ['pas(t) / PAS[r2]', 'pas(t) / tour(r2)'],
  ],
  'maquette/pages.js': [
    ['return V.reduce((m, v, k) => (Math.abs(Math.log(v / temps)) < Math.abs(Math.log(V[m] / temps)) ? k : m), 0);', 'return Math.min(8, Math.max(0, 5 - Math.log2(temps)));'],
    ['v: [p.pan.v * 2,', 'v: [(p.pan.v * 100) / 64,'],
  ],
};
registerHooks({
  load(url, ctx, suivant) {
    const r = suivant(url, ctx), c = Object.keys(LOIS).find((k) => url.endsWith(k)); if (!c) return r;
    let s = r.source.toString(); for (const [de, vers] of LOIS[c]) { const n = s.replace(de, () => vers); if (n === s) throw new Error(`${c} a changé : « ${de} » n'y est plus`); s = n; } return { ...r, source: s };
  },
});
const { fini, planche } = await import('./planche.mjs'), O = await import('../maquette/outils.js'), { secondes } = await import('../maquette/dessins/musique.js');
const { preparer, rendre } = await import('../maquette/pages.js'), { PAGES } = await import('../maquette/planche.mjs'), { neuf } = await import('../maquette/morceau.js'); await preparer();
const D = { dossier: 'dessins-ds' }, copier = (E, F) => { E.q.set(F.q); };
const quand = (p, tempo) => (p === undefined ? {} : { t: secondes(p, tempo) });

// --- Les montagnes : les réglages de 0 à 127, comme dans le son ; p : la place en lecture (CHORDS : une note à 0, 6 et 10)
const ms = (p) => 10 ** ((4 * p) / 127), forme = ([a, d, s, r, h = 0, c = 0]) => ({ v: [ms(a), ms(d), (s * 100) / 127, ms(r)], forme: [h ? ms(h) : 0, c / 64] });
const montagnes = (nom, e, actif, { autres = [], tout = false, dits, p } = {}) => planche(`env-montagnes-${nom}`, (E) => O.dessin(E, 'montagnes', 4, 18, { ...forme(e), autres: autres.map(forme), actif, tout, noms: tout ? ['HOLD', 'CURVE', 'VEL', 'AMOUNT'] : ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'], dits: dits ?? e.slice(0, 4).map(String), ...quand(p) }, D));
montagnes('repos', [50, 70, 110, 60], -1); montagnes('attaque', [100, 70, 110, 60], 0, { autres: [[40, 70, 80, 60]] }); montagnes('nulle', [0, 0, 0, 0], 1);
montagnes('au-plus-long', [127, 127, 64, 127, 127], 2, { autres: [[0, 100, 0, 0, 0, -64], [90, 20, 127, 90, 60, 63]] }); montagnes('ronde', [60, 90, 70, 90, 74, 63], 1, { tout: true, dits: ['127', '+63', '40', '52'] });
montagnes('creuse', [60, 90, 70, 90, 0, -64], 1, { tout: true, dits: ['OFF', '-64', '0', '+24'] }); montagnes('plein', [20, 90, 127, 30], 3); montagnes('percussion', [0, 80, 0, 80, 0, -30], -1);
montagnes('joue-monte', [90, 70, 100, 60], -1, { p: 0.8 }); montagnes('joue-tenue', [30, 80, 100, 60, 80], -1, { p: 2 }); montagnes('joue-plat', [50, 60, 90, 80], 2, { p: 9 }); montagnes('joue-retombe', [30, 60, 90, 110], 3, { p: 10.4 });

// --- Le bateau : la forme (dans l'ordre de la maquette), le rang de la vitesse, la dose
const bateau = (nom, v, actif, lfo, vers, dits, { autre, p = 1.1 } = {}) => planche(`env-bateau-${nom}`, (E) => O.dessin(E, 'bateau', 4, 18, { v: [...v, 0], actif, lfo, vers, dits, ...(autre ? { autre } : {}), ...quand(p) }, D));
bateau('sinus', [0, 6, 22], -1, 1, 'PITCH', ['SINE', '3.8 HZ']); bateau('triangle', [1, 5, 70], 0, 1, 'FILTER', ['TRI', '1/4']); bateau('carre', [2, 6.5, 50], 1, 2, 'WIDTH', ['SQUARE', '6.0 HZ'], { p: 3.3 });
bateau('scie', [4, 4, 100], 2, 2, 'VOLUME', ['SAW', '1/2'], { autre: [1, 7, 40] }); bateau('rampe', [3, 7, 60], 3, 1, 'FM', ['RAMP', '1/16'], { p: 5.7 }); bateau('hasard', [5, 7, 60], -1, 1, 'PAN', ['RANDOM', '1/16'], { p: 4.25 });
bateau('derive', [7, 6, 70], 0, 2, 'PITCH', ['DRIFT', '1/8'], { p: 7 }); bateau('pompe', [8, 5, 100], 2, 1, 'VOLUME', ['PUMP', '1/4'], { autre: [7, 8, 30], p: 2.5 });
bateau('rien', [0, 3, 0], -1, 2, 'NOTHING', ['TRI', '0.1 HZ']); bateau('lent', [0, 0, 100], 1, 1, 'FILTER', ['SINE', '4 BARS'], { p: 60 }); bateau('vite', [1, 8, 100], 1, 1, 'FILTER', ['TRI', '1/32'], { autre: [0, 7, 60] });   // (un créneau en pointillé : la maquette y saute en biais, ses tirets glissent d'un point à chaque saut)

// --- Le phare : PAN (−64 à 63), STEREO, ECHO, VOLUME (0 à 127)
const phare = (nom, [pan, st, ec, vo], actif, piste, dit, p = 16.7, force = 0.67) => planche(`env-phare-${nom}`, (E) => O.dessin(E, 'phare', 4, 18, { v: [(pan * 100) / 64, (st * 200) / 127, (ec * 100) / 127, (vo * 100) / 127], actif, piste, dit, force, t: secondes(p) }, { ...D, mots: { 1: 'STEREO', 3: 'VOLUME' } }));
phare('repos', [0, 64, 60, 60], -1, 'BASS'); phare('gauche', [-64, 92, 0, 58], 0, 'ARP', 'L64'); phare('droite', [40, 127, 127, 127], 2, 'MELODY', '127'); phare('face', [0, 127, 90, 40], 1, 'CHORDS', '127'); phare('rien', [0, 0, 0, 0], 3, 'ARP', '0');
phare('joue', [20, 40, 100, 80], -1, 'BASS', undefined, 18.9, 0.95); phare('etroit', [-20, 6, 80, 100], 1, 'BASS', '6');

// --- Les pages entières, écran du haut : l'état de planche.mjs, aux valeurs du jeu
const page = (nom, etat, regler = () => {}) => planche(`env-page-${nom}`, (E) => { const S = neuf(); PAGES[etat].etat(S); regler(S.M.pistes[S.piste].son.p); copier(E, rendre(S).haut); });
page('son-env', 'son-env'); page('son-env-tenue', 'son-env-tenue', (p) => { p.at.v = 138; }); page('son-env-filtre', 'son-env-filtre');
page('son-env-hauteur', 'son-env-hauteur'); page('son-lfo', 'son-lfo'); page('son-lfo-2', 'son-lfo-2'); page('son-plus-pan', 'son-plus-pan');
fini();
