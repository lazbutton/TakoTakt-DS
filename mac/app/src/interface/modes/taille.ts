// La mise en page d'une fenêtre de w × h : un seul calcul pour tous. C'est regler() d'outils/maquettes_compo.py,
// recopiée ligne pour ligne : la grille gagne des mesures tant qu'un pad garde 34 de large (64 au plus), la bande des
// pistes porte les tranches du mixage dès que la fenêtre leur laisse 410 de haut sans aplatir les pads, le panneau
// du son fait 316, 348 ou 392. Rien ne grossit : tout se déplie.
//
//   const t = taille(1440, 900);        t.zones.grille   la place de chaque zone, de chaque tiroir
//   taille(2560, 1440, { voir: 4 })     les quatre mesures, au choix
//
// Une fonction pure, sans écran : la fenêtre la lit par modes.taille (etat/modes.svelte.ts), un essai la compare à
// « tailles » de mac/maquettes/compo/donnees.json. Aucune zone ne refait ce calcul.

/** La barre, en haut de la fenêtre. */
export const BARRE = 52;
/** La plus petite fenêtre (principal.ts) : en dessous, la mise en page est la sienne et la fenêtre coupe. */
export const PLUS_PETITE = [1180, 760] as const;
/** Un pad garde cette largeur pour qu'une mesure de plus se montre d'elle-même, et ne s'étire jamais au-delà. */
export const PAD_ETROIT = 34;
export const PAD_LARGE = 64;
/** Un pad ne dépasse jamais cette hauteur. */
export const PAD_HAUT = 60;
/** Sous cette largeur, des mesures demandées (« Voir ») ne tiennent plus en pads : la grille les montre en rouleau.
 * Les planches ne donnent que deux repères : 23 se touche encore (compo/CompoGrandQuatre), 7 non (compo/CompoQuatre). */
export const PAD_QUI_SE_TOUCHE = 20;
/** La hauteur qu'il faut laisser au mixage pour que la bande porte les tranches. */
export const HAUTEUR_DU_MIXAGE = 410;
/** La bande des pistes, en places. */
export const BANDE_EN_PLACES = 170;
/** Le tiroir du mixage, déplié par-dessus la grille (compo/CompoMixage) : sa hauteur ne dépend pas de la fenêtre. */
export const TIROIR_DU_MIXAGE = 574;
/** L'écart entre deux pads, ce qu'un temps ajoute, l'écart entre deux mesures, l'écart entre deux places. */
const [PE, PT, PM, CG] = [5, 7, 16, 8];
/** Les trois premiers, d'un mot. */
export interface Ecarts {
  readonly pad: number;
  readonly temps: number;
  readonly mesure: number;
}
const LARGES: Ecarts = { pad: PE, temps: PT, mesure: PM };
/** Une place : sa hauteur. */
const CH = 112;

export const MESURES_VUES = [1, 2, 4] as const;
export type Mesures = (typeof MESURES_VUES)[number];
/** La bande des pistes : des places, ou les tranches du mixage. */
export type Bande = 'places' | 'tranches';
/** Une place dans la fenêtre, en pixels depuis son coin en haut à gauche. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
}
/** Les zones des deux modes. Les scènes ont la place de la grille, le live celle du son ; celles d'un kit (S300) prennent
 * la place de celles d'une piste : futs celle de grille, fut celle de son, et de même en Live. */
export const ZONES = ['grille', 'son', 'pistes', 'scenes', 'live', 'futs', 'fut', 'scenes-futs', 'live-futs'] as const;
export type NomDeZone = (typeof ZONES)[number];
/** Les tiroirs qui ont leur place. Un autre prend le rang du haut. */
export const TIROIRS = ['mixage', 'son', 'accords'] as const;
export type NomDeTiroir = (typeof TIROIRS)[number];

export interface Choix {
  /** Les mesures qu'on demande à voir (« Voir 1 · 2 · 4 ») ; rien : celles qui tiennent. */
  readonly voir?: Mesures | null | undefined;
  /** La bande repliée en places, même là où les tranches tiendraient. */
  readonly replie?: boolean | undefined;
  /** « Shape » d'un kit est ouvert : ses huit lignes se tassent (futs.vue vaut 'forme'). */
  readonly forme?: boolean | undefined;
}

/** Les pièces du centre d'un kit : zones/futs/<pièce>/Piece.svelte. */
export const PIECES_DES_FUTS = ['tete', 'lignes', 'loupe', 'pied', 'kits', 'forme'] as const;
export type PieceDesFuts = (typeof PIECES_DES_FUTS)[number];

