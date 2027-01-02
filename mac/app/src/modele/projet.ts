// Le projet en mémoire. Des données pures, jamais modifiées sur place : une opération en rend un nouveau,
// qui partage avec l'ancien tout ce qui n'a pas changé (comparer deux nœuds par === suffit alors).
//
// Les listes ont ici leur longueur entière (256 pas, 8 fûts, 256 fils…), les places libres tenues par un même
// objet vide ; dans le fichier, elles sont coupées après la dernière place qui dit quelque chose.
import {
  adresseValide,
  borner,
  FUTS,
  MODULES,
  NOMBRES,
  reglage,
  REGLAGES,
  reglageNomme,
  TRANCHE_MORCEAU,
  TRANCHES,
  type IdReglage,
  type Module,
  type Reglage,
} from '../gen/registre';
import { futDeDepart } from './kit';

export type Json = null | boolean | number | string | readonly Json[] | { readonly [cle: string]: Json };

/** Des valeurs par identifiant, dans leur unité. Un réglage absent vaut sa valeur par défaut. Un identifiant que
 * cette version ne connaît pas y reste tel quel, quelle que soit sa valeur. */
export type Reglages = Readonly<Record<string, Json>>;

/** Un pas d'une piste, ou une frappe d'un fût. Verrous : une cible (voir lireCible), la valeur qu'elle prend. */
export interface Pas {
  readonly reglages: Reglages;
  readonly verrous: Reglages;
  readonly autres?: Reglages;
}

/** Un fil de modulation. Sa place dans la table est son rang : elle ne change pas tant qu'il vit. */
export interface Fil {
  readonly source: string;
  readonly cible: string;
  readonly reglages: Reglages;
  readonly autres?: Reglages;
}

/** Une scène, ou une macro : un nom que le moteur ne lit pas, et des réglages. */
export interface Nomme {
  readonly nom: string;
  readonly reglages: Reglages;
  readonly autres?: Reglages;
}

/** Ce qu'une scène retient des réglages d'une piste (S730), par tranche : une cible, écrite comme celle d'un verrou, et la
 * valeur qu'elle prend tant que la scène joue. Un pas qui la verrouille l'emporte. Une tranche dont elle ne retient rien n'y est
 * pas. */
export type SonsDeScene = Readonly<Record<string, Reglages>>;
export interface Scene extends Nomme {
  /** Absent : elle ne retient rien. */
  readonly sons?: SonsDeScene;
}

/** Le bouton d'un plugin que tient une des huit places de son emplacement (S640). Ce qu'il vaut est un réglage comme un autre :
 * celui de sa place (idDeLaPlace), de 0 à 1, que les fils, les verrous et les macros savent mener. */
export interface BoutonTenu {
  /** Le numéro que le plugin lui donne : le même d'un Mac à l'autre, et d'une version à la suivante. */
  readonly bouton: number;
  /** Tel qu'il se nommait quand on l'a pris : de quoi le dire si le plugin manque, ou ne l'a plus. */
  readonly nom: string;
  readonly autres?: Reglages;
}

/** Le plugin d'effet du Mac que porte un emplacement (contrats/PROJET.md, « Un plugin »). */
export interface PluginPose {
  /** Celui de sa classe : 32 chiffres hexadécimaux, en majuscules. Lui seul le désigne. */
  readonly id: string;
  /** Tels qu'il se présentait quand on l'a posé : de quoi le nommer s'il manque. */
  readonly nom: string;
  readonly editeur: string;
  /** Son état, en base 64, tel que le moteur l'a rendu ; vide : tel qu'on l'a posé, on ne l'a pas encore lu. */
  readonly etat: string;
  /** Les boutons que tiennent ses places, dans leur ordre, jusqu'à la dernière occupée ; absent : aucune ne tient rien. */
  readonly boutons?: readonly (BoutonTenu | null)[];
  readonly autres?: Reglages;
}

/** Un effet dans son emplacement. Sa sorte est le nom de son module (« saturation », « fx_filtre »). */
export interface Effet {
  readonly sorte: string;
  readonly reglages: Reglages;
  /** Lequel, quand sa sorte est « plugin » ; toujours là alors, jamais ailleurs. */
  readonly plugin?: PluginPose;
  readonly autres?: Reglages;
}

/** Un point d'un LFO dessiné : sa place (0 à 1), sa valeur (0 à 1), la courbure du segment qui suit (−1 à 1). */
export type PointDessin = readonly [x: number, y: number, courbe: number];

/** Le son du Lab que joue une piste d'instrument à la place de son oscillateur 1 (contrats/PROJET.md, « Un son du Lab »). Il
 * va avec le son de la piste : en charger un autre l'emporte. */
export interface SampleDePiste {
  /** Celui de son fichier sur la carte de la DS, sans « .son ». */
  readonly nom: string;
  /** 1 : une note part au début de sa boucle, sans la tête. */
  readonly boucle: 0 | 1;
  /** 0 : à l'endroit ; 1 : à l'envers ; 2 : un sens sur deux, d'une note à l'autre. */
  readonly envers: 0 | 1 | 2;
  /** Le fichier .son, en base 64. */
  readonly octets: string;
}

