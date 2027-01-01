// Ce que montre l'écran de chaque effet, d'après ses réglages : une liste de traces, et les points qu'on
// attrape (les bandes de l'Égaliseur). Un effet sans dessin à lui a celui par défaut : il s'affiche quand
// même. Les mesures sont celles des écrans de outils/maquettes_mac.py. Les courbes de couleur et de
// dynamique sont celles du moteur (courbes.ts) ; les autres disent ce qu'on règle, pas ce qu'on entend.
import { EFFETS as T } from '../../../../../../textes/effets';
import {
  distorsion,
  egaliseurDb,
  facteurDeCourbe,
  marches,
  pli,
  reductionTenue,
  saturation,
  SORTES_BANDE,
  volet,
  FACTEUR_PORTE,
  type Bande,
} from './courbes';
import {
  aire,
  axeHz,
  BLANC,
  BORD,
  CREUX,
  echantillons,
  ECRAN,
  ENCRE,
  FILET,
  hasard,
  LEGENDE,
  ligne,
  mel,
  PISTE,
  trait,
  type Trace,
} from './traces';

/** Un point qu'on attrape : la bande de l'Égaliseur, ce qu'il règle de côté et de haut en bas. */
export interface Point {
  x: number;
  y: number;
  bande: number;
  horizontal: { court: string; aLaPlace: (px: number) => number };
  vertical: { court: string; aLaPlace: (px: number) => number };
}

export interface Dessin {
  traces: Trace[];
  points?: Point[];
  /** La place de la baisse que dit le moteur : un rail, à droite. */
  rail?: { x: number; y: number; h: number };
  /** Où va le spectre, derrière le dessin : l'abscisse d'une fréquence, le bas et la plus haute barre. */
  spectre?: { x: (hz: number) => number; min: number; max: number; bas: number; haut: number };
}

export interface Vue {
  l: number;
  h: number;
  /** La valeur d'un réglage de l'effet, par son nom court. */
  v: (court: string) => number;
  /** La page montrée (la bande de l'Égaliseur), de 0 à nombre − 1. */
  page: number;
  /** Des réglages quelconques (de 0 à 1), pour le dessin par défaut. */
  places: readonly number[];
}

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);
/** Une fenêtre basse : le dessin se tient sous le titre, sans ses légendes. */
const bas = (h: number): boolean => h < 96;
/** La marge du titre, et le bas. Sur les 126 points de la maquette : 35 et 11. */
const zone = (h: number): [number, number] => (bas(h) ? [29, h - 5] : [borne(h - 91, 24, 35), h - 11]);

/** De combien un dessin va de part et d'autre de son milieu, « marge » lui étant ôtée dans la maquette. Dans une
 * fenêtre basse, il prend tout ce que le titre laisse, au lieu de fondre avec elle. */
const ampleur = (h: number, marge: number): number => Math.max(8, (h - marge) / 2, Math.min((h - 34) / 2, 23));
/** Le milieu de ces dessins : celui de ce qui est sous le titre. */
const milieuDe = (h: number): number => (h + 22) / 2;

// --- Les courbes de transfert -------------------------------------------------------------------------

function transfert({ l, h }: Vue, f: (x: number) => number): Dessin {
  const [y0, y1] = zone(h);
  const [xm, ym, a] = [l / 2, (y0 + y1) / 2, (y1 - y0) / 2];
  const t: Trace[] = [
    ligne(14, ym, l - 14, ym),
    ligne(xm, y0 - 3, xm, h - 10),
    ligne(xm - a, ym + a, xm + a, ym - a, CREUX, 1, '3 4'),
  ];
  const pts = echantillons(101, -1, 1, (x) => [x, f(x)]);
  const norme = Math.max(1, ...pts.map(([, y]) => Math.abs(y)));
  const ecran = pts.map(([x, y]): [number, number] => [xm + x * (l / 2 - 20), ym - (a * y) / norme]);
  t.push(aire(ecran, ym), trait(ecran, PISTE, 2.2));
  const ici = ecran[64];
  if (ici !== undefined) t.push({ t: 'rond', x: ici[0], y: ici[1], r: 4.5, c: BLANC });
  return { traces: t };
}

