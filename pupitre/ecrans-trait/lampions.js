// MODELER : une guirlande. Les huit places d'effets d'une piste pendent à un fil, dans l'ordre où le son les traverse. La
// forme du lampion dit la famille de l'effet, sa taille la dose, ses rayons la part. Une place vide n'est qu'une boucle.
// Le choisi est plus grand : la guirlande lui fait de la place. Tout se balance, et la lumière suit le niveau du son.
import { arc, borne, cadre, grille, mel, sur } from './toile.js';
import { bref, finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { niveau, pas, secondes } from './musique.js';

const EFFETS = ['EMPTY', 'ECHO', 'GRAINS', 'REVERB', 'CHORUS', 'FLANGER', 'PHASER', 'EQ', 'FILTER', 'COMPRESSOR', 'GATE', 'PUMP', 'DISTORTION', 'BITS',
  'TREMOLO', 'VIBRATO', 'ROTARY', 'RING', 'RESONATOR', 'FREEZE', 'EXCITER', 'SATURATION', 'FOLD', 'WIDTH', 'CHOP', 'LIMITER', 'PLUGIN', 'MULTI'];
/** La forme de chacun : rond, le temps ; long, l'espace ; plissé, ce qui ondule ; lanterne, le timbre ; losange, le niveau ; étoile, la saleté. */
const FAMILLE = ['', 'rond', 'rond', 'long', 'plisse', 'plisse', 'plisse', 'lanterne', 'lanterne', 'losange', 'losange', 'losange', 'etoile', 'etoile',
  'plisse', 'plisse', 'plisse', 'lanterne', 'lanterne', 'rond', 'lanterne', 'etoile', 'etoile', 'long', 'losange', 'losange', 'rond', 'losange'];

export const FICHE = {
  titre: 'SOUND · EFFECTS', figure: 'une guirlande de huit lampions',
  molettes: [
    { nom: 'SLOT', de: 1, a: 8, app: 'la place choisie', clic: 'l’allumer, l’éteindre' },
    { nom: 'EFFECT', choix: EFFETS, app: 'la sorte d’effet de cette place', clic: 'vider la place' },
    { nom: 'AMOUNT', de: 0, a: 100, app: 'le réglage principal de l’effet', clic: 'revient à la valeur de l’effet' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'revient à la valeur de l’effet' },
  ],
  donnees: [
    { cle: 'chaine', quoi: 'les huit places : la sorte d’effet (0 : vide), la dose, la part, allumée ou non', quand: 'quand l’une change' },
    { cle: 'piste', quoi: 'la piste : son rang, d’où son nom', quand: 'quand elle change' },
    { cle: 'niveau', quoi: 'le niveau de la piste, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (le balancement)', quand: 'message position' },
  ],
  repos: {
    v: [3, 4, 80, 62], piste: 0, nom: 'CHORDS', t: secondes(1.5),
    chaine: [[12, 100, 60, 1], [7, 70, 90, 1], [4, 80, 62, 1], [0, 0, 0, 1], [1, 90, 55, 1], [3, 100, 40, 1], [9, 60, 100, 1], [0, 0, 0, 1]],
  },
  tourne: { actif: 3, v: [3, 4, 80, 100], t: secondes(6.5) },
  boucle: 32,
};

const fil = (x) => 25 - 0.0039 * (x - 48) ** 2;

/** Un lampion pendu en (x, y), de rayon R (entier) : son contour, puis ses plis. Rend sa demi-hauteur. */
function lampion(T, sorte, x, y, R, n) {
  const p = n * 0.5;
  if (sorte === 'long') {
    const l = Math.max(2, grille(R * 0.72)), c = y + R;
    T.trait(arc(x, c, l, R), n); if (T.hd) T.trait(arc(x, c, l * 0.42, R - 0.6), p); else if (l > 5) T.trait(arc(x, c, l - 3, R - 1.5), p); else if (l > 2) T.trait([[x, y + 3], [x, y + 2 * R - 3]], p); return R;
  }
  if (sorte === 'plisse') {
    const h = Math.max(2, grille(R * 0.8)), c = y + h;
    T.trait(arc(x, c, R, h), n);
    if (T.hd) { for (const q of [-0.5, 0, 0.5]) { const l = R * Math.sqrt(1 - q * q) - 0.5; T.trait(Array.from({ length: 13 }, (_, i) => [x + mel(-l, l, i / 12), c + q * h + q * h * 0.22 * (1 - (i / 6 - 1) ** 2)]), p); } return h; } // trois plis, qui suivent sa rondeur
    for (let d = 0; d < h - 1; d += 3) for (const s of [-1, 1]) { const l = R * Math.sqrt(1 - (d / h) ** 2) - 2; if (l > 0) T.trait([[x - l, c + s * d], [x + l, c + s * d]], p); }
    return h;
  }
  if (sorte === 'lanterne') {
    const l = Math.max(2, grille(R * 0.7));
    T.trait(cadre(x - l, y, 2 * l + 1, 2 * R + 1), n); if (R > 3) for (const q of [y + 2, y + 2 * R - 2]) T.trait([[x - l, q], [x + l, q]], n);
    return R;
  }
  if (sorte === 'losange') { T.trait([[x, y], [x + R, y + R], [x, y + 2 * R], [x - R, y + R], [x, y]], n); if (R > 3) T.trait([[x - R + 2, y + R], [x + R - 2, y + R]], p); return R; }
  if (sorte === 'etoile') { const c = [x, y + R]; T.trait(Array.from({ length: 11 }, (_, k) => sur(...c, k % 2 ? R * 0.46 : R, k / 10)), n); return R; }
  T.rond(x, y + R, R, n); return R;
}

export function dessiner(T, { v, actif, chaine, nom, piste }, t) {
  const choisi = v[0] - 1, vide = !v[1], libre = actif < 0, places = chaine.map((c, i) => (i === choisi ? [v[1], v[2], v[3], c[3]] : c)), son = niveau(piste, t);
  T.trait(Array.from({ length: 65 }, (_, i) => [i * 2, fil(i * 2)]), libre ? 7 : 4);
  places.forEach(([sorte, dose, part, allume], i) => {
    const lui = i === choisi, x0 = 8 + 14 * i + (lui ? 7 : i > choisi ? 14 : 0), y0 = grille(fil(x0)), n = lui ? 15 : (allume ? mel(5, 11, part / 100) : 4) * (libre || actif === 0 ? 1 : 0.5);
    if (!sorte && T.hd) { const u = 0.0078 * (x0 - 48), l = Math.hypot(1, u); T.rond(x0 + (u / l) * 2.3, y0 + 2.3 / l, 1.9, lui ? 15 : (libre || actif === 0 ? 5 : 3)); return; } // la boucle, juste sous le fil
    if (!sorte) { T.rond(x0, y0 + 2, 2, lui ? 15 : (libre || actif === 0 ? 5 : 3)); return; }
    if (T.hd) { // il se balance pour de bon, autour de son attache
      const R = lui ? mel(3, 8, dose / 100) : mel(3, 5, dose / 100), f = (-1.5 * Math.sin((pas(t) / 16 - i / 8) * 2 * Math.PI)) / (2.4 + R), c = Math.cos(f), s = Math.sin(f), Q = ([a, b]) => [x0 + (a - x0) * c - (b - y0) * s, y0 + (a - x0) * s + (b - y0) * c];
      const U = { hd: true, trait: (P, g, o) => T.trait(P.map(Q), g, o), rond: (a, b, r, g) => T.trait(arc(a, b, r).map(Q), g) }; U.trait([[x0, y0], [x0, y0 + 2.4]], n); const h = lampion(U, FAMILLE[sorte], x0, y0 + 2.4, R, n), m = y0 + 2.4 + h;
      if (lui && allume && part > 0) { const L = (part / 100) * (2 + 2 * son), g = mel(6, 15, borne(part / 100)) * mel(0.7, 1, son); for (const a of [0.25, 0.375, 0.5, 0.625, 0.75]) { const d = (a === 0.5 ? h : R) + 2.5; U.trait([sur(x0, m, d, a), sur(x0, m, d + L, a)], g); } }
      return;
    }
    // il se balance d'un point, l'un après l'autre
    const x = x0 + grille(1.2 * Math.sin((pas(t) / 16 - i / 8) * 2 * Math.PI)), R = lui ? Math.round(mel(3, 8, dose / 100)) : Math.round(mel(3, 5, dose / 100)), y = y0 + 2;
    T.trait([[x0, y0], [x, y]], n);
    const h = lampion(T, FAMILLE[sorte], x, y, R, n), c = y + h;
    // la lumière : des rayons, de plus en plus longs, que le son fait respirer
    if (!lui || !allume) return;
    const L = (part / 100) * (2 + 2 * son), g = mel(6, 15, borne(part / 100)) * mel(0.7, 1, son);
    if (part > 0) for (const a of [0.25, 0.375, 0.5, 0.625, 0.75]) { const d = (a === 0.5 ? h : R) + 2.5; T.trait([sur(x, c, d, a), sur(x, c, d + L, a)], g); }
  });
  finAuCentre(T, 48, 1, EFFETS[v[1]], 3, grisNombre(actif, 1)); petitAuCentre(T, 48, 17, 'EFFECT', grisMot(actif, 1));
  [[0, 16, v[0]], [2, 80, vide ? '-' : v[2]], [3, 112, vide ? '-' : v[3]]].forEach(([i, x, q]) => { petitAuCentre(T, x, 48, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, x, 55, q, 2, grisNombre(actif, i)); });
  const ou = bref(nom, 46), l = largeurPetit(ou) + 6, x = grille(48 - l / 2); T.trait(cadre(x, 55, l, 9), libre ? 7 : 3); petit(T, x + 3, 57, ou, libre ? 7 : 3);
}

/** La pieuvre cachée : elle se fait passer pour un lampion, pendue la tête en bas à une place vide, et se balance avec eux. */
export function cachette(T, { v, chaine }, t, vie) {
  if (vie <= 0) return;
  const choisi = v[0] - 1, libres = chaine.map((c, i) => i).filter((i) => i !== choisi), vides = libres.filter((i) => !chaine[i][0]), i = vides.length ? vides[vides.length - 1] : libres[libres.length - 1];
  const x = 8 + 14 * i + (i > choisi ? 14 : 0), y = grille(fil(x)), w = 1.2 * Math.sin((pas(t) / 16 - i / 8) * 2 * Math.PI), C = { x: x + w * 0.5, y: y + 5 - 16 * (1 - vie), r: 3.8, rot: 0.5 - w * 0.02 };
  // elle se laisse descendre du fil ; un œil s'ouvre de temps en temps, pour voir si on y croit
  if (T.hd) { // ses deux mains sur le fil, à leur vraie place
    const D = 16 * (1 - vie), H = (u) => [x + u, fil(x + u)]; T.cacher([H(-3.4), H(-1), H(1), H(4.4), [x + 4.4, y + 5], [x - 3.4, y + 5]].map(([a, b], i) => [a, b + (i < 4 ? 0.45 : 0)]));
    // tout ce qui est au-dessus du fil reste derrière lui
    T.cacher(tete(C).map(([a, b]) => [a, Math.max(b, fil(a) + 0.6)])); const g = place(C, 3, 0), d = place(C, -3, 0), P = [...souple([[x - 3.6, fil(x - 3.6) - D], [x - 3.9, C.y - 2.4], [C.x - 2.2, C.y - 1.3], g], 12), ...tete(C).reverse().slice(1, -1), ...souple([d, [C.x + 2.2, C.y - 1.4], [x + 3.9, C.y - 3], [x + 3.8, fil(x + 3.8) - D]], 12)]; T.trait(P, (_, a, b) => (b > fil(a) - 0.3 ? 15 : 0));
    if (vie > 0.55) regard(T, C, pas(t) % 16 > 11 ? 'ouverts' : 'clos'); return;
  }
  for (let a = y + 1; a < y + 7; a++) for (let b = x - 3; b <= x + 3; b++) if (a > fil(b) + 1.2) T.p[a * 128 + Math.min(127, b)] = 0; // la boucle vide, elle la cache
  T.fenetre(0, y + 1, 127, 46); if (vie === 1) T.cacher(tete(C));
  T.trait([...souple([[x - 4, C.y - 4], [x - 3.4, C.y - 1.4], [C.x - 1.1, C.y]], 5), ...tete(C).reverse(), ...souple([[C.x + 1.1, C.y], [x + 3.4, C.y - 1.4], [x + 4, C.y - 4.4]], 5)], 15);
  regard(T, C, pas(t) % 16 > 11 ? 'ouverts' : 'clos'); T.fenetre();
}
