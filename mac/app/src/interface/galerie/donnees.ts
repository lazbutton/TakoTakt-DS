// Les données de la galerie : celles des maquettes, pour que la comparaison porte sur le dessin. Les
// formules viennent de outils/maquettes_mac_base.py et outils/maquettes_mac.py (harmo, formant,
// reponse, FLUTE…) ; les spectres et les niveaux, de la démo jouée par le cœur de la DS
// (maquettes_mac_faits.c). Rien de tout cela ne sert à l'app.

/** Un nombre complexe : partie réelle, partie imaginaire. */
type C = readonly [number, number];
const fois = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const plus = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const grandi = (a: C, k: number): C => [a[0] * k, a[1] * k];
const inverse = (a: C): C => {
  const m = a[0] ** 2 + a[1] ** 2;
  return [a[0] / m, -a[1] / m];
};
const module = (a: C): number => Math.hypot(a[0], a[1]);
export const enDb = (x: number): number => 20 * Math.log10(Math.max(Math.abs(x), 1e-6));

/** B2, la fondamentale du Bm7 de la démo. */
const F0 = 440 * 2 ** ((59 - 69) / 12);
export const COUPURE = 440 * 2 ** ((20 + (95 * 112) / 127 - 69) / 12);

type Forme = 'sinus' | 'tri' | 'voyelle';
type Harmoniques = readonly C[];

const VOYELLES = [
  [
    [730, 1],
    [1090, 0.5],
    [2440, 0.16],
  ],
  [
    [570, 1],
    [840, 0.42],
    [2410, 0.06],
  ],
  [
    [390, 1],
    [1990, 0.36],
    [2550, 0.24],
  ],
  [
    [270, 1],
    [2290, 0.3],
    [3010, 0.26],
  ],
  [
    [300, 1],
    [870, 0.2],
    [2240, 0.05],
  ],
] as const;

function harmoniques(forme: Forme, n = 48, position = 0): Harmoniques {
  return Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    let [a, p] = [0, 0];
    if (forme === 'sinus') a = k === 1 ? 1 : 0;
    else if (forme === 'tri') a = k % 2 === 1 ? (8 / (Math.PI * k) ** 2) * (k % 4 === 1 ? 1 : -1) : 0;
    else {
      const v = Math.min(Math.floor(position * 4), 3);
      const t = position * 4 - v;
      VOYELLES[v]?.forEach(([fa, ga], j) => {
        const [fb, gb] = VOYELLES[v + 1]?.[j] ?? [fa, ga];
        const [fc, g] = [fa + (fb - fa) * t, ga + (gb - ga) * t];
        a += g / (1 + ((k * F0 - fc) / (60 + fc * 0.07)) ** 2);
      });
      p = 0.6 * k;
    }
    return [a * Math.cos(p), a * Math.sin(p)];
  });
}

function valeur(h: Harmoniques, phi: number): number {
  let s = 0;
  h.forEach((z, i) => {
    if (module(z) > 1e-4)
      s += fois(z, [Math.cos(2 * Math.PI * (i + 1) * phi), Math.sin(2 * Math.PI * (i + 1) * phi)])[1];
  });
  return s;
}

function normer(h: Harmoniques): Harmoniques {
  const m = Math.max(...Array.from({ length: 256 }, (_, i) => Math.abs(valeur(h, i / 256))));
  return h.map((z) => grandi(z, 1 / m));
}

/** Tant de cycles d'une onde, en n points. */
function onde(h: Harmoniques, n: number, cycles: number, phase = 0): number[] {
  return Array.from({ length: n }, (_, i) => valeur(h, phase + (cycles * i) / (n - 1)));
}

function decaler(h: Harmoniques, octave: number): Harmoniques {
  const r: C[] = h.map(() => [0, 0]);
  h.forEach((z, i) => {
    if ((i + 1) * octave <= h.length) r[(i + 1) * octave - 1] = z;
  });
  return r;
}

const SINUS = normer(harmoniques('sinus'));
const TRI = normer(harmoniques('tri'));
const VOYELLE = normer(harmoniques('voyelle', 48, 0.38));
const FLUTE = [SINUS, decaler(TRI, 2), VOYELLE];
const PARTS = [0.88, 0.12, 0.22];
const MELANGE: Harmoniques = SINUS.map((_, i) =>
  FLUTE.reduce<C>((s, h, o) => plus(s, grandi(h[i] ?? [0, 0], PARTS[o] ?? 0)), [0, 0]),
);

