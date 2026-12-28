// Les réglages : ce qu'on lit, ce qu'on écrit, comment il se dit, et quel dessin le montre. Les quarante du son sont ceux du synthé de
// la DS, à leur rang ; les vingt-cinq effets et leurs quatre molettes viennent de leurs dessins (FICHE).
const signe = (v) => (v > 0 ? `+${v}` : String(v)), hz = (v) => { const f = 20 * 2 ** (v * 0.0785); return f >= 1000 ? `${(f / 1000).toFixed(1)}K` : String(Math.round(f)); };
export const enMs = (v) => 10 ** ((4 * v) / 127); const ms = (v) => { const m = enMs(v); return m >= 1000 ? `${(m / 1000).toFixed(1)}S` : String(Math.round(m)); };
const ONDES = ['SAW', 'SQUARE', 'TRI', 'SINE', 'NOISE'], c = (id, nom, choix) => ({ id, nom, choix }), n = (id, nom, a = 127, dit = null) => ({ id, nom, de: 0, a, dit });
export const GROUPES = {
  OSC: [c(0, 'OSC 1', ONDES), c(1, 'OSC 2', ONDES), n(2, 'SEMI', 48, (v) => signe(v - 24)), n(3, 'DETUNE', 100, (v) => signe(v - 50)), n(4, 'MIX'), n(5, 'WIDTH'), n(6, 'GLIDE', 127, (v) => (v ? String(v) : 'OFF')), c(7, 'MODE', ['POLY', 'MONO', 'LEGATO'])],
  FILTER: [c(8, 'TYPE', ['LP', 'BP', 'HP']), n(9, 'CUTOFF', 127, hz), n(10, 'RESO'), n(11, 'ENV', 127, (v) => signe(v - 64)), n(12, 'KEY'), n(13, 'VEL'), n(14, 'DRIVE'), n(15, 'NOISE')],
  ENV: [n(20, 'ATTACK', 127, ms), n(21, 'DECAY', 127, ms), n(22, 'SUSTAIN'), n(23, 'RELEASE', 127, ms), n(16, 'F ATT', 127, ms), n(17, 'F DEC', 127, ms), n(18, 'F SUS'), n(19, 'F REL', 127, ms)],
  LFO: [c(24, 'SHAPE', ['TRI', 'SQUARE', 'SAW', 'RANDOM', 'SINE']), n(25, 'RATE'), n(26, 'PITCH'), n(27, 'FILTER'), n(28, 'WIDTH'), n(39, 'TREMOLO'), n(29, 'VOLUME'), n(30, 'PAN', 127, (v) => (v === 64 ? 'C' : v < 64 ? `L${64 - v}` : `R${v - 64}`))],
  MORE: [c(32, 'COLOR', ['MIX', 'SYNC', 'FM', 'RING']), n(33, 'FM'), n(34, 'MOD ENV', 127, (v) => signe(v - 64)), n(35, 'SUB'), c(36, 'UNISON', ['1', '2', '3', '4']), n(37, 'SPREAD'), n(38, 'STEREO')],
};
export const PAR_ID = Object.fromEntries(Object.values(GROUPES).flat().map((q) => [q.id, q]));
/** Le dessin d'un groupe : lequel, et ses valeurs. `p` : les quarante réglages, tels qu'on les entend ; `id` : celui qu'on règle. */
export function dessinDuSon(g, p, id) {
  const cent = (v) => Math.round(v / 1.27), rang = GROUPES[g].findIndex((q) => q.id === id), bas = rang >= 4, a = rang < 0 ? -1 : rang % 4, R = GROUPES[g].slice(bas ? 4 : 0, bas ? 8 : 4), rangee = { noms: R.map((q) => q.nom), dits: R.map((q) => direId(q, p[q.id])) };
  if (g === 'OSC') return id === 6 || id === 7 ? ['patineur', { v: [p[7], (p[6] / 127) * 1000, 100, 0], dit: direId(PAR_ID[6], p[6]), actif: id === 7 ? 0 : 1 }, 'dessins-ds', { 2: '', 3: '' }] : ['balance', { v: [p[0], p[1], p[2] - 24, p[3] - 50], mix: cent(p[4]), large: cent(p[5]), actif: a, ...(bas ? rangee : {}) }, 'dessins-neufs'];
  if (g === 'FILTER') return ['iris', { v: [cent(p[9]), cent(p[10]), cent(p[14]), cent(p[15])], actif: { 9: 0, 10: 1, 14: 2, 15: 3 }[id] ?? -1, dits: [hz(p[9]), String(p[10]), String(p[14]), String(p[15])], nom: '', piste: '' }, 'dessins-ds'];
  if (g === 'ENV') { const E = (k) => ({ v: [enMs(p[k]), enMs(p[k + 1]), cent(p[k + 2]), enMs(p[k + 3])], forme: [0, 0] }), dv = bas ? 16 : 20; return ['montagnes', { ...E(dv), autres: [E(bas ? 20 : 16)], actif: a, tout: bas, ...rangee }, 'dessins-ds']; }
  if (g === 'LFO') { const but = [26, 27, 28, 39], fort = but.reduce((m, k) => (p[k] > p[m] ? k : m), 26), vise = but.includes(id) ? id : fort; return ['bateau', { v: [[1, 2, 4, 5, 0][p[24]], Math.round((1 - p[25] / 127) * 8), cent(p[vise]), 0], actif: id === 24 ? 0 : id === 25 ? 1 : but.includes(id) ? 2 : -1, lfo: 1, vers: p[vise] || but.includes(id) ? PAR_ID[vise].nom : 'NOTHING', dits: [direId(PAR_ID[24], p[24]), String(p[25])] }, 'dessins-ds']; }
  return id === 32 || id === 33 || id === 34 ? ['balance', { v: [p[0], p[1], p[2] - 24, p[3] - 50], mix: cent(p[4]), large: cent(p[5]), actif: a, ...rangee }, 'dessins-neufs'] : ['spirographe', { v: [p[0], p[36] + 1, cent(p[37]), cent(p[35])], actif: { 36: 1, 37: 2, 35: 3, 38: 2 }[id] ?? -1 }, 'dessins', { 2: 'SPREAD' }];
}
export const direId = (q, v) => (q.choix ? q.choix[v] ?? '-' : q.dit ? q.dit(v) : String(Math.round(v)));
/** Les vingt-cinq effets, leur nom à l'écran, dans l'ordre où l'on cherche : l'espace, le mouvement, le grain, la force. */
export const EFFETS = [['ricochets', 'ECHO'], ['cathedrale', 'REVERB'], ['flocon', 'FREEZE'], ['pissenlit', 'GRAINS'], ['poissons', 'CHORUS'], ['eventail', 'FLANGER'], ['lune', 'PHASER'], ['toupie', 'ROTARY'], ['papillon', 'TREMOLO'], ['ressort', 'VIBRATO'], ['persienne', 'CHOP'], ['porte', 'GATE'], ['accordeon', 'PUMP'], ['cafe', 'FILTER'], ['arbres', 'EQ'], ['cierge', 'EXCITER'], ['cloche', 'BELL'], ['anneaux', 'RING'], ['ampoule', 'SATUR'], ['herisson', 'DISTORT'], ['origami', 'FOLD'], ['colline', 'BITS'], ['diable', 'COMP'], ['girafe', 'LIMIT'], ['rideau', 'WIDTH']];
/** Une molette d'effet : ses bornes viennent du dessin ; celles qui vont loin (des hertz, des millisecondes) avancent par rapports. */
export function molette(q, v, i) {
  if (q.choix) return { nom: q.nom, choix: q.choix, get v() { return v[i]; }, set v(x) { v[i] = x; } };
  const log = q.de > 0 && q.a / q.de >= 50 || (q.a > 0 && q.a < q.de && q.de / q.a >= 50), pos = (x) => (log ? Math.log(x / q.de) / Math.log(q.a / q.de) : (x - q.de) / (q.a - q.de)), val = (u) => (log ? q.de * (q.a / q.de) ** u : q.de + (q.a - q.de) * u), fine = Math.abs(q.a - q.de) <= 20 && !Number.isInteger(q.de);
  return { nom: q.nom, de: 0, a: 100, get v() { return pos(v[i]) * 100; }, set v(x) { const y = val(Math.min(100, Math.max(0, x)) / 100); v[i] = fine || (log && y < 10) ? Math.round(y * 10) / 10 : Math.round(y); }, dit: () => { const y = v[i]; return Math.abs(y) >= 1000 ? `${(y / 1000).toFixed(1)}K` : String(y); }, continu: true };
}
export const VUES = [['vue-chef', 'MAESTRO'], ['vue-danse', 'DANCE'], ['vue-platines', 'DECKS'], ['vue-fanfare', 'BAND'], ['vue-surf', 'SURF'], ['vue-nage', 'SWIM'], ['vue-espace', 'SPACE'], ['vue-tunnel', 'TUNNEL'], ['vue-fleur', 'FLOWER'], ['vue-geante', 'GIANT'], ['vue-corde', 'ROPE'], ['vue-funambule', 'WIRE']];
