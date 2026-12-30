// Ce que joue un kit : ce qui est écrit, plus ou moins ce qu'y change son énergie, et le fill. Rien n'est écrit au
// morceau. Des fonctions pures.
//
// La même loi est dans le moteur (moteur/src/sequence/futs.h), et les deux se jugent sur les mêmes vecteurs
// (contrats/vecteurs/futs/jeu.json) : ce qui change ici change là-bas. Tout s'y compte en entiers, pour que les deux
// tombent sur le même nombre.
//
//   jeuDuKit(p, tranche, { scene, main, fill })   fût par fût, soixante-quatre pas : ce qu'on entend, et d'où ça vient
//   fillDeLaMesure(p, tranche, mesure, depuis)    le fill qui finit cette mesure, s'il y en a un
//   ecrireLEnergie(p, tranche, { scene, main })   « Write it » : ce qu'on entend devient le motif
//
// Energy. De −50 à +50 ; 0 : comme c'est écrit. En dessous, les frappes se taisent de la moins lourde à la plus lourde :
// le fût, sa place dans la mesure, sa force. Au-dessus viennent des fantômes, puis des roulements, chacun à partir de
// son énergie. Les places se comptent en doubles croches de la mesure, d'un bout à l'autre de la boucle du fût : un
// motif à 1/32 ou en triolets n'a que celles qui tombent sur un de ses pas.
//
// Fill. La seconde moitié d'une mesure, réécrite. Un fût qu'il nomme joue ce qu'il dit, et rien d'autre ; le premier
// fait taire tous les autres, les trois suivants les laissent jouer.
//
// Les places se comptent dans la boucle, d'où qu'elle parte dans le motif : la variation que joue le kit (variations.ts)
// dit seulement quel pas écrit y tombe.
import { FUTS, reglage } from '../../gen/registre';
import { CONDITIONS } from '../conditions';
import type { Operation } from '../operations';
import { aUnKit } from '../pistes';
import {
  auMorceau,
  BATTERIE,
  PAS_VIDE,
  valeurDe,
  valeurParmi,
  VIDE,
  type Pas,
  type Projet,
  type Reglages,
  PAS_PAR_MOITIE,
  rangDeFrappe,
} from '../projet';
import { enTour, pasEcrit, tourDe, variationDeLaPiste } from '../variations';
import { longueurDuFut } from './longueur';

/** Ce que dure un pas de chaque motif.division, en impulsions (24 par noire). */
const DIVISIONS = [24, 12, 8, 6, 3] as const;
const DOUBLE_CROCHE = 6;
const MESURE = 96;
/** Les doubles croches d'une mesure ; d'une moitié. */
const PLACES = 16;
const MOITIE = PLACES / 2;

export const ENERGIE_MAX = 50;

const [KICK, CAISSE, CHARLEY, OUVERT, CLAP, TOM, PERC] = [0, 1, 2, 3, 4, 5, 6] as const;

/** Ce que pèse un fût, sur cent. */
const POIDS_DU_FUT = [100, 80, 40, 62, 70, 42, 34, 50] as const;
/** Ce que pèse une place, en impulsions depuis le début de la mesure, sur cent. */
const poidsDeLaPlace = (i: number): number =>
  i % 96 === 0 ? 100 : i % 48 === 0 ? 90 : i % 24 === 0 ? 80 : i % 12 === 0 ? 50 : 25;

/** Un fantôme : le fût, ses places, sa force, l'énergie où il paraît. Il y vient à 60 % de sa force, et l'a toute huit
 * points plus haut. */
const FANTOMES: readonly (readonly [fut: number, places: readonly number[], force: number, des: number])[] = [
  [CHARLEY, [0, 4, 8, 12], 34, 6],
  [CAISSE, [7], 30, 11],
  [CLAP, [4], 50, 14],
  [PERC, [1, 9], 42, 17],
  [CAISSE, [9], 26, 21],
  [TOM, [6], 50, 24],
  [CHARLEY, [2, 6, 10], 30, 27],
  [CAISSE, [15], 42, 30],
  [TOM, [13], 55, 33],
  [KICK, [14], 70, 36],
  [PERC, [4, 13], 40, 39],
  [CAISSE, [2], 28, 42],
  [KICK, [7], 55, 45],
  [CLAP, [15], 50, 47],
];
/** Une frappe écrite qui roule : le fût, la place, ses coups, l'énergie où elle s'y met. */
const ROULEMENTS: readonly (readonly [fut: number, place: number, coups: number, des: number])[] = [
  [CHARLEY, 7, 2, 22],
  [CHARLEY, 15, 2, 29],
  [CHARLEY, 3, 2, 35],
  [CHARLEY, 15, 3, 41],
  [CAISSE, 12, 2, 46],
];