export const ONDES = {
  sinus: onde(SINUS, 120, 1.5),
  tri: onde(TRI, 120, 3),
  lfo: onde(harmoniques('sinus'), 140, 2),
};
/** Les voix de l'unisson de l'oscillateur 1. */
export const COPIES = (
  [
    [-0.05, 0.3],
    [0.045, 0.3],
    [-0.022, 0.45],
    [0.02, 0.45],
  ] as const
).map(([phase, force]) => ({
  points: onde(SINUS, 120, 1.5, phase),
  force,
}));
export const TABLE = {
  images: Array.from({ length: 15 }, (_, i) => onde(normer(harmoniques('voyelle', 32, i / 14)), 90, 1)),
  courante: onde(normer(harmoniques('voyelle', 32, 0.38)), 90, 1),
};
export const HARMONIQUES = {
  parts: Array.from({ length: 30 }, (_, k) => FLUTE.map((h, o) => module(h[k] ?? [0, 0]) * (PARTS[o] ?? 0))),
  bruit: Array.from({ length: 30 }, (_, k) => 6 + 3 * Math.sin(k * 1.7) + 2 * Math.sin(k * 4.1)),
};

/** La réponse d'un filtre d'état, comme celui de la DS. */
function reponse(f: number, sorte: 'bas' | 'bande', fc: number, k: number): C {
  const x = f / fc;
  const d = inverse([1 - x * x, k * x]);
  return sorte === 'bas' ? d : fois([0, k * x], d);
}
function formant(f: number, pos: number): C {
  const [a, b] = [VOYELLES[0], VOYELLES[2]];
  const gains = [
    [1, 1],
    [0.7, 0.6],
    [0.35, 0.45],
  ] as const;
  return gains.reduce<C>(
    (s, [ga, gb], i) => {
      const [fa, fb] = [a[i]?.[0] ?? 1, b[i]?.[0] ?? 1];
      return plus(s, grandi(reponse(f, 'bande', fa * (fb / fa) ** pos, 0.16), ga + (gb - ga) * pos));
    },
    [0, 0],
  );
}
/** Passe-bas à 3,3 kHz, puis 40 % de formants. */
const filtres = (f: number): C =>
  fois(reponse(f, 'bas', COUPURE, 2), plus([0.6, 0], grandi(formant(f, 0.35), 0.4 * 1.6)));

export const AXE = { min: 60, max: 16000 };
const FREQUENCES = Array.from({ length: 170 }, (_, k) => AXE.min * (AXE.max / AXE.min) ** (k / 169));
const VOY = 730 * (390 / 730) ** 0.35;

function raies(): [number, number][] {
  const place = (f: number): number =>
    Math.round((14 + (595 - 28) * (Math.log(f / AXE.min) / Math.log(AXE.max / AXE.min))) / 3) * 3;
  const barres = new Map<number, number>();
  for (const note of [59, 62, 66, 69]) {
    MELANGE.forEach((z, i) => {
      const f = 440 * 2 ** ((note - 69) / 12) * (i + 1);
      if (f >= AXE.max || module(z) <= 1e-4) return;
      const x = place(f);
      barres.set(x, Math.max(barres.get(x) ?? -90, enDb(module(fois(z, filtres(f)))) + 1));
    });
  }
  return [...barres].map(([x, db]) => [AXE.min * (AXE.max / AXE.min) ** ((x - 14) / (595 - 28)), db]);
}
export const FILTRES = {
  reponse: FREQUENCES.map((f) => enDb(module(filtres(f)))),
  seule: FREQUENCES.map((f) => enDb(module(reponse(f, 'bas', COUPURE, 2)))),
  raies: raies(),
  balayage: [COUPURE, COUPURE * 2 ** (6.75 / 12)] as const,
  points: {
    un: { frequence: COUPURE, db: enDb(module(reponse(COUPURE, 'bas', COUPURE, 2))) },
    deux: { frequence: VOY, db: enDb(module(filtres(VOY))) },
  },
};

