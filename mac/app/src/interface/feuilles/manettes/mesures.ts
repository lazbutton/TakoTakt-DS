// Les mesures des appareils dessinés : celles d'outils/maquettes_grille_manettes.py, pièce pour pièce. Des schémas, vus
// de dessus : l'ordre et les groupes de leurs commandes, pas leurs mesures exactes.

/** Un rectangle du dessin, en pixels depuis son coin en haut à gauche : de quoi y poser un repère. */
export interface Zone {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
const zone = (x: number, y: number, w: number, h: number): Zone => ({ x, y, w, h });

/** L'arrondi de Python (le demi va au pair), dont les maquettes se servent. */
export const arrondi = (x: number): number => {
  const bas = Math.floor(x);
  return x - bas === 0.5 ? bas + (bas % 2) : Math.round(x);
};

export interface MesuresApc {
  readonly u: number;
  readonly g: number;
  readonly ph: number;
  readonly p: number;
  readonly bw: number;
  readonly bh: number;
  readonly fh: number;
  readonly x0: number;
  readonly y0: number;
  readonly xr: number;
  readonly yb: number;
  readonly yf: number;
  readonly w: number;
  readonly h: number;
  readonly zones: Readonly<Record<'pads' | 'droite' | 'bas' | 'shift' | 'faders' | 'general', Zone>>;
}

/** L'APC mini mk2 : « u » est la largeur d'un pad. */
export function mesuresApc(u: number): MesuresApc {
  const g = arrondi(u * 0.16);
  const ph = arrondi(u * 0.6);
  const p = arrondi(u * 0.44);
  const bw = arrondi(u * 0.54);
  const bh = arrondi(u * 0.3);
  const fh = arrondi(u * 2);
  const wp = 8 * u + 7 * g;
  const hp = 8 * ph + 7 * g;
  const [x0, y0] = [p, p];
  const xr = x0 + wp + arrondi(g * 1.7);
  const yb = y0 + hp + arrondi(g * 1.5);
  const yf = yb + bh + arrondi(g * 2.4);
  const [w, h] = [xr + bw + p, yf + fh + p];
  return {
    u,
    g,
    ph,
    p,
    bw,
    bh,
    fh,
    x0,
    y0,
    xr,
    yb,
    yf,
    w,
    h,
    zones: {
      pads: zone(x0, y0, wp, hp),
      droite: zone(xr, y0, bw, hp),
      bas: zone(x0, yb, wp, bh),
      shift: zone(xr, yb, bw, bh),
      faders: zone(x0, yf, wp, fh),
      general: zone(xr, yf, bw, fh),
    },
  };
}

export interface MesuresMinilab {
  readonly w: number;
  readonly h: number;
  readonly zones: Readonly<Record<'boutons' | 'bandes' | 'ecran' | 'molettes' | 'faders' | 'pads' | 'clavier', Zone>>;
}

/** Le MiniLab 3 à l'échelle « e » (1 : 620 px de large). */
export function mesuresMinilab(e: number): MesuresMinilab {
  const z = (x: number, y: number, w: number, h: number): Zone => zone(x * e, y * e, w * e, h * e);
  return {
    w: 620 * e,
    h: 384 * e,
    zones: {
      boutons: z(18, 18, 69, 38),
      bandes: z(18, 70, 69, 58),
      ecran: z(104, 18, 96, 98),
      molettes: z(222, 16, 194, 92),
      faders: z(446, 18, 144, 100),
      pads: z(104, 138, 456, 42),
      clavier: z(16, 204, 588, 164),
    },
  };
}

export interface MesuresBcr {
  readonly w: number;
  readonly h: number;
  /** Le haut des molettes, et le pas d'une rangée. */
  readonly y0: number;
  readonly rang: number;
  readonly zones: Readonly<Record<'haut' | 'bas' | 'pages' | 'molettes' | 'droite', Zone>>;
}

/** La BCR32 à l'échelle « e ». */
export function mesuresBcr(e: number): MesuresBcr {
  const s = (v: number): number => v * e;
  const pas = s(54);
  const w = s(20) + 8 * pas + s(118);
  const h = s(22) + 2 * s(26) + s(14) + 4 * s(76) + s(6);
  const xd = s(20) + 8 * pas + s(14);
  const y0 = s(22) + 2 * s(26) + s(14);
  return {
    w,
    h,
    y0,
    rang: s(76),
    zones: {
      haut: zone(s(24), s(22), 8 * pas - s(8), s(17)),
      bas: zone(s(24), s(48), 8 * pas - s(8), s(17)),
      pages: zone(xd, s(22), s(86), s(43)),
      molettes: zone(s(20), y0, 8 * pas, 4 * s(76) - s(10)),
      droite: zone(xd, y0 + s(46), s(86), 4 * s(48) + s(17)),
    },
  };
}