/** Une frappe d'un fill : sa place (0 à 7, dans la moitié), sa force, ses coups, sa hauteur en demi-tons. */
type Coup = readonly [place: number, force: number, coups?: number, tune?: number];
interface Relance {
  /** Les autres fûts se taisent. */
  readonly seule: boolean;
  readonly futs: Readonly<Partial<Record<number, readonly Coup[]>>>;
}
/** Le premier est celui des maquettes ; les trois autres, des relances d'« Ideas » (modes/zones/grille/lois/idees.ts). */
const RELANCES: readonly Relance[] = [
  {
    seule: true,
    futs: {
      [KICK]: [
        [0, 100],
        [3, 80],
      ],
      [CAISSE]: [
        [0, 50],
        [2, 60],
        [4, 70, 2],
        [5, 78, 2],
        [6, 88, 3],
        [7, 100, 4],
      ],
      [OUVERT]: [[7, 80]],
      [TOM]: [
        [1, 70, 1, 7],
        [3, 80, 1, 4],
        [5, 90],
      ],
    },
  },
  {
    seule: false,
    futs: {
      [KICK]: [[0, 100]],
      [CAISSE]: [
        [5, 45],
        [6, 72],
        [7, 100],
      ],
    },
  },
  {
    seule: false,
    futs: {
      [TOM]: [
        [4, 72],
        [5, 45],
        [6, 72],
        [7, 100],
      ],
    },
  },
  {
    seule: false,
    futs: {
      [PERC]: [
        [2, 72],
        [4, 72],
        [6, 72],
        [7, 72],
      ],
    },
  },
];
export const NB_FILLS = RELANCES.length;

/** D'où vient ce qu'on entend à un pas. « ajoute » : l'énergie l'y met ; « retire » : écrit, mais l'énergie ou le fill le
 * fait taire ; « fill » : le fill le joue. */
export type Genre = 'ecrit' | 'ajoute' | 'retire' | 'fill';

export interface FrappeJouee {
  readonly genre: Genre;
  /** Le pas écrit qu'il lit, de 0 à 63 : au-delà de sa boucle, elle redit les premiers. */
  readonly pas: number;
  /** Il redit un pas d'avant. */
  readonly redit: boolean;
  /** La vélocité qu'on entend (« retire » : celle qu'on entendrait). */
  readonly force: number;
  readonly coups: number;
  /** L'énergie y a ajouté des coups. */
  readonly roule: boolean;
  /** La hauteur que lui donne le fill, en demi-tons. */
  readonly tune: number;
}

/** Un fill, et les pas du kit qu'il couvre (« fin » exclue). */
export interface Fill {
  readonly rang: number;
  readonly debut: number;
  readonly fin: number;
}
/** Le fill qu'on tient : partout, jusqu'à ce qu'on lâche. */
export const fillTenu = (rang: number): Fill => ({ rang, debut: 0, fin: Infinity });

export interface JeuDuKit {
  /** Ce que font ensemble la piste, la scène et la main. */
  readonly energie: number;
  /** La boucle du kit, et celle de chaque fût, en pas. */
  readonly longueur: number;
  readonly longueurs: readonly number[];
  /** Huit fûts, soixante-quatre pas chacun, comptés depuis le début de la boucle ; null : rien n'y est écrit, rien n'y
   * joue. */
  readonly futs: readonly (readonly (FrappeJouee | null)[])[];
}

