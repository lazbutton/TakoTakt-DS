// Où va chaque pièce de COMPOSE, en une fonction pure : les hauteurs et les colonnes de la maquette (outils/maquette_compose/,
// vivant.js), en unités de la fenêtre (../place.ts). Essayée à six tailles, de un à huit bras (essais/unitaires/
// compose-place.test.ts).
//
//        la barre
//        poulpe  |            noms                  | panneau
//        poulpe  | harmonie   harmonie              | (le son)
//        poulpe  | console    carte                 |
//        ---------- la séparation, qu'on tire ------|
//        accords                               fil  |
//        ligne                                 fil  |
//        editeur (dont grille)        banque   fil  | mesures
//        ce qu'on joue en bas                  fil  |
//
// Ce qui cède quand la place manque : le bras en filigrane (à la grille de le voir à sa hauteur), le nom du son sous celui du
// bras (à la console, d'après r), puis la séparation. À fond, la carte se replie : les noms, et le seul bras choisi.
import { tetes } from '../compo/futs/loi';
import { AVANT, CIBLE, PANNEAU, type Boite } from '../place';

export interface PlaceDeCompose {
  /** Points par unité ; ce que fait une cible au moins, en unités. */
  readonly s: number;
  readonly cible: number;
  /** La hauteur d'un bras, la même dans la console, sur la carte et sous la main de la pieuvre ; et combien il y en a. */
  readonly r: number;
  readonly bras: number;
  /** La carte est repliée : on n'y voit que le bras choisi, sur la première ligne. */
  readonly replie: boolean;
  /** Ce que la séparation donne à ce qu'on écrit, en unités, tel qu'il est vraiment ; et jusqu'où elle se tire. */
  readonly partage: number;
  readonly bornes: readonly [bas: number, haut: number];

  /** La pieuvre : sa tête à côté des noms, ses bras jusqu'au dernier. */
  readonly poulpe: Boite;
  /** Une ligne par bras, et la dernière pour en ajouter un. */
  readonly console: Boite;
  /** Les noms des sections, au-dessus de la carte ; ce que chacun y joue, bras par bras. Mêmes colonnes. */
  readonly noms: Boite;
  readonly carte: Boite;
  /** La ligne HARMONY, d'un bord de la console à celui de la carte ; celle-ci commence où commence « carte ». */
  readonly harmonie: Boite;

  // Ce qui s'écrit. null : ce n'est pas ouvert en ce moment.
  /** La règle d'accords de la section. Ses pas sont ceux de « grille ». */
  readonly accords: Boite | null;
  /** Le bras et la section, IDEA, VARY, les mesures. */
  readonly ligne: Boite | null;
  /** Les noms des lignes, la grille, les réglages du pas. */
  readonly editeur: Boite | null;
  /** Dans l'éditeur, là où tombent les pas, quel que soit le bras : x et l valent pour la règle et pour la bande. */
  readonly grille: Boite | null;
  /** Tout le son, à la place des notes : la règle, la ligne et l'éditeur s'en vont. */
  readonly son: Boite | null;
  /** La banque, entre la grille et le son du bras. */
  readonly banque: Boite | null;

  /** Le couloir du fil, de la règle d'accords au bas de la fenêtre, entre ce qu'on écrit et le son. */
  readonly fil: Boite;
  /** À droite : le son du bras, et dessous ce qu'on en voit. */
  readonly panneau: Boite;
  readonly mesures: Boite;
}

export interface EtatDeLaPlace {
  /** Points par unité (Place.s). */
  readonly s: number;
  /** Combien de bras a le morceau. */
  readonly bras: number;
  /** Ce qu'on écrit est un kit : ses huit fûts demandent plus de haut. */
  readonly kit: boolean;
  /** compose.partage : en unités, ce qu'on a donné à ce qu'on écrit ; négatif, à la carte. */
  readonly partage: number;
  readonly etage: 'notes' | 'son';
  readonly banque: boolean;
}

