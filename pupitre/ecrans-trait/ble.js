// LE LIVE EN IMAGES : un champ de blé au vent. Le niveau est le vent : les tiges penchent d'autant. Le kick est une rafale,
// une vague qui part de la gauche et traverse le champ. Une note allume un épi, les graves à gauche, les aiguës à droite.
// Les charleys font voler des grains, la caisse fait s'envoler un oiseau.
import { bezier, borne, hasard, lisse, mel, TOUR } from './toile.js';
import { NOTES, pas, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'un champ de blé au vent',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'niveau', quoi: 'le niveau général, de 0 à 1 : le vent', quand: '25 fois par seconde' },
    { cle: 'coups', quoi: 'chaque coup de batterie : son fût, sa force', quand: 'au coup' },
    { cle: 'hauteurs', quoi: 'les notes que joue la scène, toutes pistes mêlées, rangées de la plus grave à la plus aiguë : un épi chacune ; plus de neuf, deux voisines partagent le leur', quand: 'quand un motif ou la scène change' },
    { cle: 'notes', quoi: 'chaque note jouée : sa hauteur, sa durée, sa force', quand: 'à la note' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], scenes: ['BREAK', 'DROP'], t: secondes(11.6) },
  tourne: { t: secondes(30.1) },
  boucle: 32,
};
// la démonstration : une mesure par scène, et ce qui y joue ; un coup a un âge en pas
const mod = (a, b) => ((a % b) + b) % b;
const joue = (scenes, i) => scenes.map((s) => SCENES.find((q) => q.nom === s).jouent[i]);
const coups = (scenes, f, t) => joue(scenes, 4).flatMap((oui, m) => (oui ? [...RYTHME[f]].flatMap((c, s) => (c === '.' ? [] : [{ s, q: +c / 9, a: mod(pas(t) - s - m * 16, scenes.length * 16) }])) : []));
const notes = (scenes, i, t) => joue(scenes, i).flatMap((oui, m) => (oui ? NOTES[Object.keys(NOTES)[i]].map((n) => ({ s: n.p, n: n.n, l: n.l, q: n.f, a: mod(pas(t) - n.p - m * 16, scenes.length * 16) })) : []));

