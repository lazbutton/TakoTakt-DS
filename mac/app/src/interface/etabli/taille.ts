// La taille de tout, sur l'établi : « mesurer() » de la maquette (outils/maquettes_etabli/page.js), recopiée en une
// fonction pure, sans la page. Un seul calcul pour toutes les sections : la largeur d'un écran, les écarts, la colonne
// des pistes, les onglets du son, la bande. essais/unitaires/etabli-socle.test.ts le compare aux mesures des planches
// (mac/maquettes/etabli/donnees.json) : une loi changée ici s'y voit.
//
// Trois façons de tenir :
//   court    l'iPhone à l'horizontal : moins de 520 points de haut. Une ligne de noms, deux écrans côte à côte, la bande.
//   couche   l'iPad et le Mac : deux écrans par rangée.
//   debout   l'iPad debout : l'un sous l'autre, à la largeur qui les fait tenir avec la bande.
// Et, à 2100 points de large et plus, une étagère à droite. La fenêtre réduite (le Split View de l'iPad) est « étroite »
// (estEtroit) : la page y repasse à la ligne des noms du téléphone, les deux écrans d'une rangée l'un sous l'autre. Un
// téléphone tenu debout n'a pas de mise en page à lui : l'app ne se tient qu'à l'horizontal (décision du 28 décembre
// 2026) ; il prend celle d'une fenêtre étroite.

export type Facon = 'court' | 'couche' | 'debout';

/** La place de la page, en points : la fenêtre moins les marges sûres de l'appareil. */
export interface Fenetre {
  readonly largeur: number;
  readonly hauteur: number;
}
/** Ce qu'il y a sur la page. */
export interface Quoi {
  /** Combien de pistes a le morceau. */
  readonly pistes: number;
  /** Le fil du son est là : combien il a d'étapes (6 pour un instrument, 5 pour un kit) ; 0 : on n'est pas au son. */
  readonly etapes?: number;
  /** À PICK, une ligne de familles tient lieu de noms : debout et à l'étroit, elle se met sur deux lignes, et les
   * écrans lui laissent la hauteur d'une légende de plus. */
  readonly familles?: boolean;
  /** COMPOSE : debout, la grille prend un peu plus que sa part. */
  readonly compose?: boolean;
  /** Sous un doigt : le « + » des pistes prend ses 44 points, les pistes un peu moins. */
  readonly doigt?: boolean;
}

export interface Taille {
  readonly facon: Facon;
  /** La fenêtre réduite : la ligne des noms du téléphone, une colonne, des pistes de téléphone. « facon » dit toujours
   * comment on la tient. */
  readonly etroit: boolean;
  /** De combien tout grossit sur un grand moniteur : de 1 à 1,4. */
  readonly z: number;
  /** La hauteur de la ligne du haut. */
  readonly haut: number;
  /** La colonne des pistes : sa largeur ; une vignette ; sur deux colonnes au-delà de cinq pistes sur un téléphone. */
  readonly pistes: {
    readonly colonne: number;
    readonly l: number;
    readonly h: number;
    readonly double: boolean;
    readonly ecart: number;
    /** La hauteur du « + », sous les pistes. */
    readonly plus: number;
    /** Les pixels par point du nom d'une piste. */
    readonly k: number;
  };
  /** La largeur d'un écran ; il est deux fois moins haut. */
  readonly ecran: number;
  /** Celle de tous les écrans d'une rangée, écart compris : la largeur de l'établi. */
  readonly largeur: number;
  /** L'écart entre deux écrans d'une rangée, et la marge de la page. */
  readonly ecart: number;
  /** L'écart entre deux rangées. */
  readonly entre: number;
  /** La hauteur de la ligne des noms, au-dessus d'un écran. */
  readonly legende: number;
  readonly colonnes: 1 | 2;
  /** La largeur de l'étagère ; 0 : il n'y en a pas. Et combien d'écrans y tiennent. */
  readonly etagere: number;
  readonly surEtagere: number;
  /** Le fil du son : la ligne du nom, un onglet. Sur un téléphone, les deux partagent une ligne de 44. */
  readonly tete: number;
  readonly onglet: { readonly l: number; readonly h: number };
  /** Les familles de PICK tiennent sur deux lignes (« Quoi.familles », debout et à l'étroit). */
  readonly deuxLignes: boolean;
  /** La bande : sa hauteur (sur un téléphone, ce qui reste sous les écrans : de 62 à 130), ses touches blanches. */
  readonly bande: { readonly h: number; readonly touches: number };
  /** Un petit écran d'une colonne (les quatre demandes d'ASK TAKO). */
  readonly petit: number;
}

/** En dessous, un doigt manque sa cible. */
export const CIBLE = 44;
/** L'iPhone à l'horizontal : la ligne du haut, celle des noms, ce que la bande garde au moins et prend au plus. */
export const COURT = { haut: 44, noms: 40, bandeMin: 62, bandeMax: 130, bas: 6 } as const;
/** À partir de là, une étagère. */
const VASTE = { largeur: 2100, hauteur: 800 } as const;

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export const estCourt = (f: Fenetre): boolean => f.hauteur < 520 && f.largeur > f.hauteur;