/** Le son d'une piste. Celui d'un kit n'a que ses fils, ses macros et son suiveur : le reste est aux fûts. */
export interface Son {
  readonly nom: string;
  /** D'où il vient (la sonothèque en décide), ou rien. */
  readonly origine: string;
  readonly reglages: Reglages;
  readonly fils: readonly (Fil | null)[];
  /** Par LFO (« lfo2 »), ses points. */
  readonly dessins: Reglages;
  readonly macros: readonly Nomme[];
  readonly sample?: SampleDePiste;
  readonly autres?: Reglages;
}

/** D'où vient le son d'un fût, pour le nommer : le moteur n'en reçoit rien. « de » : le nom du kit, ou rien. x, y : sa
 * place sur la carte (futs/carte.ts), de 0 à 1. */
export interface SonDuFut {
  readonly nom: string;
  readonly sorte: SorteDeSonDeFut;
  readonly de: string;
  readonly x?: number;
  readonly y?: number;
}
/** Celui d'un kit, d'un modèle, un mélange ou une variation, un son gardé, un fichier posé sur sa ligne. */
export const SORTES_DE_SON_DE_FUT = ['kit', 'modele', 'mele', 'mien', 'sample'] as const;
export type SorteDeSonDeFut = (typeof SORTES_DE_SON_DE_FUT)[number];

export interface SampleSerre {
  readonly trames: number;
  readonly tete: number;
}
/** Le sample d'un fût (contrats/PROJET.md, « Un sample »). Ses octets voyagent avec le morceau ; le fût le joue quand
 * « fut_echantillon.actif » vaut 1. */
export interface Echantillon {
  readonly nom: string;
  /** En Hz. */
  readonly frequence: number;
  readonly canaux: 1 | 2;
  /** Des entiers de 16 bits, petit-boutistes, les canaux entrelacés, en base 64 ; serré, des trames AAC (ADTS). */
  readonly octets: string;
  /** Un long sample (S731) : combien de trames il dure, et combien le décodeur en rend de trop au début. */
  readonly serre?: SampleSerre;
  readonly autres?: Reglages;
}

export interface Fut {
  readonly reglages: Reglages;
  readonly frappes: readonly Pas[];
  readonly echantillon?: Echantillon;
  /** Absent : on le retrouve d'après ses réglages (sonDuFut, futs/prendre.ts). */
  readonly son?: SonDuFut;
  readonly autres?: Reglages;
}

/** Ce que joue une variation d'un bras, rendu en son (PRINT, S642 ; contrats/PROJET.md, « Un bras imprimé »). Les champs du
 * message piste_imprimee. */
export interface BoucleImprimee {
  /** De 0 à 15 : A à P. */
  readonly variation: number;
  /** Ce qu'elle dure dans le morceau, 24 par noire. */
  readonly impulsions: number;
  readonly trames: number;
  readonly tete: number;
  /** En dB. */
  readonly gain: number;
  /** De l'AAC, en trames ADTS, en base 64. */
  readonly octets: string;
}
/** Un bras imprimé : ses boucles, et ce qu'il était alors (imprimer.ts) : l'empreinte de tout ce qui fait son son
 * (empreinteDuBras), et celle de ce qu'il joue, ses notes (ecritDuBras). */
export interface Impression {
  readonly cle: string;
  readonly ecrit: string;
  readonly boucles: readonly BoucleImprimee[];
  readonly autres?: Reglages;
}

/** Ce que toute tranche du mixage a : huit emplacements d'effets, et ses réglages. */
export interface Bus {
  readonly reglages: Reglages;
  readonly effets: readonly (Effet | null)[];
  /** Le synthé en plugin qui joue la piste à la place de ses voix (S641) : un « plugin », comme dans un emplacement, au rang
   * SYNTHE. Une piste d'instrument seule en a un ; absent : ses voix. */
  readonly synthe?: Effet;
  readonly tranche: Reglages;
  readonly autres?: Reglages;
}

export interface Piste extends Bus {
  /** Tel qu'on l'a écrit ; vide : elle porte celui de sa sorte. Pour le montrer : nomDeLaPiste (pistes.ts). */
  readonly nom: string;
  /** Telle qu'on la lit du fichier, qui peut dire n'importe quoi. Pour la montrer : teinteDeLaPiste (pistes.ts). */
  readonly teinte: string;
  readonly son: Son;
  readonly motif: Reglages;
  /** 256 pas ; aucun pour un kit. */
  readonly pas: readonly Pas[];
  /** Huit fûts pour un kit (estUnKit) ; aucun pour un instrument. */
  readonly futs: readonly Fut[];
  /** Le son de la DS tel quel (projet importé) : « patch » et ses 68 valeurs (40 avant la version 10 de la DS) ; pour la batterie, « son », « modele »,
   * « echo », « volume », « envoi ». Et ce qui n'a pas de réglage ici : « canal », « sortie ». */
  readonly ds: Reglages;
  /** Son impression, à côté d'elle : un appareil à qui il manque un de ses plugins la joue (S642). Une piste d'instrument
   * seule en a une. */
  readonly imprime?: Impression;
  /** Ce qu'elle a laissé dans les types où elle n'est plus (changer_sorte) ; absent : elle n'en a pas changé. */
  readonly gardes?: Gardes;
}