function bits(vue: Vue): Dessin {
  const { l, h, v } = vue;
  const [y0, y1] = zone(h);
  const [ym, a] = [(y0 + y1) / 2, (y1 - y0) / 2];
  const X = (t: number): number => 14 + (l - 28) * t;
  const onde = (t: number): number => 0.8 * Math.sin(2 * Math.PI * 1.5 * t);
  const tenir = marches(v('bits'), v('gain'));
  const freq = v('frequence');
  // Sur le cycle et demi montré (1,5 période à 440 Hz) : le nombre d'échantillons pris.
  const pris = freq >= 48000 ? 600 : borne(Math.round((freq * 1.5) / 440), 4, 600);
  const marchesVues: [number, number][] = [];
  for (let i = 0; i < pris; i++) {
    const y = ym - a * tenir(onde(i / pris));
    marchesVues.push([X(i / pris), y], [X((i + 1) / pris), y]);
  }
  return {
    traces: [
      ligne(14, ym, l - 14, ym),
      trait(
        echantillons(80, 0, 1, (t) => [X(t), ym - a * onde(t)]),
        CREUX,
        1,
      ),
      aire(marchesVues, ym),
      trait(marchesVues, PISTE, 1.8),
    ],
  };
}

// --- L'Égaliseur --------------------------------------------------------------------------------------

/** Les fréquences de la maquette : 40 Hz à 16 kHz. */
const [EQ_MIN, EQ_MAX] = [40, 16000];
/** ±12 dB sur la hauteur du dessin. */
const DB = 24;

export const bandesDe = (v: Vue['v']): Bande[] =>
  [1, 2, 3, 4].map((k) => ({
    type: v(`bande${k}_type`),
    frequence: v(`bande${k}_frequence`),
    gain: v(`bande${k}_gain`),
    largeur: v(`bande${k}_largeur`),
  }));

function egaliseur({ l, h, v, page }: Vue): Dessin {
  // Sous la poignée, même basse : ses points se saisissent tous.
  const [y0, y1] = bas(h) ? [32, h - 5] : [borne(h - 92, 22, 34), h - 18];
  const axe = axeHz(EQ_MIN, EQ_MAX, 14, l - 14);
  const [X, F] = [axe.x, axe.hz];
  const Y = (db: number): number => (y0 + y1) / 2 - (borne(db, -14, 14) * (y1 - y0)) / DB;
  const G = (y: number): number => (((y0 + y1) / 2 - y) * DB) / (y1 - y0);
  const t: Trace[] = [];
  for (const [f, mot] of [
    [100, T.dessin.cent],
    [1000, T.dessin.mille],
    [10000, T.dessin.dixMille],
  ] as const) {
    t.push(ligne(X(f), y0, X(f), y1, FILET));
    if (bas(h)) continue;
    t.push({
      t: 'mot',
      x: X(f),
      y: h - 5,
      texte: mot,
      c: LEGENDE,
      taille: 11,
      graisse: 500,
      ancre: 'middle',
    });
  }
  t.push(ligne(14, Y(0), l - 14, Y(0)));
  const bandes = bandesDe(v);
  const courbe = echantillons(141, 0, 1, (u) => {
    const f = axe.en(u);
    return [X(f), Y(egaliseurDb(bandes, v('coupe_bas'), f))];
  });
  t.push(aire(courbe, Y(0), 0.16), trait(courbe, PISTE, 2.2));
  const points = bandes.map((b, k): Point => {
    const x = borne(X(b.frequence), 14, l - 14);
    // La coupe n'a pas de gain : son point se tient sur la ligne du zéro.
    const sansGain = b.type === SORTES_BANDE.coupeBas || b.type === SORTES_BANDE.coupeHaut;
    const y = Y(egaliseurDb(bandes, v('coupe_bas'), F(x)));
    const ici = k === page;
    t.push({ t: 'rond', x, y, r: 7.5, c: ici ? BLANC : ECRAN, ...(ici ? {} : { bord: PISTE, e: 1.6 }) });
    t.push({
      t: 'mot',
      x,
      y: y + 4,
      texte: String(k + 1),
      c: ici ? ENCRE : BLANC,
      taille: 11,
      graisse: 700,
      ancre: 'middle',
    });
    return {
      x,
      y,
      bande: k,
      horizontal: { court: `bande${k + 1}_frequence`, aLaPlace: F },
      vertical: { court: `bande${k + 1}_gain`, aLaPlace: (py) => (sansGain ? b.gain : G(py)) },
    };
  });
  return { traces: t, points, spectre: { x: X, min: EQ_MIN, max: EQ_MAX, bas: y1, haut: y1 - y0 - 4 } };
}