export interface Contexte {
  /** La scène qui joue : son énergie s'ajoute à celle de la batterie. Absente : aucune. */
  readonly scene?: number | null;
  /** Les fûts que la scène fait jouer : c'est à leurs frappes qu'on compare le poids d'une frappe. Absent : les huit. Un
   * fût coupé à la main y reste, sinon le couper changerait les autres (futsDeLaScene). */
  readonly comptent?: readonly boolean[] | undefined;
  /** Ce qu'ajoute la main, de −1 à 1 (live.energie). */
  readonly main?: number;
  /** La variation que joue le kit, de 0 à 3 ; absente : la sienne (motif.depart). */
  readonly variation?: number;
  readonly fill?: Fill | null;
}

const arrondi = (v: number): number => Math.floor(v + 0.5);
const borner = (v: number): number => Math.min(Math.max(arrondi(v), -ENERGIE_MAX), ENERGIE_MAX);

/** Le motif d'une piste ; rien si elle n'est pas un kit. */
const motifDe = (p: Projet, tranche: number): Reglages =>
  (aUnKit(p, tranche) ? p.pistes[tranche]?.motif : null) ?? VIDE;

/** L'énergie d'un kit : la piste, et pour la batterie la scène et la main ; bornées ensemble, au point près. */
export function energieDuKit(p: Projet, tranche: number, { scene = null, main = 0 }: Contexte = {}): number {
  const sienne = valeurParmi(motifDe(p, tranche), reglage('motif.energie'));
  if (tranche !== BATTERIE) return borner(sienne);
  const deLaScene = scene === null ? 0 : valeurDe(p, auMorceau('scene.energie', scene));
  return borner(sienne + deLaScene + main * ENERGIE_MAX);
}

/** Ce que dure un pas d'un motif, en impulsions. */
const divisionDe = (motif: Reglages): number =>
  DIVISIONS[valeurParmi(motif, reglage('motif.division'))] ?? DOUBLE_CROCHE;

/** Tous les combien, en mesures, un fill vient seul (motif.relance) ; 0 : jamais. */
export const tousLesCombien = (p: Projet, tranche: number): number =>
  [0, 4, 8, 16][valeurParmi(motifDe(p, tranche), reglage('motif.relance'))] ?? 0;

/** Le fill qui finit cette mesure du morceau, et les pas qu'il y couvre ; null : aucun. « depuis » : les mesures passées
 * depuis le début de la scène. Les quatre fills viennent à tour de rôle, d'après la mesure du morceau. */
export function fillDeLaMesure(p: Projet, tranche: number, mesure: number, depuis: number): Fill | null {
  const n = tousLesCombien(p, tranche);
  if (n === 0 || depuis < 0 || (depuis + 1) % n !== 0) return null;
  const motif = motifDe(p, tranche);
  const parMesure = MESURE / divisionDe(motif);
  const debut = (mesure * parMesure + parMesure / 2) % valeurParmi(motif, reglage('motif.longueur'));
  return { rang: Math.floor(mesure / n) % NB_FILLS, debut, fin: debut + parMesure / 2 };
}

const actif = reglage('frappe.actif');
const velocite = reglage('frappe.velocite');
const roulement = reglage('frappe.roulement');
const condition = reglage('frappe.condition');

/** Les fûts de la batterie que cette scène fait jouer (scene.fut1 à fut8). */
export const futsDeLaScene = (p: Projet, scene: number): readonly boolean[] =>
  FUTS.map((_, f) => valeurDe(p, auMorceau(`scene.fut${(f + 1) as 1}`, scene)) !== 0);

/** Combien de frappes, parmi celles des fûts qui comptent, ne pèsent pas plus que celle-ci : de quoi savoir, à toute
 * énergie, si elle se tait ; et combien il y en a. */