/** Ce qu'une piste a laissé dans un type, et retrouve en y revenant (S512, sortes.ts). Le moteur n'en reçoit rien. */
export interface GardeDeSorte {
  /** La tranche où elle était. */
  readonly adresse: number;
  /** Son côté, DS ou Atelier. */
  readonly reglages: Reglages;
  /** Ce qui, dans son motif, faisait ce type : son sens, et s'il suivait les accords. */
  readonly motif: Reglages;
  readonly son: Son;
  readonly effets: readonly (Effet | null)[];
  readonly synthe?: Effet;
  /** D'un instrument : son impression. */
  readonly imprime?: Impression;
  /** Ses envois. */
  readonly tranche: Reglages;
  readonly ds: Reglages;
  /** D'un kit : ses huit fûts et leurs frappes. */
  readonly futs: readonly Fut[];
  /** D'un instrument devenu un kit : ses pas. Vide si la piste les a encore, ou si le kit les referait. */
  readonly pas: readonly Pas[];
  /** Les variations (0 à 15) où elle ne jouait rien, quand l'autre type y jouait : elles restent vides à son retour. */
  readonly vides: readonly number[];
  /** Ce que ses pas ont perdu en changeant de type : les verrous d'un effet qui n'y est plus. « pas.actif » dit s'ils
   * jouaient. Vide : rien. */
  readonly verrous: readonly Pas[];
  /** D'une mélodie : les pas qui jouaient C3, que rien n'écrit. Les autres pas sans note n'en avaient pas encore. */
  readonly c3: readonly number[];
  readonly autres?: Reglages;
}
/** Par type ; « autres » : ceux qu'une version plus neuve connaît. */
export type Gardes = { readonly [S in Sorte]?: GardeDeSorte } & { readonly autres?: Reglages };

/** D'où vient un projet importé de la DS. */
export interface Origine {
  /** Le nom de son fichier. */
  readonly ds: string;
  /** Le .sds entier, en base 64 : la console DS du moteur le rejoue. */
  readonly sds: string;
  /** Les sons du Lab qu'il nomme, en base 64, par le nom de leur fichier : la console les joue avec lui. Celui qui manquait
   * à l'import n'y est pas. */
  readonly sons?: Readonly<Record<string, string>>;
  /** Ce que le .sds dit de commun aux pistes et qui attend sa traduction : echo_temps, echo_retour… */
  readonly autres?: Reglages;
}

export interface Morceau {
  readonly reglages: Reglages;
  readonly accords: readonly Reglages[];
  readonly scenes: readonly Scene[];
  readonly autres?: Reglages;
}

export interface Projet {
  readonly nom: string;
  readonly origine: Origine | null;
  readonly morceau: Morceau;
  /** Rangées par tranche : pistes[8] est la piste de la tranche 8. Une tranche sans piste est un trou de la liste, que
   * map, some, forEach… sautent, mais ni « for … of » ni l'étalement (voir parTranche). Dans l'ordre : lesPistes. */
  readonly pistes: readonly Piste[];
  /** Leurs places : la tranche de la place 1, celle de la place 2… Chaque piste y est une fois. */
  readonly places: readonly number[];
  readonly retours: readonly Bus[];
  readonly general: Bus;
  /** Les réglages de portée « app » : jamais envoyés au moteur. */
  readonly app: Reglages;
  /** L'état de l'écran, libre. Il s'enregistre mais ne s'annule pas. */
  readonly ecran: Reglages;
  readonly autres?: Reglages;
}

/** Où vit un réglage, comme dans le protocole. */
export interface Adresse {
  readonly tranche: number;
  readonly rang: number;
  readonly id: IdReglage;
}

/** La tranche de la batterie : un kit, toujours. Une autre piste peut en être un aussi (estUnKit). */
export const BATTERIE = 4;
/** Les tranches qui peuvent porter une piste, d'après le contrat (adresses.json) : autant de pistes au plus. */
export const TRANCHES_DE_PISTE: readonly number[] = TRANCHES.filter((t) => t.sorte === 'piste').map((t) => t.n);
export const POINTS_MAX = 256;
/** Les accords d'un morceau : seize suites, A à P, de seize accords au plus (S802). Le rang d'un accord est toujours son adresse
 * entière, suite × 16 + place ; celle d'A est à la tête, là où étaient les seize d'avant. */
export const RANGS_DES_ACCORDS: number = NOMBRES.suites * NOMBRES.accords;
/** Le réglage qui dit combien une suite a d'accords. */
export const nombreDeLaSuite = (suite: number): IdReglage =>
  (suite === 0 ? 'morceau.nb_accords' : `morceau.nb_accords_${String.fromCharCode(97 + suite)}`) as IdReglage;
