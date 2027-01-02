// Les lois de la règle d'accords et de la ligne HARMONY, sans écran : où tombe chaque accord d'une section, ce que fait chaque
// geste, et comment une section a ses accords à elle.
//
//   regle(p, section, phrase)             les accords de la section, chacun où il tombe sur la grille
//   degres(p, section)                    les mêmes depuis le début de la section, pour la ligne HARMONY
//   ecrireDans(p, section, avec, k, quoi) ce que fait ce geste : la section mise à part d'abord, si d'autres jouent les mêmes
//   donnerLesAccords(p, de, vers)         une section joue ce qu'on entend dans une autre
//   ecrireLaSuite(p, suite, k, quoi)      le même, dans une suite nommée : elle change partout où elle se joue
//
// UN GESTE NE SAIT QU'UNE SUITE. « quoi » reçoit le morceau où celle qu'il change est à la place de la suite A (enA), et y compte
// ses accords de 0 : tout ce qui se fait d'une suite d'accords (bras/chords/) se fait alors de n'importe laquelle. Ce qu'il rend
// est ramené à la vraie (versLaSuite). Rien ne s'écrit jamais de la vue elle-même.
//
// Un accord a une place dans sa suite, comptée de 0. Quand la section se détache, sa copie commence là où elle commence : la
// place change, et un accord qu'elle coupait en fait deux (accordsEntendus, modele/suites.ts).
import { NOMBRES, reglage, type IdReglage } from '../../../../gen/registre';
import {
  accordsDeLaSuite,
  accordsEntendus,
  appliquer,
  auMorceau,
  detacher,
  faireRepartir,
  IMPULSIONS,
  lesSections,
  nombreDeLaSuite,
  placeDeSuite,
  prendreLaSuite,
  rangDAccord,
  scenesDeLaSuite,
  suiteDeLaScene,
  suiteLibre,
  valeurParmi,
  VIDE,
  vueDUnTrait,
  type AccordSitue,
  type Operation,
  type PlaceDeSuite,
  type Projet,
  type Reglages,
} from '../../../../modele';
import { apres, lAccord, nombreDAccords, tempsDe } from '../../../bras/chords/loi';

const DUREE = reglage('accord.duree');
/** Le plus long des accords, en temps ; et combien une suite en a au plus. */
export const LONG = DUREE.max;
export const ACCORDS_MAX = NOMBRES.accords;
const TEMPS_PAR_MESURE = IMPULSIONS.mesure / IMPULSIONS.noire;

const ensemble = (operations: readonly Operation[]): Operation | null =>
  operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom: 'accord', operations };
export const regler = (id: IdReglage, k: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, k),
  valeur,
});
const duree = (a: Reglages): number => valeurParmi(a, DUREE);
const tourner = (x: number, n: number): number => (n <= 0 ? 0 : ((x % n) + n) % n);

// --- Une suite, à la place d'A ------------------------------------------------------------------------------------------

/** Ce morceau, où la suite A est celle-là. À lire, jamais à écrire. */
export const enA = (p: Projet, suite: number): Projet => vueDUnTrait(p, { suite, depuis: 0, motifs: 0 });

/** Ce qu'on a fait à la suite A de la vue, fait à celle-là. */
export function versLaSuite(o: Operation, suite: number): Operation {
  if (suite === 0) return o;
  const de = rangDAccord(suite, 0);
  switch (o.op) {
    case 'ensemble':
      return { ...o, operations: o.operations.map((x) => versLaSuite(x, suite)) };
    case 'inserer_accord':
    case 'retirer_accord':
      return { ...o, rang: de + o.rang };
    case 'deplacer_accord':
      return { ...o, de: de + o.de, vers: de + o.vers };
    case 'regler': {
      const { id, rang, tranche } = o.adresse;
      if (id.startsWith('accord.')) return { ...o, adresse: { tranche, id, rang: de + rang } };
      return id === nombreDeLaSuite(0) ? { ...o, adresse: auMorceau(nombreDeLaSuite(suite)) } : o;
    }
    default:
      return o;
  }
}

// --- Écrire --------------------------------------------------------------------------------------------------------------

/** Ce que fait un geste dans la vue, et la place de l'accord qu'on tient ensuite ; null : rien à faire. */
export type Geste = readonly [operation: Operation, place: number] | null;
/** « q » : la vue ; « ks » : où y est l'accord visé, une fois, ou deux quand la section le coupe. */
export type Quoi = (q: Projet, ks: readonly number[]) => Geste;
export interface Ecrit {
  readonly operation: Operation;
  readonly place: number;
  /** La section vient d'être mise à part. */
  readonly detache: boolean;
}