function rangs(
  frappes: readonly (readonly Pas[])[],
  longueurs: readonly number[],
  pas: number,
  compte: (fut: number) => boolean,
): { readonly nb: number; readonly dessous: (fut: number, k: number) => number } {
  const poids = (f: number, k: number, x: Pas): number =>
    5 * (POIDS_DU_FUT[f] ?? 0) + 3 * poidsDeLaPlace((k * pas) % MESURE) + 2 * valeurParmi(x.reglages, velocite);
  const tous = frappes
    .flatMap((l, f) =>
      compte(f)
        ? l.slice(0, longueurs[f]).flatMap((x, k) => (valeurParmi(x.reglages, actif) === 1 ? [poids(f, k, x)] : []))
        : [],
    )
    .sort((a, b) => a - b);
  const dessous = (f: number, k: number): number => {
    const x = frappes[f]?.[k];
    if (x === undefined) return 0;
    const sien = poids(f, k, x);
    let [bas, haut] = [0, tous.length];
    while (bas < haut) {
      const milieu = (bas + haut) >> 1;
      if ((tous[milieu] ?? 0) <= sien) bas = milieu + 1;
      else haut = milieu;
    }
    return bas;
  };
  return { nb: tous.length, dessous };
}

/** Ce que joue ce kit, fût par fût et pas par pas. Une coupure à la main n'y change rien : elle se lit au morceau. */
export function jeuDuKit(p: Projet, tranche: number, contexte: Contexte = {}): JeuDuKit {
  const piste = aUnKit(p, tranche) ? p.pistes[tranche] : undefined;
  const motif = motifDe(p, tranche);
  const pas = divisionDe(motif);
  const energie = energieDuKit(p, tranche, contexte);
  const longueurs = FUTS.map((_, f) => (piste === undefined ? PAS_PAR_MOITIE : longueurDuFut(piste, f)));
  const tours = FUTS.map((_, f) => (piste === undefined ? PAS_PAR_MOITIE : tourDe(piste, f)));
  const variation = contexte.variation ?? (piste === undefined ? 0 : variationDeLaPiste(piste));
  const frappes = FUTS.map((_, f) => enTour(piste?.futs[f]?.frappes ?? [], variation, tours[f]));
  const compte = (f: number): boolean => contexte.comptent?.[f] ?? true;
  const { nb, dessous } = energie < 0 ? rangs(frappes, longueurs, pas, compte) : { nb: 0, dessous: () => 0 };
  const seuil = Math.min(Math.floor((-energie * nb) / ENERGIE_MAX), nb - 1);

  const boucle = (f: number): (FrappeJouee | null)[] => {
    const siennes = (frappes[f] ?? []).slice(0, longueurs[f]);
    const joue = siennes.some((x) => valeurParmi(x.reglages, actif) === 1);
    return siennes.map((x, k) => {
      const place = ((k * pas) % MESURE) / DOUBLE_CROCHE;
      const base = { pas: pasEcrit(variation, k, tours[f]), redit: false, roule: false, tune: 0 };
      if (valeurParmi(x.reglages, actif) === 1) {
        const coups = valeurParmi(x.reglages, roulement);
        const force = valeurParmi(x.reglages, velocite);
        if (energie < 0) return { ...base, genre: seuil >= dessous(f, k) ? 'retire' : 'ecrit', force, coups };
        const plus = ROULEMENTS.filter((r) => r[0] === f && r[1] === place && energie >= r[3]).map((r) => r[2]);
        const monte = Math.max(coups, ...plus);
        return { ...base, genre: 'ecrit', force, coups: monte, roule: monte > coups };
      }
      const g = FANTOMES.find((x) => x[0] === f && x[1].includes(place) && energie >= x[3]);
      if (g === undefined || !joue) return null;
      return { ...base, genre: 'ajoute', force: arrondi((g[2] * (12 + Math.min(energie - g[3], 8))) / 20), coups: 1 };
    });
  };

  // Une frappe « Fill » écrite, jouée ou non, prend la place des fills tout faits (S721). « No fill » se tait pendant.
  const siens = (piste?.futs ?? []).some((x) =>
    x.frappes.some(
      (y) => valeurParmi(y.reglages, actif) === 1 && valeurParmi(y.reglages, condition) === CONDITIONS.fill,
    ),
  );
  const horsFill = (f: number, x: FrappeJouee | null): boolean =>
    valeurParmi(piste?.futs[f]?.frappes[x?.pas ?? -1]?.reglages ?? {}, condition) === CONDITIONS.horsFill;
  const fill = contexte.fill ?? null;
  const relance = fill === null ? undefined : RELANCES[fill.rang % NB_FILLS];
  const enFill = (f: number, k: number, x: FrappeJouee | null, tour: number, redit: boolean): FrappeJouee | null => {
    if (fill === null || relance === undefined || k < fill.debut || k >= fill.fin) return x;
    const reste = horsFill(f, x) ? null : x;
    if (siens) return reste;
    const coups = relance.futs[f];
    if (coups === undefined && !relance.seule) return reste;
    const place = (((k - fill.debut) * pas) / DOUBLE_CROCHE) % MOITIE;
    const c = coups?.find(([ou]) => ou === place);
    if (c !== undefined)
      return {
        genre: 'fill',
        pas: pasEcrit(variation, tour, tours[f]),
        redit,
        force: c[1],
        coups: c[2] ?? 1,
        roule: false,
        tune: c[3] ?? 0,
      };
    return x === null || x.genre === 'ajoute' ? null : { ...x, genre: 'retire' };
  };

  const futs = FUTS.map((_, f) => {
    const l = boucle(f);
    const longueur = longueurs[f] ?? PAS_PAR_MOITIE;
    return Array.from({ length: Math.max(PAS_PAR_MOITIE, ...longueurs) }, (_, k) => {
      const tour = k % longueur;
      const x = l[tour] ?? null;
      return enFill(f, k, x === null || k < longueur ? x : { ...x, redit: true }, tour, k >= longueur);
    });
  });
  return { energie, longueur: valeurParmi(motif, reglage('motif.longueur')), longueurs, futs };
}

