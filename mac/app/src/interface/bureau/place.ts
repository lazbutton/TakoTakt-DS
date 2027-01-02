// Où va chaque chose dans la fenêtre du Mac : `ECHELLE` et `composerBureau` de la maquette (outils/maquettes_bureau/), en
// une fonction pure. Toujours aux mêmes places : la barre en haut, les bras à gauche, le réglage à droite, ce qu'on joue
// en bas ; le milieu seul change. Essayée de 1180 × 760 à 2560 × 1440 (essais/unitaires/bureau-socle.test.ts).
//
// Les unités sont celles de l'iPhone (../bras/place.ts) : un mot y a la même taille. `s` points par unité : 1,23 dans la
// plus petite fenêtre, 1,5 à 1440 × 900, 2,26 sur un écran de 2560 × 1440 : tout grossit avec elle (« Plus grand
// d'office », l'utilisateur, le 29 décembre 2026 ; la maquette s'arrêtait à 1,7). Passé 2,6, c'est le milieu qui s'élargit.

/** Un rectangle, en unités. */
export interface Boite {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}
/** Ce que demande un lieu, ou une feuille. */
export interface Besoins {
  /** La colonne des bras, à gauche. */
  readonly bras: boolean;
  /** Le panneau de droite. */
  readonly droite: boolean;
  /** Ce qu'on joue en bas, sa hauteur en unités ; 0 : rien. Le clavier de COMPO : 54 ; celui de SOUND : 46. */
  readonly bas: number;
  /** Le panneau de droite descend jusqu'en bas, et ce qu'on joue s'arrête avant lui. */
  readonly debout?: true;
  /** La frise du morceau, sous la barre (barre/) : tout le reste commence sous elle. */
  readonly frise?: true;
}
export interface Place {
  /** Points par unité ; la fenêtre, en unités. */
  readonly s: number;
  readonly L: number;
  readonly H: number;
  readonly barre: Boite;
  /** Le milieu de la barre, de haut en bas ; où son premier mot commence, après les trois feux de macOS. */
  readonly ligne: number;
  readonly debut: number;
  /** Sous la barre, d'un bord à l'autre ; null : le lieu n'en veut pas. */
  readonly frise: Boite | null;
  readonly milieu: Boite;
  /** null : le lieu n'en veut pas. */
  readonly bras: Boite | null;
  readonly droite: Boite | null;
  readonly bas: Boite | null;
}

/** La maquette tient dans 960 × 588 : la plus petite fenêtre la montre entière. */
const [LARGE, HAUTE, PLEINE] = [960, 588, 2.6] as const;
/** Ce qu'il faut à la souris, en points ; une case d'une grille y échappe. */
export const CIBLE = 24;
/** Ce que la barre prend en haut. */
export const BARRE = 44;
/** Le bord de la fenêtre, à gauche et à droite. */
const [GAUCHE, DROITE] = [16, 14];
/** La colonne des bras : sa largeur, où elle commence, et l'air qui la sépare du milieu. */
export const COLONNE = 204;
const [HAUT, AIR] = [52, 24];
/** Le panneau de droite : une page de l'iPhone y tient telle quelle, et l'air avant lui. */
export const PANNEAU = 256;
export const AVANT = 22;
/** Sous ce qu'on joue, et au-dessus. */
const [SOUS, SUR] = [8, 14];
/** La frise : sa hauteur, au moins ; elle se clique, et l'air sous elle. */
const [FRISE, SOUS_ELLE] = [20, 4];

/** Les trois feux de macOS, en points de la page : leur milieu (principal/fenetre.ts), et où ils finissent. Le menu
 * « Zoom in » grossit leur place avec la page : ces points-là ne changent pas. L'air qui les suit, lui, est en unités : sur un
 * grand écran, le nom du morceau est écrit plus gros, et il lui en faut autant de plus. */
const [FEUX, FIN_DES_FEUX, APRES_LES_FEUX] = [26, 80, 14];

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);
export const echelle = (l: number, h: number): number => borne(Math.min(l / LARGE, h / HAUTE), 0.3, PLEINE);

/** « l » × « h » : la fenêtre, en points. */
export function mettreEnPlace(l: number, h: number, b: Besoins): Place {
  const s = echelle(l, h);
  const [L, H] = [l / s, h / s];
  const x = b.bras ? GAUCHE + COLONNE + AIR : GAUCHE;
  const xd = L - DROITE - PANNEAU;
  const fin = b.droite ? xd - AVANT : L - DROITE;
  const debout = b.droite && b.debout === true;
  const bas = b.bas > 0 ? { x, y: H - SOUS - b.bas, l: (debout ? fin : L - DROITE) - x, h: b.bas } : null;
  const frise =
    b.frise === true ? { x: GAUCHE, y: BARRE, l: L - DROITE - GAUCHE, h: Math.max(FRISE, CIBLE / s) } : null;
  const y = frise === null ? BARRE : frise.y + frise.h + SOUS_ELLE;
  const jusque = bas === null ? H - SOUS : bas.y - SUR;
  return {
    s,
    L,
    H,
    barre: { x: 0, y: 0, l: L, h: BARRE },
    ligne: FEUX / s,
    debut: FIN_DES_FEUX / s + APRES_LES_FEUX,
    frise,
    milieu: { x, y, l: fin - x, h: jusque - y },
    bras: b.bras ? { x: GAUCHE, y: y + HAUT - BARRE, l: COLONNE, h: H - HAUT - SOUS - (y - BARRE) } : null,
    droite: b.droite ? { x: xd, y, l: PANNEAU, h: (debout ? H - SOUS : jusque) - y } : null,
    bas,
  };
}

// --- Dans la colonne ------------------------------------------------------------------------------------------------

/** Combien un morceau a de bras, au plus. */
export const BRAS_MAX = 8;
/** La pieuvre : 128 × 64 points de dalle, d'un bord à l'autre de la colonne. */
export const PIEUVRE = COLONNE / 128;
/** Une ligne, au plus ; sous les huit, la rangée des mots. */
const [LIGNE, MOTS] = [42, 30];
const APRES_ELLE = 8;

/** La ligne de ce bras, comptée de 0, dans les unités de la fenêtre : un trait qui part d'elle sait où. */
export function ligneDuBras(bras: Boite, i: number): Boite {
  const y0 = 64 * PIEUVRE + APRES_ELLE;
  const h = Math.min(LIGNE, (bras.h - y0 - MOTS) / BRAS_MAX);
  return { x: bras.x, y: bras.y + y0 + i * h, l: bras.l, h };
}
/** Celui que touche ce point de la pieuvre (en points de sa dalle), de 0 à n − 1 : l'écart de leurs touches est celui du
 * dessin « tablette-joue ». */
export function brasSous(x: number, n: number): number {
  const ecart = n > 4 ? (n > 6 ? 102 : 98) / (n - 1) : 31;
  return Math.min(Math.max(Math.round((x - 64) / ecart + (n - 1) / 2), 0), Math.max(n - 1, 0));
}
/** La rangée des mots, sous les huit lignes. */
export function rangeeDesMots(bras: Boite): Boite {
  const r = ligneDuBras(bras, BRAS_MAX);
  return { ...r, y: r.y + 2, h: 26 };
}