// --- La dynamique -------------------------------------------------------------------------------------

const BAS_DB = -48;
/** La largeur laissée à droite à la baisse que dit le moteur (Baisse.svelte). */
const PLACE_BAISSE = 30;

function rail({ l, h }: Vue): NonNullable<Dessin['rail']> {
  const [y0, y1] = zone(h);
  return { x: l - 20, y: y0, h: y1 - y0 };
}

/** Une courbe entrée → sortie, de −48 à 0 dB. « seuils » : des repères, tracés de haut en bas. */
function courbeDeNiveau(vue: Vue, sortie: (db: number) => number, seuils: readonly number[]): Dessin {
  const { l, h } = vue;
  const [y0, y1] = zone(h);
  const X = (db: number): number => 14 + ((db - BAS_DB) / -BAS_DB) * (l - 14 - PLACE_BAISSE);
  const Y = (db: number): number => y1 - ((borne(db, BAS_DB, 0) - BAS_DB) / -BAS_DB) * (y1 - y0);
  const pts = echantillons(97, BAS_DB, 0, (db) => [X(db), Y(sortie(db))]);
  return {
    traces: [
      ligne(14, y1, X(0), y1),
      ligne(X(BAS_DB), y1, X(0), Y(0), CREUX, 1, '3 4'),
      ...seuils.map((s, i) => ligne(X(s), y0, X(s), y1, BORD, 1, i === 0 ? undefined : '2 3')),
      aire(pts, y1),
      trait(pts, PISTE, 2.2),
    ],
    rail: rail(vue),
  };
}

function compresseur(vue: Vue): Dessin {
  const { v } = vue;
  const [seuil, taux, genou, gain] = [v('seuil'), v('taux'), v('genou'), v('gain')];
  return courbeDeNiveau(vue, (db) => db - reductionTenue(db, seuil, taux, genou) + gain, [seuil]);
}
function limiteur(vue: Vue): Dessin {
  const { v } = vue;
  const [gain, plafond] = [v('gain'), v('plafond')];
  return courbeDeNiveau(vue, (db) => Math.min(db + gain, plafond), [plafond - gain]);
}

/** Un volume au fil du temps : « gainA » de −avant à total, en millisecondes. */
function courbeDeVolume(vue: Vue, avant: number, total: number, gainA: (ms: number) => number): Dessin {
  const { l, h } = vue;
  const [y0, y1] = zone(h);
  const X = (ms: number): number => 14 + ((ms + avant) / (total + avant)) * (l - 14 - PLACE_BAISSE);
  const pts = echantillons(121, -avant, total, (ms) => [X(ms), y1 - gainA(ms) * (y1 - y0)]);
  return {
    traces: [ligne(14, y1, l - PLACE_BAISSE, y1), aire(pts, y1), trait(pts, PISTE, 2.2)],
    rail: rail(vue),
  };
}

/** La Pompe : une descente (attaque), une tenue, une remontée selon la courbe. */
function pompe(vue: Vue): Dessin {
  const { v } = vue;
  const [attaque, tient, relache] = [v('attaque'), v('tient'), v('relache')];
  const quantite = v('quantite') / 100;
  const facteur = facteurDeCourbe(v('courbe'));
  const total = Math.max(attaque + tient + relache, 1);
  return courbeDeVolume(vue, total * 0.08, total, (ms) => {
    if (ms < 0) return 1;
    if (ms < attaque) return 1 - quantite * volet(ms / Math.max(attaque, 0.001), 1);
    if (ms < attaque + tient) return 1 - quantite;
    return 1 - quantite * (1 - volet((ms - attaque - tient) / Math.max(relache, 0.001), facteur));
  });
}