/** « Write it » : ce qu'on entend devient le motif, et l'énergie de la piste revient à 0 ; pour la batterie, celle de la
 * scène qui joue aussi, sinon elle s'appliquerait deux fois. La main, elle, n'est pas au morceau : à l'appelant de la
 * rendre. Un fût que la scène ne joue pas garde son motif : on ne l'entend pas. null : tout est déjà comme c'est écrit. */
export function ecrireLEnergie(
  p: Projet,
  tranche: number,
  { scene = null, main = 0, comptent, variation }: Contexte = {},
): Operation | null {
  const piste = p.pistes[tranche];
  if (piste === undefined || !aUnKit(p, tranche)) return null;
  const rendues = [
    { tranche, rang: 0, id: 'motif.energie' } as const,
    ...(tranche === BATTERIE && scene !== null ? [auMorceau('scene.energie', scene)] : []),
  ].filter((a) => valeurDe(p, a) !== 0);
  if (rendues.length === 0 && energieDuKit(p, tranche, { scene, main }) === 0) return null;
  const { futs, longueurs } = jeuDuKit(p, tranche, {
    scene,
    main,
    comptent,
    ...(variation === undefined ? {} : { variation }),
  });
  const operations = futs.flatMap((l, f): Operation[] => {
    if (comptent?.[f] === false) return [];
    const avant = piste.futs[f]?.frappes ?? [];
    // Ce qu'on entend, au pas écrit où il se lit.
    const lus = new Map(l.slice(0, longueurs[f]).flatMap((j) => (j === null ? [] : [[j.pas, j] as const])));
    let change = false;
    const apres = avant.map((x, k): Pas => {
      const j = lus.get(k);
      if (j === undefined || (j.genre === 'ecrit' && !j.roule)) return x;
      change = true;
      if (j.genre === 'retire') return PAS_VIDE;
      if (j.genre === 'ecrit') return { ...x, reglages: { ...x.reglages, 'frappe.roulement': j.coups } };
      return { ...PAS_VIDE, reglages: { 'frappe.actif': 1, 'frappe.velocite': j.force }, verrous: x.verrous };
    });
    if (!change) return [];
    // Un kit range ses frappes par moitiés.
    return [0, PAS_PAR_MOITIE].flatMap((de): Operation[] => {
      const pas = apres.slice(de, de + PAS_PAR_MOITIE);
      return pas.every((x, i) => x === avant[de + i])
        ? []
        : [{ op: 'poser_pas', tranche, rang: rangDeFrappe(f, de), pas }];
    });
  });
  return {
    op: 'ensemble',
    nom: 'energie',
    operations: [...operations, ...rendues.map((adresse): Operation => ({ op: 'regler', adresse, valeur: null }))],
  };
}