/** La sorte de l'effet qui porte un plugin du Mac. */
export const PLUGIN = 'plugin';
/** Le rang du synthé en plugin d'une piste, à la suite de ses huit effets : l'emplacement 8 du protocole. */
export const SYNTHE: number = NOMBRES.emplacements;
/** Les modules qui se posent dans un emplacement. Celui des plugins n'a pas de famille : il ne se choisit pas dans la
 * liste des effets, mais en choisissant un plugin. */
export const MODULES_DES_EFFETS: readonly Module[] = MODULES.filter((m) => m.famille !== null || m.module === PLUGIN);
/** Ce que le moteur prend au plus d'un état (messages.json, « plugin_etat ») : 3 Mo, en octets. */
export const ETAT_MAX = 3 * 1024 * 1024;
/** Un sample : une minute au plus, de 8 à 192 kHz (messages.json, « fut_echantillon »). */
export const SAMPLE_SECONDES_MAX = 60;
/** Au-delà de tant de secondes, un sample se range en AAC (serre.ts) ; plus court, il reste au bit près. */
export const SERRE_AU_DELA = 4;
export const SAMPLE_FREQUENCES = { min: 8000, max: 192_000 } as const;
/** Ce que pèsent au plus, ensemble et en base 64, les états des plugins, les samples et les bras imprimés d'un morceau. Un morceau
 * plein s'enregistre ainsi en deux dixièmes de seconde (S731), et tient dans TAILLE_MAX (lire.ts) avec tout le reste. */
export const ETATS_MAX = 16 * 1024 * 1024;
/** Ce qu'ils pesaient au plus avant la version 9 du format : plus lourd, un morceau ne s'ouvrait pas. */
export const ETATS_MAX_DE_LA_HUITIEME = 6 * 1024 * 1024;
export const LFOS = ['lfo1', 'lfo2', 'lfo3', 'lfo4'] as const;
export type IdLfo = (typeof LFOS)[number];

export const VIDE: Reglages = Object.freeze({});
export const PAS_VIDE: Pas = Object.freeze({ reglages: VIDE, verrous: VIDE });
export const NOMME_VIDE: Nomme = Object.freeze({ nom: '', reglages: VIDE });

/** Une liste de n fois le même élément. */
export function repeter<T>(n: number, v: T): readonly T[] {
  return Object.freeze(new Array<T>(n).fill(v));
}

const FUT_VIDE: Fut = Object.freeze({ reglages: VIDE, frappes: repeter(NOMBRES.pas, PAS_VIDE) });
const BUS_VIDE: Bus = Object.freeze({ reglages: VIDE, effets: repeter(NOMBRES.emplacements, null), tranche: VIDE });
export const SON_VIDE: Son = Object.freeze({
  nom: '',
  origine: '',
  reglages: VIDE,
  fils: repeter(NOMBRES.fils, null),
  dessins: VIDE,
  macros: repeter(NOMBRES.macros, NOMME_VIDE),
});
const PISTE_VIDE: Piste = Object.freeze({
  ...BUS_VIDE,
  nom: '',
  teinte: '',
  son: SON_VIDE,
  motif: VIDE,
  pas: repeter(NOMBRES.pas, PAS_VIDE),
  futs: [],
  ds: VIDE,
});
const KIT_VIDE: Piste = Object.freeze({ ...PISTE_VIDE, pas: [], futs: repeter(NOMBRES.futs, FUT_VIDE) });

/** Ce qu'est cette tranche pour le moteur quand elle ne porte aucune piste : tout à sa valeur par défaut. */
export const pisteVide = (tranche: number): Piste => (tranche === BATTERIE ? KIT_VIDE : PISTE_VIDE);

/** Cette piste est-elle un kit, huit fûts et leurs frappes, plutôt qu'un instrument et ses pas ? La batterie l'est
 * toujours, une autre quand « piste.sorte » le dit. */
export const estUnKit = (tranche: number, piste?: Pick<Piste, 'reglages'>): boolean =>
  tranche === BATTERIE || (piste !== undefined && valeurParmi(piste.reglages, reglage('piste.sorte')) !== 0);

/** Des pistes rangées par tranche. Ce qui n'y est pas est un trou, jamais undefined, et la liste s'arrête à sa dernière
 * piste : deux projets qui ont les mêmes pistes ont la même liste. */
export function parTranche(paires: Iterable<readonly [tranche: number, piste: Piste]>): readonly Piste[] {
  const pistes: Piste[] = [];
  for (const [tranche, piste] of paires) pistes[tranche] = piste;
  return pistes;
}

/** Ces pistes, dont celle de cette tranche est celle-là ; null : elle n'y est plus. */
export function avecPiste(pistes: readonly Piste[], tranche: number, piste: Piste | null): readonly Piste[] {
  const autres = pistes.flatMap((p, t) => (t === tranche ? [] : [[t, p] as const]));
  return parTranche(piste === null ? autres : [...autres, [tranche, piste]]);
}