/**
 * Une fenêtre réduite : moins de 700 points de large (la moitié ou le tiers d'un iPad en Split View), ou tenue debout
 * et trop basse pour quatre écrans de 250 points l'un sous l'autre (les deux tiers d'un iPad couché, 771 × 820). Aucun
 * iPad en plein écran n'y tombe : le plus petit fait 744 × 1089. Sous 640 points de large, la ligne du haut se met sur
 * deux.
 */
export const ETROIT = { largeur: 700, hauteur: 900, unSeulHaut: 640, pistes: 64, onglets: 56 } as const;
export const estEtroit = (f: Fenetre): boolean =>
  !estCourt(f) && (f.largeur < ETROIT.largeur || (f.hauteur > f.largeur && f.hauteur < ETROIT.hauteur));

/** Ce que la maquette appelle Z : un grand moniteur agrandit aussi les petits écrans et les mots, un peu. */
export const grossiDe = (f: Fenetre): number => borne(Math.min(f.largeur / 1440, f.hauteur / 860), 1, 1.4);

export function mesurer(f: Fenetre, quoi: Quoi): Taille {
  const { largeur: W, hauteur: Ht } = f;
  const c = estCourt(f);
  const e = estEtroit(f);
  const z = c || e ? 1 : grossiDe(f);
  const n = Math.max(quoi.pistes, 0);
  const etapes = quoi.etapes ?? 0;

  // --- La ligne du haut, la colonne des pistes ---
  const haut = c ? COURT.haut : e && W < ETROIT.unSeulHaut ? 2 * COURT.haut : 64 * z;
  const double = c && n > 5;
  const wp = c ? (double ? 58 : 84) : e ? ETROIT.pistes : W < 1100 ? 124 : Math.round(156 * z);
  const colonne = c ? (double ? 2 * wp + 6 : wp) + 14 : e ? wp + 14 : W < 1100 ? 158 : 200 * z;
  const ecartDesPistes = c || e ? 6 : 14;
  const plus = c ? 0 : e ? CIBLE : Math.max(Math.round(30 * z), quoi.doigt === true ? CIBLE : 0);
  const rangs = double ? Math.ceil((n + 1) / 2) : n + 1;
  const hautDesPistes = Ht - haut - (c ? COURT.bas : 22);
  const hp = c
    ? Math.min(58, Math.floor((hautDesPistes - (rangs - 1) * ecartDesPistes) / rangs))
    : borne(
        Math.floor((hautDesPistes - plus - n * ecartDesPistes) / Math.max(n, 1)),
        e ? CIBLE : 40,
        e ? 72 : Math.round(150 * z),
      );
  const pistes = {
    colonne,
    l: wp,
    h: hp,
    double,
    ecart: ecartDesPistes,
    plus: c ? hp : plus,
    k: c || e || hp < 60 ? Math.min(1.5, (wp - 4) / 34) : 2.4 * z,
  };

  // --- Le lieu : les écrans, leurs noms, la bande ---
  // La page pose le lieu sur des points entiers.
  const lieuL = Math.round(W - colonne);
  const lieuH = Math.round(Ht - haut);
  let gv = c || e ? 8 : borne(Math.round(Ht * 0.02), 12, 28);
  const g = c || e ? 12 : borne(Math.round(W * 0.017), 16, 40);
  const H = lieuH - (c ? 8 : 22);
  const s = W >= VASTE.largeur && Ht >= VASTE.hauteur ? Math.round(borne(W * 0.16, 380, 560)) : 0;
  const Wl = lieuL - 2 * g - (s ? s + g : 0);
  const hl = c ? 26 : Math.round(32 * z);
  const col: 1 | 2 = e || Ht > W ? 1 : 2;
  const lw = (Wl - (col - 1) * g) / col;
  const surEtagere = s ? borne(Math.floor((H + gv) / (s / 2 + hl + gv)), 1, 4) : 0;
  const tete = c ? 34 : Math.round(44 * z);
  let l: number;
  let ho = 0;
  let hc: number;
  let deuxLignes = false;

  // À l'étroit : les onglets du son sur deux rangées de trois.
  const parRangee = e && etapes > 3 ? 3 : Math.max(etapes, 1);
  if (e) {
    // La ligne des noms (sur deux lignes au besoin), les deux écrans d'une rangée l'un sous l'autre (ensemble, aussi
    // hauts que l'un est large), la bande. Au son : le nom et ses mots (sur deux lignes), les onglets en plus.
    ho = etapes > 0 ? ETROIT.onglets : 0;
    const dessus = etapes > 0 ? 2 * tete + (etapes > 3 ? 2 : 1) * ho + 3 * gv : 0;
    const part = etapes === 0 && quoi.compose === true ? 1.12 : 1;
    l = Math.min(lw, (H - dessus - 2 * COURT.noms - COURT.bandeMin - 3 * gv) / part);
    hc = 84;
  } else if (etapes > 0) {
    // Au son : le nom du son, ses onglets, les écrans de l'étape, la bande.
    ho = c ? COURT.haut : borne(Math.round(H * 0.125), 62, 150);
    hc = c ? 84 : borne(Math.round(H * 0.15), 70, 170);
    const rangees = col === 1 ? 2 : 1;
    deuxLignes = !c && quoi.familles === true && col === 1 && Math.min(lw * col, H) < 700;
    const reste = (): number => H - tete - ho - hc - (2 + rangees) * gv - (rangees + (deuxLignes ? 1 : 0)) * hl;
    // À l'horizontal : une ligne pour le nom du son et ses onglets, une pour les noms, deux écrans, la bande.
    l = c
      ? Math.min(lw, 2 * (H - COURT.haut - COURT.noms - COURT.bandeMin - 3 * gv))
      : Math.min(lw, (2 * reste()) / rangees);
    if (!c) {
      // Ce qui reste de hauteur : aux onglets, puis au clavier, enfin aux intervalles ; jamais plus qu'une légende.
      const large = col * l + (col - 1) * g;
      const libre = (): number => reste() - (rangees * l) / 2;
      if (libre() > 0) {
        ho += Math.round(borne(Math.min(libre() * 0.35, (0.68 * (large - 70)) / 6 - ho), 0, 80));
        gv = Math.min(hl, gv + Math.min(10, libre() / (2 + rangees) / 2));
        hc = Math.min(hc + Math.floor(Math.max(0, libre())), Math.max(200, large * 0.22));
        if (libre() > 4) gv = Math.min(hl, gv + libre() / (2 + rangees));
      }
    }
  } else {
    const debout = col === 1 && !c;
    if (debout) gv = Math.min(gv, 14);
    l = debout
      ? Math.min(lw, (H - 4 * hl - 5 * gv - 84) / (quoi.compose === true ? 2.12 : 2))
      : c
        ? Math.min(lw, 2 * (H - COURT.noms - COURT.bandeMin - 2 * gv))
        : Math.min(lw, H - 2 * hl - 2 * gv - 78 * z);
    let reste = H - 2 * hl - 2 * gv - l;
    if (col === 2 && !c && reste > 130) {
      const d = borne(Math.min((reste - 130) / 4, hl - gv), 0, 24);
      gv += d;
      reste -= 2 * d;
    }
    hc = c || col === 1 ? 84 : borne(Math.floor(reste), 78, Math.max(190, l * 0.34));
  }
  // Un écran ne passe pas sous 250 points, sauf sur un téléphone, où il prend ce qu'il y a : la maquette le tenait
  // à 250 partout, et débordait de 5 points sur un SE (667 × 375) dès la sixième piste.
  l = Math.floor(c || e ? l : Math.max(l, 250));
  gv = Math.floor(gv);
  const large = col * l + (col - 1) * g;
  if (c) {
    // La bande prend ce qui reste sous les deux écrans, de 62 à 130 points, et ne les pousse jamais hors de la page.
    const dessus = (etapes > 0 ? COURT.haut + gv : 0) + (COURT.noms - gv + 2) + gv + l / 2 + gv;
    hc = Math.floor(borne(lieuH - COURT.bas - dessus - 2, COURT.bandeMin, COURT.bandeMax));
  }
  return {
    facon: c ? 'court' : Ht > W ? 'debout' : 'couche',
    etroit: e,
    z,
    haut,
    pistes,
    ecran: l,
    largeur: large,
    ecart: g,
    entre: gv,
    legende: hl,
    colonnes: col,
    etagere: s,
    surEtagere,
    tete,
    deuxLignes,
    onglet: { l: Math.floor((large - (parRangee - 1) * 14) / parRangee), h: ho },
    bande: {
      h: hc,
      touches: c || e ? Math.max(8, Math.floor(large / CIBLE)) : large > 1500 ? 29 : large > 900 ? 22 : 15,
    },
    petit: 2 * Math.floor((l / 2 - 18) / 4),
  };
}

/** Sur un téléphone, le nom du son, ses onglets et ses mots se partagent une ligne : un onglet prend ce que les autres
 * laissent. « autres » : la largeur du nom et des mots, écarts compris. Sous 44 points, il faut serrer (les deux
 * flèches du nom s'en vont). */
export function ongletCourt(largeur: number, autres: number, etapes: number): { l: number; serre: boolean } {
  const l = Math.floor((largeur - autres - 6 * (etapes - 1) - 6) / Math.max(etapes, 1));
  return { l: Math.max(40, l), serre: l < CIBLE };
}

/** Les cinq tailles convenues des essais et des photos (mac/PLAN-IPHONE.md, « Les noms convenus »). */
export const TAILLES = {
  iphone: { largeur: 844, hauteur: 390 },
  ipad: { largeur: 1180, hauteur: 820 },
  debout: { largeur: 820, hauteur: 1180 },
  mac: { largeur: 1440, hauteur: 900 },
  grand: { largeur: 2560, hauteur: 1175 },
} as const satisfies Record<string, Fenetre>;