/** La Porte : fermée à sa « plage », elle s'ouvre, tient, puis se referme. */
function porte(vue: Vue): Dessin {
  const { v } = vue;
  const [attaque, tient, relache, plage] = [v('attaque'), v('tient'), v('relache'), v('plage')];
  const fermee = plage <= -89.5 ? 0 : 10 ** (plage / 20);
  const total = Math.max(attaque + tient + relache, 1);
  return courbeDeVolume(vue, total * 0.08, total, (ms) => {
    let ouverture = 0;
    if (ms >= 0 && ms < attaque) ouverture = volet(ms / Math.max(attaque, 0.001), 1);
    else if (ms >= attaque && ms < attaque + tient) ouverture = 1;
    else if (ms >= attaque + tient) {
      ouverture = 1 - volet((ms - attaque - tient) / Math.max(relache, 0.001), FACTEUR_PORTE);
    }
    return fermee + (1 - fermee) * ouverture;
  });
}

// --- Le mouvement -------------------------------------------------------------------------------------

/** Une onde de LFO de la forme choisie (Sinus, Tri., Carré, Scie, Descente), de −1 à 1. */
export function forme(genre: number, p: number): number {
  const u = p - Math.floor(p);
  switch (genre) {
    case 1:
      return u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4;
    case 2:
      return u < 0.5 ? 1 : -1;
    case 3:
      return 2 * u - 1;
    case 4:
      return 1 - 2 * u;
    default:
      return Math.sin(2 * Math.PI * u);
  }
}

/** Deux côtés : le gauche, plein ; le droit, décalé par la stéréo (un demi-cycle à fond). */
function ondes({ l, h }: Vue, genre: number, amplitude: number, stereo: number, cycles = 1.35): Dessin {
  const ym = milieuDe(h);
  const a = borne((h - 34) / 2, 8, 25) * borne(amplitude, 0.12, 1);
  const t: Trace[] = [ligne(14, ym, l - 14, ym, BLANC, 1.4)];
  for (const [decalage, force] of [
    [stereo * 0.5, 0.46],
    [0, 1],
  ] as const) {
    const pts = echantillons(121, 0, 1, (u) => [14 + (l - 28) * u, ym - a * forme(genre, cycles * u + decalage)]);
    t.push(trait(pts, mel(force), 2));
  }
  t.push({ t: 'rond', x: 14 + (l - 28) * 0.3, y: ym - a * forme(genre, cycles * 0.3), r: 4, c: PISTE });
  return { traces: t };
}

function chorus({ l, h, v }: Vue): Dessin {
  const ym = milieuDe(h);
  const a = borne((h - 34) / 2, 8, 25) * borne(v('profondeur') / 2.4, 0.25, 1);
  const voix = Math.round(v('voix'));
  const forces = [1, 0.7, 0.46, 0.32];
  const x = 14 + (l - 28) * 0.3;
  const t: Trace[] = [ligne(14, ym, l - 14, ym, BLANC, 1.4)];
  const onde = (k: number, u: number): number => ym - a * Math.sin(2 * Math.PI * (1.35 * u + k / voix));
  for (let k = 0; k < voix; k++) {
    const pts = echantillons(121, 0, 1, (u) => [14 + (l - 28) * u, onde(k, u)]);
    t.push(trait(pts, mel(forces[k] ?? 0.3), 2));
  }
  for (let k = 0; k < voix; k++) t.push({ t: 'rond', x, y: onde(k, 0.3), r: 4, c: mel(forces[k] ?? 0.3) });
  return { traces: t };
}