/** Le centre d'un kit : ce qu'écrit donnees.json de mac/maquettes/batterie/ sous « tailles ». Tout se compte en pixels
 * depuis l'intérieur des marges de la zone. */
export interface TailleDesFuts {
  /** Les marges de la zone : les côtés ; le haut et le bas. */
  readonly marges: readonly [number, number];
  /** Ce qui reste entre elles. */
  readonly dedans: readonly [number, number];
  /** Les mesures montrées, celles qui tiennent d'elles-mêmes, et toutes celles qu'on peut demander. */
  readonly mesures: Mesures;
  readonly tiennent: Mesures;
  readonly possibles: readonly Mesures[];
  /** Un pas : sa largeur, sa hauteur ; ce qui le sépare des autres. */
  readonly pad: readonly [number, number];
  readonly ecarts: Ecarts;
  /** Les huit lignes et leurs pas, sans les pads des fûts ni les niveaux. */
  readonly pas: Place;
  /** Entre deux lignes. */
  readonly ecartDesLignes: number;
  /** Les pads des fûts, à gauche. */
  readonly padsDesFuts: number;
  /** Les niveaux, à droite ; aussi la colonne des boutons de la loupe. */
  readonly niveaux: { readonly x: number; readonly largeur: number };
  /** Les numéros des pas, sous les lignes : 14 de haut. */
  readonly numerosY: number;
  /** Les lignes sont tassées, la forme a leur place. */
  readonly forme: boolean;
  /** La place de chaque pièce. */
  readonly pieces: Readonly<Record<PieceDesFuts, Place>>;
}

/** Ce qu'écrit donnees.json sous « tailles », et la place de chaque zone. */
export interface Taille {
  /** La fenêtre mesurée. */
  readonly fenetre: readonly [number, number];
  /** 2400 de large au moins : les marges, les noms et les molettes des grandes fenêtres. */
  readonly grand: boolean;
  /** Les mesures que la grille montre en pads. */
  readonly mesures: Mesures;
  /** Celles qui tiennent d'elles-mêmes, en pads de 34 au moins. */
  readonly tiennent: Mesures;
  /** Celles qu'on a demandées ne tiennent pas en pads : la grille les montre en rouleau, dans la même place. */
  readonly rouleau: boolean;
  /** Un pad : sa largeur, sa hauteur (pour huit rangées). */
  readonly pad: readonly [number, number];
  /** La grille elle-même, sans les noms de ses rangées. */
  readonly grille: readonly [number, number];
  readonly ecartPad: number;
  readonly ecartTemps: number;
  readonly ecartMesure: number;
  /** La colonne des noms de rangées, à gauche de la grille. */
  readonly nomsDesRangees: number;
  /** Les marges de la fenêtre (les côtés et le bas ; le haut), et l'écart entre deux zones. */
  readonly marge: number;
  readonly margeHaut: number;
  readonly ecart: number;
  readonly panneauDuSon: number;
  readonly bande: Bande;
  readonly hauteurBande: number;
  /** Une place de la bande. */
  readonly place: readonly [number, number];
  /** Le motif en petit d'une place. */
  readonly motif: readonly [number, number];
  /** La largeur d'une tranche, quand la bande les porte. */
  readonly tranche: number;
  /** Dans la bande en tranches : un retour, le général. */
  readonly retour: number;
  readonly general: number;
  /** Une mesure du motif, sous la grille. */
  readonly mesure: readonly [number, number];
  /** La force des pas, sous la grille. */
  readonly voieDeLaForce: boolean;
  /** La hauteur de la grille et du son, au-dessus de la bande. */
  readonly rangDuHaut: number;
  readonly zones: Readonly<Record<NomDeZone, Place>>;
  /** Le centre d'un kit : un seul calcul pour toutes ses pièces. */
  readonly futs: TailleDesFuts;
  readonly tiroirs: Readonly<Record<NomDeTiroir, Place>>;
}

/** La division entière de Python, vers le bas. */
const div = (a: number, b: number): number => Math.floor(a / b);

/** Où commence le pas i, compté du premier pas montré (xp() des maquettes). */
export function debutDuPas(i: number, pad: number, e: Ecarts = LARGES): number {
  return i * (pad + e.pad) + div(i, 4) * e.temps + div(i, 16) * (e.mesure - e.temps);
}

/** Un pas d'un kit garde cette largeur pour qu'une mesure de plus se montre d'elle-même ; demandée, elle se montre
 * jusqu'à la seconde. En dessous, les pas se serrent, et l'on voit quatre mesures sur un portable : jusqu'à la
 * troisième, qui se vise encore. */