/** Tout à sa valeur par défaut, sans aucune piste : l'état du moteur après projet_debut. */
export const PROJET_NU: Projet = Object.freeze({
  nom: '',
  origine: null,
  morceau: Object.freeze({
    reglages: VIDE,
    accords: repeter(RANGS_DES_ACCORDS, VIDE),
    scenes: repeter(NOMBRES.scenes, NOMME_VIDE),
  }),
  pistes: Object.freeze([]),
  places: Object.freeze([]),
  retours: repeter(2, BUS_VIDE),
  general: BUS_VIDE,
  app: VIDE,
  ecran: VIDE,
});

/** Ce que joue une piste : un kit (estUnKit), ou ce que dit son motif (sorteDe). */
export const SORTES = ['accords', 'basse', 'arpege', 'melodie', 'batterie'] as const;
export type Sorte = (typeof SORTES)[number];

/**
 * Le motif qui fait chaque sorte : « Accord » plaque l'accord ; « Joué » joue ce qu'écrivent les pas, leur degré dans
 * l'accord quand la piste suit les accords, leur note sinon ; les autres sens arpègent.
 */
export const MOTIFS: Readonly<Record<Sorte, Reglages>> = {
  accords: { 'motif.sens': 4 },
  basse: { 'motif.sens': 5 },
  arpege: VIDE,
  melodie: { 'motif.sens': 5, 'motif.suit': 0 },
  batterie: VIDE,
};

/** Le nom et la teinte de chaque sorte : ceux des cinq premières pistes. */
export const DE_LA_SORTE = Object.fromEntries(
  SORTES.map((s) => {
    const t = TRANCHES.find((x) => x.id === s);
    return [s, { nom: t?.nom ?? '', teinte: t?.teinte ?? '' }];
  }),
) as Readonly<Record<Sorte, { readonly nom: string; readonly teinte: string }>>;

/** Ce que dit « piste.sorte » d'un kit à cette tranche. La batterie n'en dit rien : elle en est un sans cela. */
export const reglagesDUnKit = (tranche: number): Reglages => (tranche === BATTERIE ? VIDE : { 'piste.sorte': 1 });

/** Une piste neuve de cette sorte : aucun pas, le son par défaut ; pour un kit, chaque fût à sa note et au son du kit de
 * départ (kit.ts). « tranche » : où il va, si ce n'est pas celle de la batterie. */
export function pisteNeuve(sorte: Sorte, tranche = BATTERIE): Piste {
  const note = reglage('fut.note');
  const vide = sorte === 'batterie' ? { ...KIT_VIDE, reglages: reglagesDUnKit(tranche) } : PISTE_VIDE;
  return {
    ...vide,
    ...DE_LA_SORTE[sorte],
    motif: MOTIFS[sorte],
    futs: vide.futs.map((f, i) => {
      const n = FUTS[i]?.[1] ?? note.defaut;
      return { ...f, reglages: { ...(n === note.defaut ? VIDE : { [note.id]: n }), ...futDeDepart(i) } };
    }),
  };
}

/** Un projet neuf : une piste de chaque sorte, chacune à la tranche et à la place de la DS. Elles sont à l'Atelier : le
 * coupe-continu est allumé (continu.ts). */
export function projetNeuf(nom: string): Projet {
  const general = { ...PROJET_NU.general, reglages: { 'general.continu': 1 } };
  const places = SORTES.map((_, t) => t);
  return { ...PROJET_NU, nom, pistes: SORTES.map((s) => pisteNeuve(s)), places, general };
}

// --- Où se range un réglage ---------------------------------------------------------------------

/** L'endroit d'un réglage dans le projet : sa portée, sauf pour la piste, qui en a trois. */
export type Lieu = Exclude<Reglage['portee'], 'piste'> | 'piste' | 'motif';

export function lieuDe(r: Reglage): Lieu {
  if (r.module === 'motif') return 'motif';
  // Le suiveur est une source de la grille : il va avec les fils du son.
  if (r.module === 'suiveur') return 'son';
  return r.portee;
}

export type Chemin = readonly (string | number)[];

const RETOURS = TRANCHES.filter((t) => t.sorte === 'retour').map((t) => t.n);
const GENERAL = TRANCHES.find((t) => t.sorte === 'general')?.n;

/** Le chemin d'une tranche : une piste, un retour, le général. */
export function cheminTranche(tranche: number): Chemin {
  if (tranche === GENERAL) return ['general'];
  const retour = RETOURS.indexOf(tranche);
  return retour < 0 ? ['pistes', tranche] : ['retours', retour];
}

/** Le chemin d'un effet, ou du synthé d'une piste (SYNTHE). */
export const cheminEffet = (tranche: number, rang: number): Chemin =>
  rang === SYNTHE ? [...cheminTranche(tranche), 'synthe'] : [...cheminTranche(tranche), 'effets', rang];