/** Seize tranches : la largeur et la profondeur disent la forme des coups, le swing les décale. */
function hachoir({ l, h, v }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const pas = (l - 28) / 16;
  const largeur = v('largeur') / 100;
  const creux = v('profondeur') / 100;
  const swing = v('swing') / 100;
  const t: Trace[] = [ligne(14, y1, l - 14, y1)];
  for (let k = 0; k < 16; k++) {
    const x = 14 + k * pas + (k % 2 === 1 ? pas * Math.max(0, swing - 0.5) : 0);
    t.push({ t: 'rect', x, y: y0, l: pas * largeur, h: y1 - y0, c: mel(0.75), r: 2 });
    t.push({
      t: 'rect',
      x: x + pas * largeur,
      y: y1 - (y1 - y0) * (1 - creux),
      l: pas * (1 - largeur),
      h: (y1 - y0) * (1 - creux),
      c: mel(0.3),
    });
  }
  return { traces: t };
}

// --- L'espace -----------------------------------------------------------------------------------------

function echo({ l, h, v }: Vue): Dessin {
  const ym = milieuDe(h);
  const a = ampleur(h, 50);
  const pas = (l - 60) / 7;
  const lb = Math.min(11, pas * 0.6);
  const croise = v('croise') >= 0.5;
  const reste = borne(0.44 + (0.56 * v('retour')) / 100, 0.1, 0.98);
  const t: Trace[] = [ligne(14, ym, l - 14, ym)];
  let g = 1;
  for (let k = 0; k < 8; k++) {
    const x = 20 + k * pas;
    const hh = a * g;
    const r = Math.min(3, lb / 3);
    if (k === 0) t.push({ t: 'rect', x, y: ym - hh, l: lb, h: hh * 2, c: BLANC, r });
    else if (croise) {
      const haut = k % 2 === 1;
      t.push({ t: 'rect', x, y: haut ? ym - hh : ym + 1, l: lb, h: hh - 1, c: mel(0.4 + 0.6 * g), r });
      t.push({ t: 'rect', x, y: haut ? ym + 1 : ym - hh * 0.22, l: lb, h: hh * 0.22, c: mel(0.3), r: 1.5 });
    } else t.push({ t: 'rect', x, y: ym - hh, l: lb, h: hh * 2, c: mel(0.4 + 0.6 * g), r });
    g *= k === 0 ? Math.min(0.98, reste + 0.14) : reste;
  }
  if (!bas(h)) t.push(mot(l - 14, y0Bas(h), T.dessin.gauche, 'end'), mot(l - 14, h - 11, T.dessin.droite, 'end'));
  return { traces: t };
}

const y0Bas = (h: number): number => borne(h - 80, 24, 46);
const mot = (x: number, y: number, texte: string, ancre: 'start' | 'end' = 'start'): Trace => ({
  t: 'mot',
  x,
  y,
  texte,
  c: LEGENDE,
  taille: 11,
  graisse: 600,
  ancre,
});

function reverbe({ l, h, v }: Vue): Dessin {
  const alea = hasard(3);
  const ym = milieuDe(h);
  const a = ampleur(h, 48);
  // « duree » est en millisecondes : 4,2 s tombent comme la maquette, exp(−3,1 u).
  const chute = borne(13_000 / v('duree'), 0.5, 12);
  const avance = borne(v('avance') / 500, 0, 0.3);
  const t: Trace[] = [{ t: 'rect', x: 15, y: ym - a, l: 3, h: 2 * a, c: BLANC, r: 1.5 }];
  const n = 84;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const bruit = alea();
    if (u < avance - 0.045) continue;
    const e = Math.exp(-u * chute) * Math.min(1, 0.35 + i / 7);
    const hh = a * e * (0.55 + 0.45 * bruit);
    t.push({ t: 'rect', x: 30 + (l - 46) * u, y: ym - hh, l: 2, h: 2 * hh, c: mel(0.3 + 0.7 * e), r: 1 });
  }
  return { traces: t };
}