/** De haut en bas : chacune des deux lignes d'en-tête, la règle d'accords, la ligne, les réglages du pas. */
const [TETE, REGLE, LIGNE] = [18, 36, 26] as const;
export const REGLAGES_DU_PAS = 50;
/** Un bras : au plus haut d'office, au plus haut quand on tire ; ce que prennent les bras d'office, tous ensemble. */
const [R_OFFICE, R_TIRE, TOUS] = [24, 30, 144] as const;
/** Ce qui reste à la grille quand la carte prend tout ; à un kit, avec ses fûts et son énergie. */
const [GRILLE, GRILLE_D_UN_KIT] = [110, 176] as const;
/** Et à tout le son, à la place des notes : sa chaîne, trois rangs de réglages et ce qui les mène (sound/place.ts). */
const TOUT_LE_SON = 306;
/** De gauche à droite : la pieuvre, l'air, la console (sa part, ses bornes), l'air. */
const [POULPE, ENTRE, PART, CONSOLE, CONSOLE_LARGE, AIR] = [44, 4, 0.3743, 240, 300, 10] as const;
/** Les noms des lignes, devant la grille (compo/grille.ts). Tout ce qui s'écrit autour d'elle commence là aussi, quel que soit
 * le bras : la ligne, ce qu'on dit sous elle, les réglages du pas. */
export const NOMS = 40;
/** La banque, et l'air avant elle. */
const BANQUE = 256;
/** Le panneau : le dessin, le nom, les huit molettes, ALL SETTINGS ; puis neuf lignes d'effets, et l'air sous lui. */
const [LE_SON, EFFETS, LIGNE_D_EFFET, SOUS_LUI] = [292, 9, 14, 8] as const;

const borne = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

/** « b » : le milieu, entre la barre et ce qu'on joue en bas. « droite » : le panneau debout ; sans rien, à côté de « b ». */
export function placeDeCompose(
  b: Boite,
  o: EtatDeLaPlace,
  droite: Boite = { x: b.x + b.l + AVANT, y: b.y, l: PANNEAU, h: b.h },
): PlaceDeCompose {
  const cible = CIBLE / o.s;
  const n = Math.max(o.bras, 1);
  const bas = b.y + b.h;

  // La hauteur d'un bras, puis celle de la carte.
  const lignes = Math.min(n + 1, 8);
  const r0 = borne(TOUS / lignes, cible, Math.max(R_OFFICE, cible));
  const office = lignes * r0;
  const y1 = b.y + 2 * TETE;
  const reste = bas - y1 - office - REGLE - LIGNE;
  const auMoins =
    o.etage === 'son' ? TOUT_LE_SON - REGLE - LIGNE : (o.kit ? GRILLE_D_UN_KIT : GRILLE) + REGLAGES_DU_PAS;
  const serree = lignes * cible;
  // Tout le son n'a pas de quoi céder : sur une fenêtre large et basse, c'est la carte qui se serre.
  const cede = o.etage === 'son' ? serree - office : 0;
  const haut = office - r0;
  const large = Math.min(lignes * Math.max(R_TIRE, r0), office + Math.max(reste - auMoins, cede));
  const bornes = [office - large, haut] as const;
  // Entre la plus serrée et le repli, il n'y a rien à montrer : elle va au plus proche.
  const voulue = office - borne(Number.isFinite(o.partage) ? o.partage : 0, ...bornes);
  const replie = n > 1 && voulue < (serree + r0) / 2;
  const h = replie ? r0 : Math.max(voulue, Math.min(serree, office));
  const r = replie ? r0 : h / lignes;

  // Les colonnes.
  const xc = b.x + POULPE + ENTRE;
  const lc = borne(b.l * PART, CONSOLE, CONSOLE_LARGE);
  const xs = xc + lc + AIR;
  const ls = b.x + b.l - xs;

  // Ce qu'on écrit.
  const ya = y1 + h;
  const notes = o.etage === 'notes';
  const le = o.banque ? b.l - BANQUE - AVANT : b.l;
  const yl = ya + REGLE;
  const ye = yl + LIGNE;
  const editeur = { x: b.x, y: ye, l: le, h: bas - ye };
  // Devant les pas d'un kit, il y a son fût, son son, M et S (compo/zones-kit.ts).
  const devant = o.kit ? tetes(le).l : NOMS;

  const effets = EFFETS * Math.max(LIGNE_D_EFFET, cible);
  const hp = LE_SON + effets;
  const ym = droite.y + hp + SOUS_LUI;
  return {
    s: o.s,
    cible,
    r,
    bras: o.bras,
    replie,
    partage: office - h,
    bornes,
    poulpe: { x: b.x, y: b.y, l: POULPE, h: 2 * TETE + h },
    console: { x: xc, y: y1, l: lc, h },
    noms: { x: xs, y: b.y, l: ls, h: TETE },
    harmonie: { x: xc, y: b.y + TETE, l: b.x + b.l - xc, h: TETE },
    carte: { x: xs, y: y1, l: ls, h },
    accords: notes ? { x: b.x, y: ya, l: le, h: REGLE } : null,
    ligne: notes ? { x: b.x, y: yl, l: le, h: LIGNE } : null,
    editeur: notes ? editeur : null,
    grille: notes ? { x: b.x + devant, y: ye, l: le - devant, h: editeur.h - REGLAGES_DU_PAS } : null,
    son: notes ? null : { x: b.x, y: ya, l: le, h: bas - ya },
    banque: o.banque ? { x: b.x + b.l - BANQUE, y: ya, l: BANQUE, h: bas - ya } : null,
    fil: { x: b.x + b.l, y: ya, l: droite.x - b.x - b.l, h: droite.y + droite.h - ya },
    panneau: { ...droite, h: hp },
    mesures: { ...droite, y: ym, h: droite.y + droite.h - ym },
  };
}