/** Un kit range d'abord les soixante-quatre premiers pas de ses huit fûts, à leurs places d'avant S730, puis les soixante-quatre
 * suivants (contrats/LISEZMOI.md). Le moteur fait pareil (rang_de_la_frappe, moteur/src/sequence/morceau.h). */
export const PAS_PAR_MOITIE = 64;
/** Un tour : huit lettres, A à H ou I à P. Une boucle dure huit mesures au plus, et n'en sort jamais (S831). */
export const PAS_PAR_TOUR = 2 * PAS_PAR_MOITIE;
/** Le premier pas de chacun de ces blocs, dans l'ordre où un kit les range. */
export const BLOCS: readonly number[] = Array.from({ length: NOMBRES.pas / PAS_PAR_MOITIE }, (_, b) => b * PAS_PAR_MOITIE); // prettier-ignore
const FRAPPES_PAR_MOITIE = NOMBRES.futs * PAS_PAR_MOITIE;
export const rangDeFrappe = (fut: number, k: number): number =>
  Math.floor(k / PAS_PAR_MOITIE) * FRAPPES_PAR_MOITIE + fut * PAS_PAR_MOITIE + (k % PAS_PAR_MOITIE);
export const futDuRang = (rang: number): number => Math.floor(rang / PAS_PAR_MOITIE) % NOMBRES.futs;
export const pasDuRang = (rang: number): number =>
  Math.floor(rang / FRAPPES_PAR_MOITIE) * PAS_PAR_MOITIE + (rang % PAS_PAR_MOITIE);

/** Le chemin d'un pas d'un instrument, ou d'une frappe d'un kit (rang : rangDeFrappe). */
export function cheminPas(tranche: number, rang: number, kit: boolean): Chemin {
  if (!kit) return ['pistes', tranche, 'pas', rang];
  return ['pistes', tranche, 'futs', futDuRang(rang), 'frappes', pasDuRang(rang)];
}

/** Le chemin des valeurs où vit un réglage. L'adresse est déjà vérifiée (adresseValide). */
export function cheminReglages(r: Reglage, tranche: number, rang: number): Chemin {
  const t = cheminTranche(tranche);
  const lieu = lieuDe(r);
  switch (lieu) {
    case 'morceau':
      return ['morceau', 'reglages'];
    case 'accord':
      return ['morceau', 'accords', rang];
    case 'scene':
      return ['morceau', 'scenes', rang, 'reglages'];
    case 'app':
      return ['app'];
    case 'piste':
    case 'general':
      return [...t, 'reglages'];
    case 'motif':
      return [...t, 'motif'];
    case 'son':
      return [...t, 'son', 'reglages'];
    case 'macro':
      return [...t, 'son', 'macros', rang, 'reglages'];
    case 'fil':
      return [...t, 'son', 'fils', rang, 'reglages'];
    case 'pas':
    case 'frappe':
      return [...cheminPas(tranche, rang, lieu === 'frappe'), 'reglages'];
    case 'fut':
      return [...t, 'futs', rang, 'reglages'];
    case 'effet':
      return [...cheminEffet(tranche, rang), 'reglages'];
    case 'tranche':
      return [...t, 'tranche'];
  }
}

/** Le nœud au bout d'un chemin, ou rien. */
export function noeudDe(racine: unknown, chemin: Chemin): unknown {
  let n = racine;
  for (const c of chemin) {
    if (typeof n !== 'object' || n === null || !Object.hasOwn(n, c)) return undefined;
    n = (n as Record<string | number, unknown>)[c];
  }
  return n;
}

/** La valeur d'un réglage dans ces valeurs : dans ses bornes, ou celle par défaut. */
export function valeurParmi(v: Reglages, r: Reglage): number {
  const x = Object.hasOwn(v, r.id) ? v[r.id] : undefined;
  return typeof x === 'number' ? borner(r, x) : r.defaut;
}

/** La valeur d'un réglage dans le projet. Un réglage qui n'y a pas de place (l'effet d'un autre emplacement, une
 * tranche sans piste, une adresse hors de sa portée) rend sa valeur par défaut. */
export function valeurDe(p: Projet, a: Adresse): number {
  const r = reglage(a.id);
  if (!adresseValide(r, a.tranche, a.rang)) return r.defaut;
  const v = noeudDe(p, cheminReglages(r, a.tranche, a.rang));
  return typeof v === 'object' && v !== null ? valeurParmi(v as Reglages, r) : r.defaut;
}

/** L'adresse d'un réglage du morceau, d'un accord ou d'une scène. */
export function auMorceau(id: IdReglage, rang = 0): Adresse {
  return { tranche: TRANCHE_MORCEAU, rang, id };
}

/** La tranche de ce numéro, avec ses effets ; undefined : elle ne porte aucune piste. */
export function busDe(p: Projet, tranche: number): Bus | undefined {
  return noeudDe(p, cheminTranche(tranche)) as Bus | undefined;
}