function grains({ l, h, v }: Vue): Dessin {
  const alea = hasard(11);
  const y0 = bas(h) ? 34 : borne(h - 88, 26, 38);
  const y1 = bas(h) ? h - 7 : h - 14;
  const t: Trace[] = [];
  for (let r = 0; r < 4; r++) t.push(ligne(14, y0 + ((y1 - y0) * r) / 3, l - 14, y0 + ((y1 - y0) * r) / 3, FILET));
  const nombre = borne(Math.round(v('densite') * 1.9), 6, 90);
  const longueur = borne(v('taille') / 90, 0.25, 2);
  const ecart = 3.5 + (v('ecart') - 30) / 20;
  const rangs = [0, 0, 1, 1, 1, 2, 3];
  for (let i = 0; i < nombre; i++) {
    const x = 14 + alea() * (l - 60);
    const rang = rangs[Math.floor(alea() * rangs.length)] ?? 0;
    const y = y0 + ((y1 - y0) * rang) / 3 + (2 * alea() - 1) * Math.max(0, ecart);
    const lw = Math.min((12 + 22 * alea()) * longueur, l - 14 - x);
    t.push({ t: 'rect', x, y: y - 3, l: lw, h: 6, c: mel(0.25 + 0.75 * alea()), r: 3 });
  }
  return { traces: t };
}

/** La boucle gelée : ses bornes, et le son qui y tourne, plein quand il est gelé. */
function gel({ l, h, v }: Vue): Dessin {
  const alea = hasard(5);
  const ym = milieuDe(h);
  const a = ampleur(h, 56);
  const gele = v('geler') >= 0.5;
  const boucle = borne(v('taille') / 2000, 0.1, 1);
  const x1 = 30 + (l - 60) * boucle;
  const t: Trace[] = [ligne(14, ym, l - 14, ym)];
  for (let i = 0; i < 60; i++) {
    const x = 30 + ((l - 60) * i) / 60;
    const hh = a * (0.3 + 0.7 * alea()) * Math.sin((Math.PI * ((i % 12) + 1)) / 13);
    const dedans = x <= x1;
    t.push({ t: 'rect', x, y: ym - hh, l: 2.5, h: 2 * hh, c: mel(dedans ? (gele ? 1 : 0.6) : 0.2), r: 1 });
  }
  t.push(ligne(28, ym - a - 4, 28, ym + a + 4, BLANC, 2), ligne(x1 + 4, ym - a - 4, x1 + 4, ym + a + 4, BLANC, 2));
  return { traces: t };
}

/** Le peigne : les harmoniques de la note, qui s'éteignent d'après l'amorti et la brillance. */
function resonateur({ l, h, v }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const axe = axeHz(30, 12000, 14, l - 14);
  const f0 = 440 * 2 ** ((v('note') - 69) / 12);
  const chute = 0.04 + (v('amorti') / 100) * 0.35;
  const t: Trace[] = [ligne(14, y1, l - 14, y1)];
  for (let k = 1; k <= 24; k++) {
    const f = f0 * k;
    if (f > axe.fmax) break;
    const niveau = Math.exp(-(k - 1) * chute) * (0.55 + (0.45 * v('brillance')) / 100);
    const hh = (y1 - y0) * niveau;
    t.push({
      t: 'rect',
      x: axe.x(f) - 1.5,
      y: y1 - hh,
      l: 3,
      h: hh,
      c: mel(0.45 + 0.55 * niveau),
      r: 1.5,
    });
  }
  return { traces: t };
}

function largeur({ l, h, v }: Vue): Dessin {
  const alea = hasard(8);
  const xm = l / 2;
  const yb = bas(h) ? h - 7 : h - 12;
  const a = Math.max(12, h - 48, Math.min(h - 36, 48));
  const t: Trace[] = [];
  for (const u of [-1, 0, 1]) t.push(ligne(xm, yb, xm + u * a * 1.25, yb - a * (u === 0 ? 1 : 0.8)));
  const arc = echantillons(61, -1, 1, (x) => [xm + a * 1.45 * Math.sin(x), yb - a * Math.cos(x)]);
  t.push(trait(arc, BORD, 1));
  const ouverture = v('largeur') / 140;
  for (let i = 0; i < 330; i++) {
    // Box-Muller.
    const rayon = Math.sqrt(-2 * Math.log(1 - alea()));
    const angle = 2 * Math.PI * alea();
    const [m, s] = [rayon * Math.cos(angle), rayon * Math.sin(angle) * 0.62 * ouverture];
    const r = Math.min(1, Math.hypot(m, s) / 2.5);
    const t2 = Math.atan2(s, Math.abs(m));
    const [x, y] = [xm + r * a * 1.45 * Math.sin(t2), yb - r * a * Math.cos(t2)];
    t.push({ t: 'rond', x, y, r: 1.2, c: mel(0.35 + 0.65 * (1 - r)) });
  }
  t.push(mot(16, yb, T.dessin.gauche), mot(l - 16, yb, T.dessin.droite, 'end'));
  return { traces: t };
}