/** La ligne de ce bras, compté de 0, dans la console comme sur la carte ; null : repliée, et ce n'est pas le choisi. */
export function ligneDeCompose(
  C: PlaceDeCompose,
  i: number,
  choisi: boolean,
): { readonly y: number; readonly h: number } | null {
  if (C.replie) return choisi ? { y: C.carte.y, h: C.r } : null;
  return { y: C.carte.y + i * C.r, h: C.r };
}

// --- Les colonnes de la carte ---------------------------------------------------------------------------------------

/** Un morceau plus court que cela ne remplit pas la carte : une section de huit mesures n'y est pas un mur. */
const AU_MOINS = 48;
/** Une section, au plus étroit : trois lettres de son nom. */
const ETROITE = 22;

/** Où commence et combien mesure chaque section, dans « l » unités : large comme elle dure, et jamais trop étroite. Les
 * noms, la ligne HARMONY, la carte et la frise prennent les mêmes. */
export function colonnes(mesures: readonly number[], l: number): readonly { readonly x: number; readonly l: number }[] {
  const moins = Math.min(ETROITE, l / Math.max(mesures.length, 1));
  const duree = mesures.map((m) => Math.max(m, 0));
  // Celles qui seraient trop étroites prennent leur minimum ; les autres se partagent le reste.
  const fixes = new Set<number>();
  let parMesure = 0;
  for (;;) {
    const libres = duree.filter((_, i) => !fixes.has(i)).reduce((a, m) => a + m, 0);
    const total = duree.reduce((a, m) => a + m, 0);
    parMesure = Math.min((l - fixes.size * moins) / Math.max(libres, 1e-9), l / Math.max(total, AU_MOINS));
    const neuves = duree.flatMap((m, i) => (!fixes.has(i) && m * parMesure < moins - 1e-9 ? [i] : []));
    if (neuves.length === 0) break;
    for (const i of neuves) fixes.add(i);
  }
  let x = 0;
  return duree.map((m, i) => {
    const c = { x, l: fixes.has(i) ? moins : m * parMesure };
    x += c.l;
    return c;
  });
}

/** Où tombe le pas « k » (avec sa fraction) d'une phrase de « n » pas, dans « l » unités. */
export const xDuPas = (k: number, n: number, l: number): number => (k * l) / Math.max(n, 1);