/** Ce que porte chaque rang d'une tranche : ses huit effets, puis son synthé s'il y en a un. */
export const etages = (b: Pick<Bus, 'effets' | 'synthe'>): readonly (Effet | null)[] =>
  b.synthe === undefined ? b.effets : [...b.effets, b.synthe];

/** Ce que porte cet emplacement, ou le synthé de la piste (SYNTHE) ; null : rien. */
export function effetDe(p: Projet, tranche: number, rang: number): Effet | null {
  const bus = busDe(p, tranche);
  return (rang === SYNTHE ? bus?.synthe : bus?.effets[rang]) ?? null;
}

// --- Les plugins --------------------------------------------------------------------------------

export interface PluginDuProjet {
  readonly tranche: number;
  /** Son emplacement. */
  readonly rang: number;
  readonly plugin: PluginPose;
}

/** Les plugins posés, tranche par tranche, dans l'ordre des chaînes ; le synthé d'une piste après ses effets. */
export const lesPlugins = (p: Projet): readonly PluginDuProjet[] =>
  TRANCHES.flatMap(({ n }) => {
    const bus = busDe(p, n);
    return (bus === undefined ? [] : etages(bus)).flatMap((e, rang) =>
      e?.plugin ? [{ tranche: n, rang, plugin: e.plugin }] : [],
    );
  });

/** Celui de cet emplacement ; undefined : il n'en porte pas. */
export const pluginDe = (p: Projet, tranche: number, rang: number): PluginPose | undefined =>
  effetDe(p, tranche, rang)?.plugin;
/** Une piste est-elle jouée par un synthé en plugin, ou le sera-t-elle dans un type qu'elle a quitté ? */
export const aDesSynthes = (p: Projet): boolean =>
  p.pistes.some((x) => x.synthe !== undefined) || lesGardes(p).some((g) => g.synthe !== undefined);

/** Ce que les pistes ont laissé dans d'autres types : rien n'en joue, mais le fichier le porte. */
export const lesGardes = (p: Projet): readonly GardeDeSorte[] =>
  p.pistes.flatMap(({ gardes }) => SORTES.flatMap((s) => gardes?.[s] ?? []));

/** Les places d'un plugin, et le réglage de chacune (de 0 à 7). */
export const PLACES_DE_PLUGIN = 8;
const IDS_DES_PLACES = REGLAGES.filter((r) => r.module === PLUGIN && r.court.startsWith('bouton')).map(
  (r) => r.id as IdReglage,
);
export function idDeLaPlace(place: number): IdReglage {
  const id = IDS_DES_PLACES[place];
  if (id === undefined) throw new RangeError(`no control ${place}`);
  return id;
}
/** La place dont c'est le réglage ; null : ce n'en est pas un. */
export function placeDuReglage(id: string): number | null {
  const k = IDS_DES_PLACES.findIndex((x) => x === id);
  return k < 0 ? null : k;
}

/** Ce que pèsent les états du projet dans son fichier. */
export const poidsDesEtats = (p: Projet): number =>
  lesPlugins(p).reduce((n, x) => n + x.plugin.etat.length, 0) +
  lesGardes(p).reduce((n, g) => n + etages(g).reduce((m, e) => m + (e?.plugin?.etat.length ?? 0), 0), 0);

/** Un sample du projet, et où il est. */
export interface SampleDuProjet {
  readonly tranche: number;
  readonly fut: number;
  readonly echantillon: Echantillon;
}
export const lesSamples = (p: Projet): readonly SampleDuProjet[] =>
  p.pistes.flatMap((piste, tranche) =>
    piste.futs.flatMap(({ echantillon }, fut) => (echantillon === undefined ? [] : [{ tranche, fut, echantillon }])),
  );
/** Le son du Lab que joue cette piste ; undefined : aucun. Un kit n'en joue pas. */
export const sampleDeLaPiste = (p: Projet, tranche: number): SampleDePiste | undefined => {
  const piste = p.pistes[tranche];
  return piste === undefined || estUnKit(tranche, piste) ? undefined : piste.son.sample;
};
/** Vient-il du morceau de la DS, tel quel ? Ses octets ne s'écrivent alors qu'une fois, avec l'origine. */
export const estDeLOrigine = (o: Origine | null, s: SampleDePiste): boolean => o?.sons?.[s.nom] === s.octets;
/** Le morceau porte-t-il des sons du Lab, par son origine ou par une de ses pistes ? */
export const aDesSonsDuLab = (p: Projet): boolean =>
  Object.keys(p.origine?.sons ?? {}).length > 0 || p.pistes.some((x) => x.son.sample !== undefined);
/** Ce que pèsent les samples d'un projet dans son fichier, en base 64 : ceux des fûts, et les sons du Lab. */
export const poidsDesSamples = (p: Projet): number =>
  lesSamples(p).reduce((n, x) => n + x.echantillon.octets.length, 0) +
  Object.values(p.origine?.sons ?? {}).reduce((n, x) => n + x.length, 0) +
  [...p.pistes.flatMap((x) => [x]), ...lesGardes(p)].reduce(
    (n, { son: { sample: s } }) => n + (s && !estDeLOrigine(p.origine, s) ? s.octets.length : 0),
    0,
  ) +
  lesGardes(p).reduce((n, g) => n + g.futs.reduce((m, f) => m + (f.echantillon?.octets.length ?? 0), 0), 0);