export function ecrireLaSuite(p: Projet, suite: number, k: number, quoi: Quoi): Ecrit | null {
  const g = quoi(enA(p, suite), [k]);
  return g === null ? null : { operation: versLaSuite(g[0], suite), place: g[1], detache: false };
}
/** « avec » : les sections qui jouent les mêmes accords changent aussi. Sinon, elle se détache du même geste. */
export function ecrireDans(p: Projet, section: number, avec: boolean, k: number, quoi: Quoi): Ecrit | null {
  const suite = suiteDeLaScene(p, section);
  const aPart = avec ? null : detacher(p, section);
  if (aPart === null) return ecrireLaSuite(p, suite, k, quoi);
  const ks = accordsEntendus(p, section).flatMap((x, i) => (x.rang === rangDAccord(suite, k) ? [i] : []));
  const q = appliquer(p, aPart).projet;
  const sienne = suiteDeLaScene(q, section);
  const g = quoi(enA(q, sienne), ks);
  if (g === null) return null;
  const operations = [aPart, versLaSuite(g[0], sienne)];
  return { operation: { op: 'ensemble', nom: 'accord', operations }, place: g[1], detache: true };
}
/** Où sera l'accord « k » de la section quand elle se détachera ; elle est déjà seule : où il est. */
export function placeApres(p: Projet, section: number, k: number): number {
  if (quiJouentLesMemes(p, section).length === 0) return k;
  const rang = rangDAccord(suiteDeLaScene(p, section), k);
  return Math.max(accordsEntendus(p, section).findIndex((x) => x.rang === rang), 0); // prettier-ignore
}
/** Les autres sections qui jouent les mêmes accords. */
export const quiJouentLesMemes = (p: Projet, section: number): readonly number[] =>
  scenesDeLaSuite(p, suiteDeLaScene(p, section)).filter((s) => s !== section);

// --- Donner ses accords à une autre section ------------------------------------------------------------------------------

/** Deux sections entendent-elles la même suite, depuis leur premier temps ? Un accord coupé en deux s'entend comme entier. */
function pareilles(a: readonly AccordSitue[], b: readonly AccordSitue[]): boolean {
  const parTemps = (l: readonly AccordSitue[]): string =>
    JSON.stringify(
      l.flatMap(({ accord }) => {
        const dit = Object.entries({ ...accord, [DUREE.id]: 0 }).sort(([x], [y]) => (x < y ? -1 : 1));
        return Array.from({ length: duree(accord) }, () => dit);
      }),
    );
  return parTemps(a) === parTemps(b);
}
/** La section « vers » joue ce qu'on entend dans « de ». Elles partagent alors leur suite, sauf si « vers » la prendrait ailleurs : dans un
 * morceau d'avant, la suite A se compte du début du morceau, et chacune y est où elle en est. « vers » en reçoit alors une copie,
 * comptée de son début. null : elle joue déjà cela. */
export function donnerLesAccords(p: Projet, de: number, vers: number): Operation | null {
  const siens = accordsEntendus(p, de);
  const entend = (q: Projet): boolean => pareilles(accordsEntendus(q, vers), siens);
  const partage = prendreLaSuite(p, de, vers);
  const q = partage === null ? p : appliquer(p, partage).projet;
  if (entend(q)) return partage;
  // Que chacune reparte de son premier pas y suffit parfois, si rien d'autre n'en change.
  const departs = faireRepartir(q, vers);
  if (departs !== null && entend(appliquer(q, departs).projet))
    return { op: 'ensemble', nom: 'suite', operations: [...(partage === null ? [] : [partage]), departs] };
  const libre = entend(p) ? null : suiteLibre(q);
  if (libre === null) return null;
  const noeuds = Array.from({ length: ACCORDS_MAX }, (_, k) => ({
    chemin: ['morceau', 'accords', rangDAccord(libre, k)],
    valeur: siens[k]?.accord ?? VIDE,
  }));
  const operations: readonly Operation[] = [
    { op: 'remettre', noeuds },
    { op: 'regler', adresse: auMorceau(nombreDeLaSuite(libre)), valeur: siens.length },
    { op: 'regler', adresse: auMorceau('scene.suite', vers), valeur: libre },
  ];
  return { op: 'ensemble', nom: 'suite', operations };
}

// --- Les gestes, dans la vue -----------------------------------------------------------------------------------------------

const durees = (q: Projet): readonly number[] =>
  Array.from({ length: nombreDAccords(q) }, (_, k) => tempsDe(lAccord(q, k)));