/** La porteuse, hachée par l'onde de l'anneau ; le biais va de l'anneau (−1 à 1) au trémolo (0 à 1). */
function anneau({ l, h, v }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const [ym, a] = [(y0 + y1) / 2, (y1 - y0) / 2];
  const cycles = borne(Math.log2(v('frequence') / 10), 1, 9);
  const genre = [0, 1, 2, 3][Math.round(v('onde'))] ?? 0;
  const biais = v('biais') / 100;
  const porteuse = echantillons(241, 0, 1, (u) => {
    const m = forme(genre, cycles * u);
    const gain = (1 - biais) * m + biais * (0.5 + 0.5 * m);
    return [14 + (l - 28) * u, ym - a * 0.95 * Math.sin(2 * Math.PI * 12 * u) * gain];
  });
  const enveloppe = echantillons(121, 0, 1, (u) => [14 + (l - 28) * u, ym - a * forme(genre, cycles * u)]);
  return { traces: [ligne(14, ym, l - 14, ym), trait(enveloppe, CREUX, 1), trait(porteuse, PISTE, 1.4)] };
}

/** Le son, et ce que l'Exciteur ajoute au-dessus de sa fréquence. */
function exciteur({ l, h, v }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const axe = axeHz(40, 16000, 14, l - 14);
  const alea = hasard(13);
  const coupure = v('frequence');
  const quantite = v('quantite') / 100;
  const t: Trace[] = [ligne(14, y1, l - 14, y1)];
  for (let i = 0; i < 60; i++) {
    const f = axe.en(i / 59);
    const son = Math.max(0.05, 0.85 - i / 75) * (0.7 + 0.3 * alea());
    const ajoute = f > coupure ? quantite * Math.max(0, 0.75 - Math.log2(f / coupure) / 6) : 0;
    const x = axe.x(f) - 1.5;
    t.push({ t: 'rect', x, y: y1 - son * (y1 - y0) * 0.75, l: 3, h: son * (y1 - y0) * 0.75, c: mel(0.35), r: 1 });
    if (ajoute > 0) {
      const hh = Math.min(1, son * 0.75 + ajoute * 0.6) * (y1 - y0);
      t.push({ t: 'rect', x, y: y1 - hh, l: 3, h: hh - son * (y1 - y0) * 0.75, c: PISTE, r: 1 });
    }
  }
  t.push(ligne(axe.x(coupure), y0, axe.x(coupure), y1, BLANC, 1, '3 3'));
  return { traces: t };
}

