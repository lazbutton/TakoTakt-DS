// Croiser : quatre sons aux coins d'un carré, un point entre eux, un son. Dans un coin, exactement le sien.
//
// - Un réglage continu se mélange sur sa jauge (à mi-chemin de 100 Hz et de 10 kHz : 1 kHz), chacun pour sa part.
// - Un choix (une onde, un type de filtre, un accord en demi-tons, un nombre de voix) ne se mélange pas : c'est celui
//   du coin le plus proche.
// - Un module éteint est un module à zéro : il ne donne pas son avis. Quand un seul coin a un troisième oscillateur,
//   c'est le sien, avec tous ses réglages, qui monte à mesure qu'on s'en approche. Un effet de même, par sa part.
// - Les fils se réunissent, chacun pour sa part ; les macros, leurs noms et leurs fils sont ceux du coin le plus proche.
import { MODULES, NOMBRES, reglage, REGLAGES, type IdReglage, type Reglage } from '../gen/registre';
import { ErreurOperation } from './operations';
import {
  ecrireCible,
  LFOS,
  lireCible,
  repeter,
  valeurParmi,
  VIDE,
  type Effet,
  type Fil,
  type Json,
  type Nomme,
  type Reglages,
  type Son,
} from './projet';
import type { FichierSon } from './sons';
import {
  agit,
  aLaPlace,
  connu,
  lire,
  macroDuFil,
  modulesVivants,
  placeDe,
  poser,
  sansEffet,
  telQuel,
  type Pose,
} from './varier.commun';
import { intensitePrevue, monterDe } from './varier.niveau';

/** En haut à gauche, en haut à droite, en bas à gauche, en bas à droite. */
export type Coins = readonly [FichierSon, FichierSon, FichierSon, FichierSon];
export type Parts = readonly [number, number, number, number];

const borne = (v: number): number => Math.min(1, Math.max(0, v));