/** Ce réglage à cette valeur, pour l'accord visé. */
export const reglerLAccord =
  (valeurs: Readonly<Partial<Record<IdReglage, number>>>): Quoi =>
  (q, ks) => {
    const o = ensemble(
      ks.flatMap((k) =>
        Object.entries(valeurs).flatMap(([id, v]) =>
          v === valeurParmi(lAccord(q, k), reglage(id as IdReglage)) ? [] : [regler(id as IdReglage, k, v)],
        ),
      ),
    );
    return o === null ? null : [o, ks[0] ?? 0];
  };

/** SPLIT : en deux, au temps le plus proche du milieu ; le second est celui qui vient bien après. */
export const couper: Quoi = (q, ks) => {
  const l = durees(q);
  const k = ks.find((i) => (l[i] ?? 0) >= 2);
  const d = l[k ?? -1] ?? 0;
  if (k === undefined || l.length >= ACCORDS_MAX) return null;
  const garde = Math.round(d / 2);
  const accord = { ...apres(q, k), [DUREE.id]: d - garde };
  const o = ensemble([regler(DUREE.id, k, garde), { op: 'inserer_accord', rang: k + 1, accord }]);
  return o === null ? null : [o, k + 1];
};
/** Un accord de plus : le dernier se coupe en deux ; trop court, le plus long. */
export const ajouter: Quoi = (q) => {
  const l = durees(q);
  const dernier = l.length - 1;
  return couper(q, [(l[dernier] ?? 0) >= 2 ? dernier : l.indexOf(Math.max(...l))]);
};
/** REMOVE : celui d'avant dure jusqu'au suivant ; le premier laisse sa place au deuxième. Il en reste toujours un. */
export const oter: Quoi = (q, ks) => {
  const l = durees(q);
  const restent = l.flatMap((_, k) => (ks.includes(k) ? [] : [k]));
  if (restent.length === 0 || ks.length === 0) return null;
  const neuves = restent.map((k) => l[k] ?? 1);
  for (const k of ks) {
    // À celui d'avant, ce qui dépasse à celui d'après : un accord dure seize temps au plus.
    const avant = restent.findLastIndex((i) => i < k);
    let reste = l[k] ?? 0;
    for (const i of avant < 0 ? [0] : [avant, avant + 1]) {
      const pris = Math.min(reste, LONG - (neuves[i] ?? LONG));
      if (neuves[i] === undefined || pris <= 0) continue;
      neuves[i] += pris;
      reste -= pris;
    }
  }
  const o = ensemble([
    ...ks.toSorted((a, b) => b - a).map((rang): Operation => ({ op: 'retirer_accord', rang })),
    ...neuves.flatMap((d, i) => (d === l[restent[i] ?? 0] ? [] : [regler(DUREE.id, i, d)])),
  ]);
  return o === null ? null : [o, Math.max((ks[0] ?? 0) - 1, 0)];
};
/** Cet accord commence à ce temps de la suite, sans passer ses voisins ; celui d'avant le rejoint. */
export const commencer =
  (k: number, temps: number): Quoi =>
  (q) => {
    const l = durees(q);
    const [avant, lui] = [l[k - 1], l[k]];
    if (avant === undefined || lui === undefined) return null;
    const debut = l.slice(0, k - 1).reduce((n, d) => n + d, 0);
    const tout = avant + lui;
    const d = Math.min(Math.max(Math.round(temps - debut), 1, tout - LONG), tout - 1, LONG);
    return d === avant ? null : [{ op: 'ensemble', nom: 'accord', operations: [regler(DUREE.id, k - 1, d), regler(DUREE.id, k, tout - d)] }, k]; // prettier-ignore
  };

// --- Où ils tombent --------------------------------------------------------------------------------------------------------

/** Un accord à sa place. « de », « a » : en temps, depuis le début de ce qu'on montre. */
export interface AccordVu {
  /** Sa place dans la suite. */
  readonly k: number;
  readonly de: number;
  readonly a: number;
  /** C'est bien là qu'il commence : ce qu'on montre ne l'a pas pris en son milieu. */
  readonly tete: boolean;
}
const total = (l: readonly Reglages[]): number => l.reduce((n, a) => n + duree(a), 0);
/** Les accords qu'on entend depuis ce temps de la suite, pendant tant de temps. */
function depuisLa(accords: readonly Reglages[], temps: number, dure: number): readonly AccordVu[] {
  const tour = total(accords);
  if (tour <= 0) return [];
  const vus: AccordVu[] = [];
  let t = -tourner(temps, tour);
  for (let k = 0; t < dure - 1e-9; k = (k + 1) % accords.length) {
    const fin = t + duree(accords[k] ?? {});
    if (fin > 1e-9) vus.push({ k, de: Math.max(t, 0), a: Math.min(fin, dure), tete: t > -1e-9 });
    t = fin;
  }
  return vus;
}