export const PAD_ETROIT_D_UN_KIT = 32;
const PAD_DEMANDE_D_UN_KIT = 18;
const PAD_SERRE_D_UN_KIT = 8;
const SERRES: Ecarts = { pad: 2, temps: 3, mesure: 8 };
/** Entre deux pièces : les lignes et leurs numéros, les numéros et la loupe, la loupe et le pied. */
const [SOUS_LES_LIGNES, NUMEROS, SOUS_LES_NUMEROS, SOUS_LA_LOUPE] = [6, 14, 6, 12];

/** Le centre d'un kit : la seconde moitié de disposer(), outils/maquettes_batterie/ecrans.js. « mesureHaute » : la hauteur
 * d'une mesure du pied. */
function tailleDesFuts(centre: Place, grand: boolean, mesureHaute: number, choix: Choix): TailleDesFuts {
  const [mx, my] = grand ? [20, 18] : [16, 14];
  const [large, haut] = [centre.largeur - 2 * mx, centre.hauteur - 2 * my];
  const padsDesFuts = grand ? 190 : 156;
  const x = padsDesFuts + 10;
  const auxPas = large - x - 12 - (grand ? 84 : 62);
  const pad = (n: number, e = LARGES): number =>
    Math.trunc(((auxPas - (n - 1) * (e.mesure + e.pad)) / n - 15 * e.pad - 3 * e.temps) / 16);
  const tiennent = MESURES_VUES.findLast((n) => n === 1 || pad(n) >= PAD_ETROIT_D_UN_KIT) ?? 1;
  const ecartsDe = (n: number): Ecarts => (n <= tiennent || pad(n) >= PAD_DEMANDE_D_UN_KIT ? LARGES : SERRES);
  const possibles = MESURES_VUES.filter((n) => n <= tiennent || pad(n, ecartsDe(n)) >= PAD_SERRE_D_UN_KIT);
  const mesures = possibles.findLast((n) => n <= (choix.voir ?? tiennent)) ?? 1;
  const ecarts = ecartsDe(mesures);
  // Les pas prennent toute la place : les niveaux gardent la leur, si grande que soit la fenêtre.
  const pw = pad(mesures, ecarts);
  const largeur = debutDuPas(16 * mesures - 1, pw, ecarts) + pw;
  const tete = 36;
  const y = tete + (grand ? 16 : 12);
  const reste = haut - y - SOUS_LES_LIGNES - NUMEROS - SOUS_LES_NUMEROS - SOUS_LA_LOUPE - mesureHaute;
  const forme = choix.forme === true;
  const ph = forme ? (grand ? 17 : 13) : div(reste * 0.735 - 7 * PE, 8);
  const ecart = forme ? 3 : PE;
  const hauteur = 8 * ph + 7 * ecart;
  const numerosY = y + hauteur + SOUS_LES_LIGNES;
  const loupe = { x: 0, y: numerosY + NUMEROS + SOUS_LES_NUMEROS, largeur: large, hauteur: reste - hauteur };
  const piedY = loupe.y + loupe.hauteur + SOUS_LA_LOUPE;
  const xNiveaux = x + largeur + 12;
  return {
    marges: [mx, my],
    dedans: [large, haut],
    mesures,
    tiennent,
    possibles,
    pad: [pw, ph],
    ecarts,
    pas: { x, y, largeur, hauteur },
    ecartDesLignes: ecart,
    padsDesFuts,
    niveaux: { x: xNiveaux, largeur: large - xNiveaux },
    numerosY,
    forme,
    pieces: {
      tete: { x: 0, y: 0, largeur: large, hauteur: tete },
      lignes: { x: 0, y, largeur: large, hauteur: numerosY + NUMEROS - y },
      loupe,
      pied: { x: 0, y: piedY, largeur: large, hauteur: mesureHaute },
      kits: { x: 0, y, largeur: large, hauteur: piedY - SOUS_LA_LOUPE - y },
      forme: loupe,
    },
  };
}