/** La réponse du Filtre : Bas 12, Bas 24, Haut, Bande, Coupe, Peigne, Formant. */
function filtre({ l, h, v }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const axe = axeHz(40, 16000, 14, l - 14);
  const type = Math.round(v('type'));
  const coupure = v('coupure');
  const q = 0.71 * (25 / 0.71) ** (v('reso') / 100);
  const passe = (u: number, bas: boolean, bande: boolean): number => {
    const d = Math.hypot(1 - u * u, u / q);
    return (bande ? u / q : bas ? 1 : u * u) / d;
  };
  const reponse = (f: number): number => {
    const u = f / coupure;
    switch (type) {
      case 1:
        return passe(u, true, false) ** 2;
      case 2:
        return passe(u, false, false);
      case 3:
        return passe(u, false, true);
      case 4:
        return Math.abs(1 - u * u) / Math.hypot(1 - u * u, u / q);
      case 5: {
        const r = 0.5 + 0.45 * (v('reso') / 100);
        return (1 - r) / Math.hypot(1 - r * Math.cos(2 * Math.PI * u), r * Math.sin(2 * Math.PI * u));
      }
      case 6: {
        // La voyelle : deux formants, plus hauts quand « coupure » monte.
        const p = borne(Math.log(coupure / 200) / Math.log(4000 / 200), 0, 1);
        const [f1, f2] = [300 + 400 * p, 800 + 1600 * p];
        return passe(f / f1, false, true) + 0.7 * passe(f / f2, false, true);
      }
      default:
        return passe(u, true, false);
    }
  };
  const Y = (db: number): number => y1 - ((borne(db, -36, 24) + 36) / 60) * (y1 - y0);
  const pts = echantillons(161, 0, 1, (p) => {
    const f = axe.en(p);
    return [14 + (l - 28) * p, Y(20 * Math.log10(Math.max(reponse(f), 1e-4)))];
  });
  return {
    traces: [
      ligne(14, Y(0), l - 14, Y(0)),
      ligne(axe.x(coupure), y0, axe.x(coupure), y1, CREUX, 1, '3 4'),
      aire(pts, y1),
      trait(pts, PISTE, 2),
    ],
  };
}

/** Un effet sans dessin à lui : ses réglages en barres. */
function defaut({ l, h, places }: Vue): Dessin {
  const [y0, y1] = zone(h);
  const n = Math.max(places.length, 1);
  const pas = (l - 28) / n;
  const t: Trace[] = [ligne(14, y1, l - 14, y1)];
  places.forEach((p, i) => {
    const hh = 3 + borne(p, 0, 1) * (y1 - y0 - 3);
    t.push({ t: 'rect', x: 14 + i * pas + pas * 0.2, y: y1 - hh, l: pas * 0.6, h: hh, c: mel(0.4 + 0.6 * p), r: 3 });
  });
  return { traces: t };
}

const DESSINS: Readonly<Record<string, (vue: Vue) => Dessin>> = {
  saturation: (vue) => transfert(vue, saturation(vue.v('genre'), vue.v('gain'), vue.v('biais'))),
  distorsion: (vue) => transfert(vue, distorsion(vue.v('genre'), vue.v('gain'), vue.v('forme'))),
  pli: (vue) => transfert(vue, pli(vue.v('gain'), vue.v('etages'), vue.v('biais'), vue.v('symetrie'))),
  bits,
  anneau,
  fx_filtre: filtre,
  egaliseur,
  exciteur,
  chorus,
  flanger: (vue) => ondes(vue, vue.v('forme'), vue.v('profondeur') / 100, vue.v('stereo') / 100),
  phaser: (vue) => ondes(vue, 0, vue.v('profondeur') / 100, vue.v('stereo') / 100),
  tremolo: (vue) => ondes(vue, vue.v('forme'), vue.v('profondeur') / 100, vue.v('stereo') / 100),
  vibrato: (vue) => ondes(vue, vue.v('forme'), vue.v('profondeur') / 100, vue.v('stereo') / 100),
  rotatif: (vue) => {
    const allure = Math.round(vue.v('allure'));
    return ondes(
      vue,
      0,
      vue.v('saturation') / 100 + 0.5,
      vue.v('ecart') / 100,
      allure === 2 ? 0 : allure === 1 ? 3 : 1,
    );
  },
  hachoir,
  echo,
  reverbe,
  grains,
  gel,
  resonateur,
  largeur,
  compresseur,
  // Trois bandes : ses réglages en barres, sans dessin à elle.
  multibande: defaut,
  porte,
  pompe,
  limiteur,
};

/** Les effets qui ont leur dessin. */
export const SORTES_DESSINEES: readonly string[] = Object.keys(DESSINS);

export function dessiner(sorte: string, vue: Vue): Dessin {
  return (Object.hasOwn(DESSINS, sorte) ? (DESSINS[sorte] ?? defaut) : defaut)(vue);
}