/** Ce que pèse chaque coin quand le point est là : x de gauche à droite, y de haut en bas, de 0 à 1. Leur somme est 1. */
export function partsDuPoint(x: number, y: number): Parts {
  const [a, b] = [borne(x), borne(y)];
  return [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
}

/** Le rang du coin le plus proche, celui qui pèse le plus ; à égalité, le premier. */
export function coinProche(parts: Parts): number {
  return parts.indexOf(Math.max(...parts));
}

/** Un coin pour ce point : son son, ce qu'il pèse, ce qui s'y entend. */
interface Coin {
  readonly s: FichierSon;
  readonly part: number;
  readonly vivants: ReadonlySet<string>;
  /** La clé de chacun de ses effets qui agissent, par emplacement : « echo#0 », le premier de sa sorte. */
  readonly cles: readonly (string | null)[];
}

const plusProche = <T extends { readonly part: number }>(l: readonly T[]): T | undefined =>
  l.reduce<T | undefined>((a, b) => (a === undefined || b.part > a.part ? b : a), undefined);

/** Une valeur de chaque coin, avec ce qu'il pèse. */
const peser = <T extends { readonly part: number }>(
  l: readonly T[],
  valeur: (c: T) => number,
): readonly (readonly [valeur: number, part: number])[] => l.map((c) => [valeur(c), c.part] as const);

/** La moyenne de ces valeurs sur la jauge du réglage ; si elles sont toutes la même, elle-même, au bit près. */
function meler(r: Reglage, l: readonly (readonly [valeur: number, part: number])[]): number {
  const premiere = l[0];
  if (premiere === undefined) return r.defaut;
  if (l.every(([v]) => v === premiere[0])) return premiere[0];
  const tout = l.reduce((somme, [, p]) => somme + p, 0);
  return aLaPlace(r, l.reduce((somme, [v, p]) => somme + p * placeDe(r, v), 0) / tout);
}

/** Les dosages d'un fût vont au carré (50 % : −12 dB) : ils se mélangent en puissance, sinon un corps qui s'en va
 * pendant qu'un bruit arrive laisserait un trou au milieu. */
function melerEnPuissance(l: readonly (readonly [valeur: number, part: number])[]): number {
  const premiere = l[0]?.[0] ?? 0;
  if (l.every(([v]) => v === premiere)) return premiere;
  const tout = l.reduce((somme, [, p]) => somme + p, 0);
  return (l.reduce((somme, [v, p]) => somme + p * v ** 4, 0) / tout) ** 0.25;
}

/** Un réglage parmi des coins qui le portent : mêlé s'il est continu, sinon celui du plus proche. */
function choisir<T extends { readonly part: number }>(r: Reglage, l: readonly T[], de: (c: T) => Reglages): number {
  if (r.genre === 'continu')
    return meler(
      r,
      peser(l, (c) => valeurParmi(de(c), r)),
    );
  const proche = plusProche(l);
  return proche === undefined ? r.defaut : valeurParmi(de(proche), r);
}

/** Ce que cette version ne connaît pas vient du coin le plus proche, tel quel. */
function inconnus(v: Reglages): Pose {
  return Object.fromEntries(Object.entries(v).filter(([id]) => connu(id) === undefined));
}

// ---- Le son : ses réglages.

const INTERRUPTEUR = /^(osc[1-3]|filtre[12])\.actif$/;
/** Ce qui dose un module, et ce qui l'éteint : éteint, il est à zéro. */
const DOSES: Readonly<Record<string, IdReglage>> = {
  'melange.osc1': 'osc1.actif',
  'melange.osc2': 'osc2.actif',
  'melange.osc3': 'osc3.actif',
  'filtre1.melange': 'filtre1.actif',
  'filtre2.melange': 'filtre2.actif',
};

/** La valeur d'un réglage telle qu'elle s'entend dans ce son. */
function entendue(v: Reglages, r: Reglage): number {
  const par = DOSES[r.id];
  if (par !== undefined && lire(v, par) === 0) return 0;
  if (r.id === 'melange.fm' && lire(v, 'melange.mode') !== 2) return 0;
  return valeurParmi(v, r);
}
const estDose = (id: string): boolean => DOSES[id] !== undefined || id === 'melange.fm';

/** Ce réglage dit-il quelque chose de ce son ? */
const compte = (c: Coin, r: Reglage): boolean => c.vivants.has(r.prefixe) && !sansEffet(c.s.son.reglages, r);

const REGLAGES_DU_SON = REGLAGES.filter((r) => !r.retire && (r.portee === 'son' || r.module === 'suiveur'));

function reglagesDuSon(coins: readonly Coin[], proche: Coin): Reglages {
  const v = inconnus(proche.s.son.reglages);
  const de = (c: Coin): Reglages => c.s.son.reglages;
  for (const r of REGLAGES_DU_SON) {
    if (estDose(r.id)) {
      // Éteint partout : personne ne le dose, il garde le réglage qu'il a au plus proche.
      const chaque = peser(coins, (c) => entendue(de(c), r));
      poser(v, r, chaque.every(([x]) => x === 0) ? valeurParmi(de(proche), r) : meler(r, chaque));
    } else if (INTERRUPTEUR.test(r.id)) {
      poser(v, r, coins.some((c) => c.vivants.has(r.prefixe)) ? 1 : valeurParmi(de(proche), r));
    } else {
      const parlent = coins.filter((c) => compte(c, r));
      poser(v, r, parlent.length === 0 ? valeurParmi(de(proche), r) : choisir(r, parlent, de));
    }
  }
  return v;
}

/** Le dessin d'un LFO va avec sa forme : celui du plus proche des coins qui s'en servent. */
function dessinsMeles(coins: readonly Coin[], proche: Coin): Reglages {
  const paires = LFOS.flatMap((id): [string, Json][] => {
    const d = (plusProche(coins.filter((c) => c.vivants.has(id))) ?? proche).s.son.dessins[id];
    return d === undefined ? [] : [[id, d]];
  });
  return paires.length === 0 ? VIDE : Object.fromEntries(paires);
}

// ---- Les effets.

const MODULES_DES_EFFETS = new Set(MODULES.filter((m) => m.famille !== null).map((m) => m.module));

function clesDesEffets(effets: readonly (Effet | null)[]): (string | null)[] {
  const vus = new Map<string, number>();
  return effets.map((e) => {
    if (!agit(e)) return null;
    const k = vus.get(e.sorte) ?? 0;
    vus.set(e.sorte, k + 1);
    return `${e.sorte}#${k}`;
  });
}

/**
 * La chaîne du croisement : les effets des quatre coins, réunis. Son ordre ne dépend pas du point, pour qu'un effet
 * garde sa place pendant qu'on le tire : celui du premier coin ; ce que les suivants ont de plus s'y glisse derrière
 * l'effet qui le précède chez eux. Au-delà de huit, ceux des coins les plus lointains s'en vont ; ceux du plus proche
 * restent tous.
 */
function chaineMelee(coins: readonly Coin[], proche: Coin): readonly string[] {
  const chaine: string[] = [];
  for (const c of coins) {
    let ici = -1;
    for (const cle of c.cles) {
      if (cle === null || (c !== proche && !MODULES_DES_EFFETS.has(cle.split('#')[0] ?? ''))) continue;
      const deja = chaine.indexOf(cle);
      if (deja < 0) chaine.splice(++ici, 0, cle);
      else ici = Math.max(ici, deja);
    }
  }
  const poids = (cle: string): number =>
    proche.cles.includes(cle) ? 2 : coins.reduce((n, c) => n + (c.cles.includes(cle) ? c.part : 0), 0);
  const gardes = new Set([...chaine].sort((a, b) => poids(b) - poids(a)).slice(0, NOMBRES.emplacements));
  return chaine.filter((cle) => gardes.has(cle));
}

const effetDe = (c: Coin, cle: string): Effet | null => c.s.effets[c.cles.indexOf(cle)] ?? null;

/** Par où un effet arrive et s'en va : sa part. Un vibrato remplace le son ; à côté du son direct, sa copie retardée le
 * creuserait : c'est sa profondeur qui monte. */
const doseDe = (sorte: string): string => (sorte === 'vibrato' ? 'profondeur' : 'melange');

function effetMele(coins: readonly Coin[], cle: string): Effet | null {
  const lont = coins.filter((c) => c.cles.includes(cle));
  const proche = plusProche(lont);
  const modele = proche && effetDe(proche, cle);
  if (!modele || !MODULES_DES_EFFETS.has(modele.sorte)) return modele ?? null;
  const sien = (c: Coin): Reglages => effetDe(c, cle)?.reglages ?? VIDE;
  const v = inconnus(modele.reglages);
  for (const r of REGLAGES) {
    if (r.module !== modele.sorte || r.retire) continue;
    if (r.court === doseDe(modele.sorte)) {
      // Zéro chez ceux qui ne l'ont pas.
      const part = (c: Coin): number => (lont.includes(c) ? valeurParmi(sien(c), r) : 0);
      poser(v, r, meler(r, peser(coins, part)));
    } else poser(v, r, choisir(r, lont, sien));
  }
  return { ...modele, reglages: v };
}

// ---- Les fils et les macros.

/** La cible d'un fil de ce coin dans le son croisé ; null : elle visait un effet qui n'y est pas. */
function cibleMelee(c: Coin, chaine: readonly string[], cible: string): string | null {
  const { id, rang } = lireCible(cible);
  if (connu(id)?.portee !== 'effet') return cible;
  const cle = c.cles[rang];
  const ici = cle === null || cle === undefined ? -1 : chaine.indexOf(cle);
  return ici < 0 ? null : ecrireCible(id, ici);
}

function filsMeles(coins: readonly Coin[], proche: Coin, chaine: readonly string[]): readonly (Fil | null)[] {
  // Les fils qu'aucune macro ne mène : le même (sa source, sa cible, son « via ») chez deux coins n'en fait qu'un.
  const reunis = new Map<string, { c: Coin; f: Fil }[]>();
  const siens: Fil[] = [];
  for (const c of coins) {
    const vus = new Map<string, number>();
    for (const f of c.s.son.fils) {
      if (f === null) continue;
      const cible = cibleMelee(c, chaine, f.cible);
      if (cible === null) continue;
      if (macroDuFil(f) > 0) {
        if (c === proche) siens.push({ ...f, cible });
        continue;
      }
      if (c !== proche && connu(lireCible(cible).id) === undefined) continue;
      const nom = `${f.source} ${cible} ${lire(f.reglages, 'fil.via')}`;
      const k = vus.get(nom) ?? 0;
      vus.set(nom, k + 1);
      const cle = `${nom} ${k}`;
      reunis.set(cle, [...(reunis.get(cle) ?? []), { c, f: { ...f, cible } }]);
    }
  }
  const quantite = reglage('fil.quantite');
  const meles = [...reunis.values()].flatMap((l): Fil[] => {
    const lont = l.map(({ c }) => c);
    const modele = l.find(({ c }) => c === plusProche(lont))?.f;
    if (modele === undefined) return [];
    const cible = lireCible(modele.cible);
    const r = connu(cible.id);
    // Sa part, parmi les coins où ce qu'il vise existe : ce qui mène le troisième oscillateur du seul coin qui en a un
    // le mène partout autant ; ce qui mène la hauteur de tous n'y va que pour sa part.
    const existe = (c: Coin): boolean => {
      if (r === undefined || r.portee === 'tranche' || estDose(r.id)) return true;
      return r.portee === 'effet' ? c.cles.includes(chaine[cible.rang] ?? '') : compte(c, r);
    };
    const tout = coins.filter((c) => lont.includes(c) || existe(c)).reduce((n, c) => n + c.part, 0);
    const sien = (c: Coin): Reglages => l.find((y) => y.c === c)?.f.reglages ?? VIDE;
    const v = inconnus(modele.reglages);
    for (const x of REGLAGES) {
      if (x.module !== 'fil' || x.retire || x === quantite) continue;
      poser(v, x, choisir(x, lont, sien));
    }
    const q = peser(lont, (c) => valeurParmi(sien(c), quantite));
    const memes = lont.length === coins.length && q.every(([x]) => x === q[0]?.[0]);
    poser(v, quantite, memes ? (q[0]?.[0] ?? 0) : q.reduce((n, [x, p]) => n + x * p, 0) / tout);
    return [{ ...modele, reglages: v }];
  });
  const fils: (Fil | null)[] = [...meles, ...siens].slice(0, NOMBRES.fils);
  return [...fils, ...repeter(NOMBRES.fils - fils.length, null)];
}

/** Les macros du plus proche, à leur nom. Une macro qui porte le même nom chez d'autres coins se mêle à la leur. */
function macrosMelees(coins: readonly Coin[], proche: Coin): readonly Nomme[] {
  const r = reglage('macro.valeur');
  return proche.s.son.macros.map((m, i) => {
    const memes = coins.filter((c) => c.s.son.macros[i]?.nom === m.nom);
    const sienne = (c: Coin): Reglages => c.s.son.macros[i]?.reglages ?? VIDE;
    const v: Pose = { ...m.reglages };
    poser(v, r, choisir(r, memes, sienne));
    return { ...m, reglages: v };
  });
}

// ---- Un kit.

const COUCHES = /^fut_(corps|claque|bruit)$/;
/** Ce que la couleur d'un fût fait même au son de la DS rejoué tel quel : où il va. */
const PLACE = /^fut_couleur\.(pano|echo|reverbe)$/;
const REGLAGES_DU_FUT = REGLAGES.filter((r) => !r.retire && r.portee === 'fut' && r.module !== 'fut_jeu');

const futMele = (coins: readonly Coin[], rang: number): Reglages =>
  melerUnFut(coins.map((c) => ({ reglages: c.s.futs?.[rang] ?? VIDE, part: c.part })));

/** Un fût de plusieurs sons, chacun pour sa part : ceux des coins d'un croisement, ou les voisins de la carte
 * (futs/carte.ts). Ce qui ne se mêle pas vient de celui qui pèse le plus ; à égalité, du premier. */
export function melerUnFut(coins: readonly { readonly reglages: Reglages; readonly part: number }[]): Reglages {
  type Coin = (typeof coins)[number];
  const de = (c: Coin): Reglages => c.reglages;
  const proche = plusProche(coins);
  if (proche === undefined) return VIDE;
  const v = inconnus(de(proche));
  // Les couches d'un fût rejoué tel quel ne disent rien, ni sa couleur s'il ne la prend pas.
  const allume = (c: Coin, r: Reglage): boolean => {
    if (r.module === 'fut_couleur') return PLACE.test(r.id) || !telQuel(de(c)) || lire(de(c), 'fut.ds_couleur') !== 0;
    if (!COUCHES.test(r.module)) return true;
    const actif = connu(`${r.module}.actif`);
    return !telQuel(de(c)) && (actif === undefined || valeurParmi(de(c), actif) !== 0);
  };
  for (const r of REGLAGES_DU_FUT) {
    const parlent = coins.filter((c) => allume(c, r));
    if (r.court === 'niveau' && parlent.length > 0) {
      poser(v, r, melerEnPuissance(peser(coins, (c) => (allume(c, r) ? valeurParmi(de(c), r) : 0))));
    } else if (r.id === 'fut_couleur.volume' && parlent.length > 0) {
      poser(v, r, melerEnPuissance(peser(parlent, (c) => valeurParmi(de(c), r))));
    } else if (r.court === 'actif' && COUCHES.test(r.module)) {
      poser(v, r, parlent.length > 0 ? 1 : valeurParmi(de(proche), r));
    } else poser(v, r, parlent.length === 0 ? valeurParmi(de(proche), r) : choisir(r, parlent, de));
  }
  return v;
}

// ---- Le tout.

const prevues = new WeakMap<FichierSon, { readonly lufs: number | null }>();
/** Un coin ne change pas pendant qu'on tire le point : sa prévision se garde. */
function prevue(s: FichierSon): number | null {
  let p = prevues.get(s);
  if (p === undefined) prevues.set(s, (p = { lufs: intensitePrevue(s) }));
  return p.lufs;
}

/** Un croisement avant qu'on le mette à son niveau ; dans un coin, le son du coin. Pour les essais ; ailleurs, « croiser ». */
export function croisementBrut(sons: Coins, x: number, y: number): FichierSon {
  if (sons.some((s) => (s.futs === null) !== (sons[0].futs === null))) {
    throw new ErreurOperation('a kit and an instrument can’t be crossed');
  }
  const parts = partsDuPoint(x, y);
  const ici = sons[coinProche(parts)] ?? sons[0];
  if (Math.max(...parts) === 1) return ici;
  const coins = sons
    .map((s, i): Coin => ({ s, part: parts[i] ?? 0, vivants: modulesVivants(s), cles: clesDesEffets(s.effets) }))
    .filter((c) => c.part > 0);
  const proche = plusProche(coins);
  if (proche === undefined) return ici;

  const chaine = chaineMelee(coins, proche);
  const effets = chaine.map((cle) => effetMele(coins, cle));
  const tranche: Pose = inconnus(proche.s.tranche);
  for (const id of ['tranche.envoi_echo', 'tranche.envoi_reverbe'] as const) {
    poser(
      tranche,
      reglage(id),
      choisir(reglage(id), coins, (c) => c.s.tranche),
    );
  }
  const son: Son = {
    ...proche.s.son,
    reglages: reglagesDuSon(coins, proche),
    fils: filsMeles(coins, proche, chaine),
    dessins: dessinsMeles(coins, proche),
    macros: macrosMelees(coins, proche),
  };
  return {
    ...proche.s,
    ds: '',
    pousseDe: '',
    son,
    futs: proche.s.futs?.map((_, rang) => futMele(coins, rang)) ?? null,
    effets: [...effets, ...repeter(NOMBRES.emplacements - effets.length, null)],
    tranche,
  };
}

/**
 * Le son qui est à ce point du carré : x de gauche à droite, y de haut en bas, de 0 à 1. Dans un coin, c'est le son de
 * ce coin lui-même. Ailleurs, il porte la fiche du plus proche, sans dire qu'il vient de la DS ni d'un autre son.
 *
 * Son niveau est mis entre ceux des coins ; il est prévu (varier.niveau.ts), pas mesuré, et pour un kit il ne l'est pas.
 * Une quinzaine de millisecondes, et autant par coin la première fois : garder les mêmes objets tant que les coins ne
 * changent pas. Quatre kits, ou quatre instruments : sinon une ErreurOperation.
 */
export function croiser(sons: Coins, x: number, y: number): FichierSon {
  const mele = croisementBrut(sons, x, y);
  if (sons.includes(mele)) return mele;
  const niveau = intensitePrevue(mele);
  if (niveau === null) return mele;
  const visee = partsDuPoint(x, y).reduce(
    (n, part, i) => n + (part > 0 ? part * (prevue(sons[i] ?? mele) ?? niveau) : 0),
    0,
  );
  return monterDe(mele, visee - niveau).son;
}