export interface Regle {
  readonly suite: number;
  readonly accords: readonly AccordVu[];
  /** Ce que montre la règle, en temps : la phrase du bras, ou toute la suite si elle est plus longue. */
  readonly temps: number;
  /** Un tour de la grille, en temps : égal à « temps », la grille et la règle sont en face. */
  readonly phrase: number;
  /** Ce que la section en laisse entendre : elle peut finir avant ses accords. */
  readonly fin: number;
  /** Le temps du morceau où elle commence. */
  readonly debut: number;
}
/** Là où en est la lecture, quand c'est cette section qu'on entend : d'où tout se compte, et le temps du morceau. */
export interface Lecture {
  readonly ou: PlaceDeSuite;
  readonly temps: number;
}
/** « phrase » : ce que dure un tour de la grille, en temps. Une suite qui ne tombe pas juste sur la phrase n'y est pas toujours au
 * même endroit : en lecture, la règle dit le tour qu'on entend. */
export function regle(p: Projet, section: number, phrase: number, la: Lecture | null = null): Regle {
  const s = lesSections(p)[section];
  const debut = (s?.debut ?? 0) * TEMPS_PAR_MESURE;
  const dure = (s?.mesures ?? 1) * TEMPS_PAR_MESURE;
  const { suite, depuis, motifs } = la?.ou ?? placeDeSuite(p, section, s?.debut ?? 0);
  const siens = accordsDeLaSuite(p, suite);
  const temps = Math.max(phrase, total(siens));
  const zero = motifs / IMPULSIONS.noire;
  // La section peut prendre un motif en son milieu : la règle part du premier pas qu'on y entend.
  const passe = tourner(debut - zero, phrase);
  const attend = passe < 1e-9 ? 0 : phrase - passe;
  const depart = attend < dure ? attend : -passe;
  const de = la === null ? debut + depart : zero + Math.floor((la.temps - zero) / temps) * temps;
  return {
    suite,
    accords: depuisLa(siens, de - depuis / IMPULSIONS.noire, temps),
    temps,
    phrase,
    fin: Math.min(temps, dure - depart),
    debut: de,
  };
}
/** Ce qu'on entend d'eux depuis le début de la section, un tour au plus ; « temps » : ce que dure ce tour entier. */
export function degres(p: Projet, section: number): Pick<Regle, 'suite' | 'accords' | 'temps'> {
  const s = lesSections(p)[section];
  if (s === undefined) return { suite: 0, accords: [], temps: 1 };
  const { suite, depuis } = placeDeSuite(p, section, s.debut);
  const siens = accordsDeLaSuite(p, suite);
  const temps = total(siens);
  const la = s.debut * TEMPS_PAR_MESURE - depuis / IMPULSIONS.noire;
  return { suite, accords: depuisLa(siens, la, Math.min(temps, s.mesures * TEMPS_PAR_MESURE)), temps };
}

// --- Tirer un bord -----------------------------------------------------------------------------------------------------------

/** Un accord dans la suite qu'on écrirait, et le temps de cette suite où il commence. */
export interface Bord {
  readonly k: number;
  readonly debut: number;
}
/** Le bord de cet accord ; null : il y serait le premier, et rien ne joue avant lui. */
export function bordDe(p: Projet, section: number, avec: boolean, k: number): Bord | null {
  const suite = suiteDeLaScene(p, section);
  const aPart = !avec && quiJouentLesMemes(p, section).length > 0;
  const siens = aPart
    ? accordsEntendus(p, section)
    : accordsDeLaSuite(p, suite).map((accord, i) => ({ rang: rangDAccord(suite, i), accord }));
  // Coupé par le début de la section, il finit en tête de sa copie et commence au bout.
  const i = siens.findLastIndex((x) => x.rang === rangDAccord(suite, k));
  return i <= 0 ? null : { k: i, debut: total(siens.slice(0, i).map((x) => x.accord)) };
}
/** Tire ce bord de « de » temps, compté d'où il était en le prenant ; null : il y est déjà. */
export const tirerLeBord = (p: Projet, section: number, avec: boolean, bord: Bord, de: number): Ecrit | null =>
  // Sa place est déjà celle de la suite qu'on écrit : on ne la cherche pas une seconde fois.
  ecrireDans(p, section, avec, 0, commencer(bord.k, bord.debut + de));