/** Le même nœud, sans cette clé. */
export const sansCle = <T extends object, C extends keyof T>(o: T, cle: C): Omit<T, C> =>
  Object.fromEntries(Object.entries(o).filter(([c]) => c !== cle)) as Omit<T, C>;
/** Ce que pèsent ses bras imprimés, de même. */
export const poidsDesImpressions = (p: Projet): number =>
  [...p.pistes.flatMap((x) => [x]), ...lesGardes(p)].reduce(
    (n, x) => n + (x.imprime?.boucles ?? []).reduce((m, b) => m + b.octets.length, 0),
    0,
  );

// --- Les cibles ---------------------------------------------------------------------------------

/** Ce que vise un fil ou un verrou, dans la même piste : un identifiant et un rang (l'emplacement, le fût, la macro). */
export interface Cible {
  readonly id: string;
  readonly rang: number;
}

/** « filtre1.coupure », ou « saturation.gain@2 » quand le rang n'est pas 0. */
export function ecrireCible(id: string, rang = 0): string {
  return rang === 0 ? id : `${id}@${rang}`;
}

export function lireCible(texte: string): Cible {
  const m = /^(.+)@(\d{1,4})$/.exec(texte);
  return m?.[1] === undefined ? { id: texte, rang: 0 } : { id: m[1], rang: Number(m[2]) };
}

/**
 * Ce réglage a-t-il sa place sur cette piste ? Son adresse peut être bonne sans qu'il l'ait : une même tranche porte un
 * instrument, avec son son et ses pas, ou un kit, avec ses fûts et leurs frappes.
 * @param kit ce qu'est la piste (estUnKit)
 */
export function aSaPlace(r: Reglage, tranche: number, rang: number, kit: boolean): boolean {
  if (!adresseValide(r, tranche, rang)) return false;
  // Le synthé d'une piste n'a que ses boutons, et un kit n'en a pas.
  if (r.portee === 'effet' && rang === SYNTHE) return !kit && placeDuReglage(r.id) !== null;
  if (r.portee === 'fut' || r.portee === 'frappe') return kit;
  return !kit || (r.portee !== 'son' && r.portee !== 'pas');
}

/** Le réglage que vise un verrou ou un fil de cette piste, s'il peut l'être. « kit » : ce qu'est la piste (estUnKit) ;
 * sans le dire, la batterie en est un, et elle seule. */
export function reglageVise(
  texte: string,
  tranche: number,
  par: 'fil' | 'verrou',
  kit = tranche === BATTERIE,
): (Cible & { r: Reglage }) | null {
  const c = lireCible(texte);
  const r = reglageNomme(c.id);
  if (r === undefined || r.retire || !(par === 'fil' ? r.seModule : r.seVerrouille)) return null;
  return aSaPlace(r, tranche, c.rang, kit) ? { ...c, r } : null;
}

/** L'emplacement que vise cette cible, si c'est un effet, ou SYNTHE. Un effet inconnu se reconnaît au nom de sa sorte. */
export function emplacementVise(cible: string, effets: readonly (Effet | null)[]): number | null {
  const { id, rang } = lireCible(cible);
  const r = reglageNomme(id);
  if (rang > SYNTHE) return null;
  if (r !== undefined) return r.portee === 'effet' ? rang : null;
  return effets[rang]?.sorte === id.slice(0, id.indexOf('.')) ? rang : null;
}

/** Le dessin d'un LFO ; vide s'il n'en a pas. */
export function dessinDe(son: Son, lfo: IdLfo): readonly PointDessin[] {
  return (son.dessins[lfo] ?? []) as unknown as readonly PointDessin[];
}

// --- Les octets (le .sds, l'état d'un plugin) ----------------------------------------------------

export function versBase64(o: Uint8Array): string {
  // Par morceaux : l'état d'un plugin peut faire des mégaoctets.
  let s = '';
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Combien d'octets fait ce texte, sans le décoder. */
export const octetsEnBase64 = (texte: string): number =>
  (texte.length / 4) * 3 - (texte.endsWith('==') ? 2 : texte.endsWith('=') ? 1 : 0);
/** Ce que dure un sample, serré ou non. */
export const tramesDuSample = (e: Pick<Echantillon, 'octets' | 'canaux' | 'serre'>): number =>
  e.serre?.trames ?? Math.floor(octetsEnBase64(e.octets) / (2 * e.canaux));
export const dureeEnSecondes = (e: Pick<Echantillon, 'octets' | 'canaux' | 'serre' | 'frequence'>): number =>
  tramesDuSample(e) / e.frequence;
/** Lève une erreur si le texte n'est pas en base 64. */
export function deBase64(texte: string): Uint8Array {
  return Uint8Array.from(atob(texte), (c) => c.charCodeAt(0));
}