const HAUTEURS = [40, 42, 45, 49, 66, 69, 73, 76, 78], VITESSE = 24; // la rafale traverse l'écran en cinq pas et demi
export function dessiner(T, { scenes }, t) {
  const u = pas(t) / 32, K = RYTHME.map((_, f) => coups(scenes, f, t)), N = [0, 1, 2, 3].flatMap((i) => notes(scenes, i, t));
  // le vent : ce qui reste des coups et des notes, lissé ; et les rafales, là où elles en sont
  const vent = borne(K[0].reduce((s, c) => s + 0.5 * lisse(c.a / 2) * Math.exp(-c.a * 0.25), 0) + N.reduce((s, n) => s + 0.09 * n.q * lisse(n.a / 2) * Math.exp(-n.a * 0.2), 0));
  const rafale = (x) => { let r = 0; for (const c of K[0]) { const d = (c.a * VITESSE - 14 - x) / 15; if (d > -1 && d < 5) r = Math.max(r, c.q * (d < 0 ? lisse(d + 1) : Math.exp(-d * 1.1))); } return r; };
  const penche = (x, z) => 2 + 9 * vent + (1 + 1.6 * vent) * Math.sin((u * 4 + x / 60 + z) * TOUR) + 13 * rafale(x);

  // au loin, la colline, que la rafale creuse en passant
  for (const [y0, g, z] of [[50, 4, 0.6]]) { const P = []; for (let x = 0; x < 128; x++) P.push([x, y0 + (2.5 + vent) * Math.sin((x / 128 + z) * TOUR) + 4 * rafale(x)]); if (T.hd) { P.unshift([-1, P[0][1]]); P.push([128, P[127][1]]); } T.trait(P, T.hd ? (k) => Math.round(g + 7 * rafale(k * 127)) : (k) => g + 7 * rafale(k * 127)); }
  // l'oiseau : la caisse
  for (const c of [...K[1]]) { const k = c.a / 7.5; if (k > 1) continue; const x = 92 + 34 * k, y = 36 - 33 * (1 - (1 - k) ** 3) , b = Math.sin(c.a * 2.6) * 3, g = 15 * (1 - k * 0.5); if (T.hd) { for (const z of [-1, 1]) T.trait(bezier([x, y], [x + z * 1.4, y - 1.8 - b * 0.4], [x + z * 3.4, y - 1.6 - b * 0.9], [x + z * 5.6, y - b + 0.2]), g); T.trait(bezier([x - 1.1, y + 0.9], [x - 0.3, y + 0.5], [x + 0.6, y], [x + 1.5, y - 0.5]), g); } else T.trait([[x - 5, y - b], [x - 2, y - 1 - b * 0.2], [x, y], [x + 2, y - 1 - b * 0.2], [x + 5, y - b]], g); }
  // les grains : les charleys les arrachent, le vent les emporte
  for (const [f, y0, n] of [[2, 25, 4], [3, 21, 8], [7, 28, 2]]) for (const c of K[f]) for (let j = 0; j < n; j++) { const vie = 6, k = c.a / vie; if (k > 1) continue; const x = 20 + hasard(c.s, j) * 70 + k * (26 + 14 * hasard(j, c.s)), y = y0 + hasard(j, 3 + c.s) * 8 - 13 * k + 2 * Math.sin(k * 9 + j); if (T.hd) { const a = -0.4 + 1.2 * Math.sin(k * 7 + j), c = Math.cos(a), s = Math.sin(a), q = (d, l) => [x + c * d - s * l, y + s * d + c * l]; T.trait([...bezier(q(-1.3, 0), q(-0.6, -0.9), q(0.5, -0.8), q(1.2, 0), 8), ...bezier(q(1.2, 0), q(0.5, 0.8), q(-0.6, 0.9), q(-1.3, 0), 8)], 15 * (1 - k) ** 0.7, { e: 0.8 }); T.trait([q(1.2, 0), q(3, -0.4)], 9 * (1 - k), { e: 0.7 }); } else T.trait([[x - 2.5, y + 1], [x, y]], 15 * (1 - k) ** 0.7); }

  /** Un épi, dessiné grain par grain : bout, l'angle, sa longueur, son gris. */
  const epi = ([x, y], q, long, g, n, e = 0.85) => { const c = Math.cos(q), s = Math.sin(q), en = (d, l) => [x + c * d - s * l, y + s * d + c * l], pas1 = long / n; T.cacher([en(-0.5, 0), en(long * 0.15, long * 0.2), en(long * 0.75, long * 0.2), en(long * 1.05, 0), en(long * 0.75, -long * 0.2), en(long * 0.15, -long * 0.2)]);
    for (let k = 0; k < n; k++) for (const z of [-1, 1]) { const d = k * pas1 + (z > 0 ? pas1 * 0.45 : 0), w = z * long * mel(0.19, 0.11, k / n), l = pas1 * 1.55; T.trait([...bezier(en(d, 0), en(d + l * 0.1, w * 0.9), en(d + l * 0.5, w * 1.15), en(d + l, w * 0.75), 7), ...bezier(en(d + l, w * 0.75), en(d + l * 0.8, w * 0.2), en(d + l * 0.4, 0), en(d, 0), 7)], g, { e }); if (k > 0) T.trait([en(d + l, w * 0.75), en(d + l + long * 0.42, w * 1.7)], g * 0.55, { e: 0.6 }); }
    T.trait([en(long, 0), en(long * 1.5, 0)], g * 0.6, { e: 0.6 }); };
  // en haute définition, un second rang derrière, plus petit et plus sombre
  if (T.hd) for (let i = 0; i < 10; i++) { const x = -3 + i * 14 + hasard(i, 41) * 4, h = 25 + 9 * hasard(i, 42), p = penche(x, 0.12) * 0.85, baisse = Math.min(h * 0.5, (p * p) / 40), b = [x + p, 63 - h + baisse], C = bezier([x, 65], [x, 65 - h * 0.45], [x + p * 0.35, 63 - h * 0.95 + baisse * 0.4], b, 20), a = C[17], g = 3.6 + 1.6 * rafale(x); T.trait(C, g * 0.8, { e: 0.8 }); epi(b, Math.atan2(b[1] - a[1], b[0] - a[0]) + 0.012 * p, 9.5, g, 4, 0.7); }
  // devant, les épis : chacun est une note
  HAUTEURS.forEach((haute, i) => {
    const x = 4 + i * 14, h = [31, 38, 34, 41, 36, 32, 40, 35, 38][i], p = penche(x, 0), lueur = Math.max(0, ...N.map((n) => (n.n === haute ? n.q * lisse(n.a / 0.4) * (n.a < n.l ? 1 : Math.exp((n.l - n.a) * 0.5)) : 0)));
    const baisse = Math.min(h * 0.5, (p * p) / 46), bout = [x + p * 1.05, 65 - h + baisse], C = bezier([x, 65], [x, 65 - h * 0.45], [x + p * 0.35, 65 - h * 0.95 + baisse * 0.4], bout, 14), g = mel(7, 15, lueur) + 2 * rafale(x) * (1 - lueur);
    T.trait(C, T.hd ? (s) => Math.round(mel(3.5, g, s ** 1.5) / 1.5) * 1.5 : (s) => mel(3.5, g, s ** 1.5));
    if (T.hd) { const a = C[C.length - 4]; epi(bout, Math.atan2(bout[1] - a[1], bout[0] - a[0]) + 0.012 * p, 14.5, g, 6); return; }
    // l'épi, dans le prolongement de la tige : quatre chevrons et une barbe
    const a = C[C.length - 4], q = Math.atan2(bout[1] - a[1], bout[0] - a[0]) + 0.012 * p, c = Math.cos(q), s = Math.sin(q), en = (d, l) => [bout[0] + c * d - s * l, bout[1] + s * d + c * l];
    T.cacher([en(-1, 0), en(3, 4), en(12, 4.5), en(20, 1), en(20, -1), en(12, -4.5), en(3, -4)]);
    for (let k = 0; k < 4; k++) for (const z of [-1, 1]) T.trait([en(k * 3.6, 0), en(k * 3.6 + 2.4, z * 1.4), en(k * 3.6 + 4.6, z * [3, 3.4, 2.8, 1.6][k])], g);
    T.trait([en(14.4, 0), en(20, 0)], g * 0.7);
  });
}