/** Le spectre de chaque piste de la démo, en dB sous sa crête. */
export const SPECTRES: readonly (readonly number[])[] = [
  [
    -42.7, -43.3, -43.5, -39.8, -42.2, -38.8, -36.0, -25.8, -4.8, -10.9, -5.5, -1.8, -1.3, 0.0, -0.1, -8.0, -0.3, -23.7,
    -20.4, -19.2, -20.8, -23.5, -30.4, -30.3, -29.1, -28.8, -28.2, -28.2, -27.9, -28.0, -28.0, -28.2, -28.8, -29.3,
    -30.7, -32.3, -34.6, -38.5, -44.5, -56.1,
  ],
  [
    -7.7, -10.6, -2.9, 0.0, -9.4, -12.0, -8.4, -3.5, -10.2, -9.0, -7.1, -15.6, -21.1, -19.9, -25.0, -27.5, -30.2, -32.4,
    -34.8, -39.1, -42.0, -47.7, -49.9, -49.9, -50.7, -54.4, -59.1, -57.3, -60.4, -62.4, -63.8, -65.0, -67.5, -68.3,
    -69.4, -70.4, -71.4, -71.9, -72.3, -72.2,
  ],
  [
    -64.9, -64.5, -63.4, -59.4, -61.5, -56.3, -54.6, -53.4, -49.6, -49.8, -49.1, -44.9, -25.3, -13.0, -9.0, -13.1, -3.6,
    -5.1, -5.4, -1.5, -2.3, 0.0, -2.9, -8.0, -4.6, -5.4, -13.2, -15.4, -14.9, -21.1, -18.5, -22.9, -24.4, -26.3, -28.2,
    -32.6, -33.4, -36.2, -40.6, -47.3,
  ],
  [
    -25.2, -26.0, -27.6, -25.5, -26.9, -22.0, -21.0, -22.4, -22.7, -20.2, -23.7, -20.3, -20.7, -21.8, -17.4, -14.1,
    -17.0, -15.7, -16.4, -15.7, -13.4, -13.3, -9.7, -13.4, -1.2, -0.0, 0.0, -5.8, -8.1, -11.3, -13.6, -16.5, -19.0,
    -21.3, -24.2, -27.2, -30.5, -35.8, -42.2, -54.8,
  ],
  [
    -22.5, -12.8, -7.8, -3.6, -7.4, -3.8, -4.9, -4.0, -2.6, -3.4, -1.1, 0.0, -2.9, -7.2, -10.8, -16.0, -19.3, -21.8,
    -24.5, -27.2, -25.8, -28.8, -30.4, -29.3, -26.1, -26.4, -26.6, -23.9, -25.5, -24.4, -22.3, -22.7, -20.1, -20.2,
    -17.9, -18.0, -18.2, -18.0, -15.1, -15.2,
  ],
];
/** Pour chaque tranche de Mixage : son nom, sa teinte, son volume, ses niveaux et sa crête, en dB. */
export const TRANCHES_DEMO = [
  { volume: -15.512, niveaux: [-15.3, -16.1], crete: -12.6 },
  { volume: -4.327, niveaux: [-15.7, -16.5], crete: -8.2 },
  { volume: -13.615, niveaux: [-18.5, -19.3], crete: -14.3 },
  { volume: -5.982, niveaux: [-42.7, -43.5], crete: -15.9 },
  { volume: -2, niveaux: [-19.2, -20], crete: -2.8 },
  { volume: -6.2, niveaux: [-24, -21], crete: 0 },
  { volume: -9, niveaux: [-27, -26], crete: 0 },
  { volume: 0, niveaux: [-8.5, -9.4], crete: 0 },
] as const;

/** Les projets de la maquette Importer. */
export const PROJETS = [
  ['Démo', '124,0', 'B majeur', '21 déc.', true],
  ['Marée basse', '96,0', 'D mineur', '20 déc.', true],
  ['Acide', '138,0', 'A mineur', '20 déc.', true],
  ['Verger', '104,0', 'G majeur', '18 déc.', false],
  ['Petit matin', '88,0', 'F majeur', '17 déc.', false],
  ['Tunnel', '130,0', 'C# mineur', '14 déc.', false],
  ['Phosphore', '126,0', 'F# mineur', '13 déc.', false],
  ['Kermesse', '118,0', 'C majeur', '9 déc.', false],
  ['Rond-point', '120,0', 'E mineur', '7 déc.', false],
  ['Nuit blanche', '128,0', 'G mineur', '5 déc.', false],
  ['Essai 3', '120,0', 'C majeur', '2 déc.', false],
  ['Essai 2', '120,0', 'C majeur', '2 déc.', false],
  ['Essai 1', '120,0', 'C majeur', '1er déc.', false],
] as const;

export const MACROS = [
  { nom: 'Souffle', valeur: 42 },
  { nom: 'Brillance', valeur: 58 },
  { nom: 'Vibrato', valeur: 35 },
  { nom: 'Voyelle', valeur: 38 },
  { nom: 'Largeur', valeur: 70 },
  { nom: 'Attaque', valeur: 20 },
  { nom: 'Grain', valeur: 12 },
  { nom: 'Espace', valeur: 48 },
] as const;