/** La mise en page d'une fenêtre de cette taille. */
export function taille(w: number, h: number, choix: Choix = {}): Taille {
  // Plus petite que la plus petite fenêtre (une interface grossie) : la mise en page ne se tasse pas davantage.
  const l = Math.max(Math.floor(w), PLUS_PETITE[0]);
  const ht = Math.max(Math.floor(h), PLUS_PETITE[1]);
  const grand = l >= 2400;
  const [marge, ecart, margeHaut] = grand ? [20, 14, 18] : [16, 12, 14];
  const panneauDuSon = l < 1800 ? 316 : grand ? 392 : 348;
  const nomsDesRangees = grand ? 96 : 84;
  const mesure = grand ? ([150, 44] as const) : ([116, 40] as const);
  /** La place de la grille : la carte, moins ses marges, les noms des rangées et leur écart. */
  const large = l - 2 * marge - ecart - panneauDuSon - 36 - nomsDesRangees - 8;
  const pad = (n: number): number => Math.trunc(((large - (n - 1) * (PM + PE)) / n - 15 * PE - 3 * PT) / 16);

  const tiennent = MESURES_VUES.findLast((n) => n === 1 || pad(n) >= PAD_ETROIT) ?? 1;
  const voir = choix.voir ?? null;
  const rouleau = voir !== null && voir > tiennent && pad(voir) < PAD_QUI_SE_TOUCHE;
  const mesures = voir === null || rouleau ? tiennent : voir;
  const padLarge = Math.min(pad(mesures), PAD_LARGE);
  const grilleLarge = debutDuPas(16 * mesures - 1, padLarge) + padLarge;

  const sousBarre = ht - BARRE - margeHaut - marge;
  const voieDeLaForce = ht >= 1300;
  /** La carte de la grille, sans la grille. */
  const autour = 144 + Math.max(mesure[1], 30) + (voieDeLaForce ? 58 : 0);
  const avecMixage = div(sousBarre - ecart - HAUTEUR_DU_MIXAGE - autour - 7 * PE, 8);
  const tranches = choix.replie !== true && avecMixage >= Math.max(40, 0.75 * padLarge);
  const padHaut = tranches
    ? Math.min(PAD_HAUT, avecMixage)
    : Math.min(PAD_HAUT, div(sousBarre - ecart - BANDE_EN_PLACES - autour - 8 - 7 * PE, 8));
  const grilleHaute = 8 * padHaut + 7 * PE;
  const hauteurBande = tranches ? sousBarre - ecart - (grilleHaute + autour) : BANDE_EN_PLACES;
  const [general, retour] = grand ? [150, 104] : [116, 78];
  const placeLarge = div(l - 2 * marge - 28 - 8 * CG - 116, 8);
  const tranche = div(l - 2 * marge - 28 - 2 * retour - general - 11 * CG - 1, 8);
  const rangDuHaut = ht - BARRE - margeHaut - marge - ecart - hauteurBande;

  const y = BARRE + margeHaut;
  const centre: Place = { x: marge, y, largeur: l - 2 * marge - ecart - panneauDuSon, hauteur: rangDuHaut };
  const droite: Place = { x: l - marge - panneauDuSon, y, largeur: panneauDuSon, hauteur: rangDuHaut };
  const bas: Place = { x: marge, y: y + rangDuHaut + ecart, largeur: l - 2 * marge, hauteur: hauteurBande };
  const haut: Place = { x: marge, y, largeur: l - 2 * marge, hauteur: rangDuHaut };
  const mixage = Math.min(TIROIR_DU_MIXAGE, ht - BARRE - margeHaut - marge);

  return {
    fenetre: [l, ht],
    grand,
    mesures,
    tiennent,
    rouleau,
    pad: [padLarge, padHaut],
    grille: [grilleLarge, grilleHaute],
    ecartPad: PE,
    ecartTemps: PT,
    ecartMesure: PM,
    nomsDesRangees,
    marge,
    margeHaut,
    ecart,
    panneauDuSon,
    bande: tranches ? 'tranches' : 'places',
    hauteurBande,
    place: [placeLarge, CH],
    motif: [placeLarge - 56, 28],
    tranche,
    retour,
    general,
    mesure,
    voieDeLaForce,
    rangDuHaut,
    zones: {
      grille: centre,
      son: droite,
      pistes: bas,
      scenes: centre,
      live: droite,
      futs: centre,
      fut: droite,
      'scenes-futs': centre,
      'live-futs': droite,
    },
    futs: tailleDesFuts(centre, grand, mesure[1], choix),
    tiroirs: {
      // Le mixage se déplie de la bande, vers le haut ; le son en grand et les accords laissent la bande visible.
      mixage: { x: marge, y: ht - marge - mixage, largeur: l - 2 * marge, hauteur: mixage },
      son: haut,
      accords: centre,
    },
  };
}

/** Deux places se recouvrent-elles ? Ce qu'un tiroir recouvre s'assombrit et ne se touche plus. */
export function seRecouvrent(a: Place, b: Place): boolean {
  return a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur;
}
