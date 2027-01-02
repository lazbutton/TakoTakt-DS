// Vers la DS (S643) : l'import à l'envers. Ce qu'une DS sait jouer d'un morceau, qui y va, et ce qui se perd en route. Des
// fonctions pures ; le moteur écrit les fichiers (« atelier-moteur --vers-ds », moteur/src/outils/vers_ds.*), d'après la
// demande qu'on lui fait ici (contrats/VERS-DS.md).
//
// Une DS a cinq places, chacune avec sa façon de lire un pas : les accords, une basse, un arpège, une mélodie, et une
// batterie à trois fûts. Un seul bras par place, une seule de ses variations. Un bras imprimé, ou une boucle, y devient un son
// du Lab que rejoue la mélodie, ou la basse quand il suit les accords : elles seules jouent une note à la fois.
import { deNorme, FUTS, NOMBRES, reglage, reglageNomme, REGLAGES, versNorme, type IdReglage } from '../gen/registre';
import { joueDAbord } from './conditions';
import { estUneBoucle } from './boucle';
import { ecrireFichierSon, sonDeLaPiste } from './sons';
import { longueurDuFut } from './futs/longueur';
import { joueLEntree } from './entree';
import { etatDImpression, pluginsDuBras } from './imprimer';
import { joueUneMachine } from './machines';
import { aUnKit, lesPistes, nomDeLaPiste, reglageDeScene, sorteDe } from './pistes';
import {
  auMorceau,
  BATTERIE,
  ecrireCible,
  lireCible,
  PLUGIN,
  SORTES,
  valeurDe,
  valeurParmi,
  VIDE,
  type BoucleImprimee,
  type Json,
  type Pas,
  type Piste,
  type Projet,
  type Reglages,
  type Sorte,
} from './projet';
import { lesSections } from './sections';
import {
  accordsDeLaSuite,
  IMPULSIONS,
  impulsionsDUnPas,
  placeDeSuite,
  suiteDeLaScene,
  suitesEcrites,
  tempsDeLaSuite,
} from './suites';
import { PAS_PAR_VARIATION, pasEcrit, tourDe, variationJouee } from './variations';

/** Les places d'une DS, dans l'ordre : accords, basse, arpège, mélodie, batterie. */
export const PLACES_DS = NOMBRES.pistes_ds;
const [ACCORDS, BASSE, ARPEGE, MELODIE] = [0, 1, 2, 3];
const FUTS_DS = 3;
/** Ce qu'elle tient au plus : soixante-quatre pas par piste, huit scènes. */
const [PAS_DS, SCENES_DS] = [64, 8];
/** Ce que durent un pas de la DS et une noire, en impulsions. */
const [PAS, NOIRE] = [6, IMPULSIONS.noire];
/** Un pas de la DS dure seize pas au plus, et frappe trois fois au plus. */
const [DUREE_MAX, FRAPPES_MAX] = [16, 3];
/** L'octave 3 de la DS est celle de C3 = 60, le 0 de l'Atelier. */
const OCTAVE_DS = 3;
/** Les octets d'un nom de morceau, d'une scène. */
const [NOM_MAX, NOM_SCENE_MAX] = [23, 11];
const FORCE = 100;
/** L'égrenage d'un accord, en impulsions : trois au plus ; jusqu'à trois et demie, il s'y arrondit. */
const EGRENAGE_MAX = 3.5;
/** Les fûts d'un kit qui peuvent prendre chacune des trois places, du plus naturel au moins : kick, caisse, charley. */
const FUTS_POUR = [
  [0, 5],
  [1, 4, 6],
  [2, 3, 7],
] as const;

/** Un bras à sa place : lequel, sa variation (0 à 7), s'il y va imprimé, et les fûts d'un kit (0 à 7). */
export interface BrasVersDs {
  readonly tranche: number;
  readonly variation: number;
  readonly imprime: boolean;
  readonly futs?: readonly [number, number, number];
}
/** Qui va à chacune des cinq places ; null : personne. */
export type ChoixDs = readonly (BrasVersDs | null)[];

/** Ce que devient un bras. « tel_quel » : la DS a de quoi jouer son son. « proche » : le sien de plus près ; la réponse du
 * moteur dit de combien il s'en écarte. */
export type SortDsDUnBras =
  'tel_quel' | 'proche' | 'sans_plugin' | 'sans_effets' | 'sans_machine' | 'imprime' | 'laisse';
/** Ce qu'un bras perd en route :
 * plugin, effets : il joue sans ; reverbe : la DS n'en a pas ; largeur : la DS n'en a pas ;
 * variations : seule la sienne part ; futs : ceux d'après le troisième ; verrous : ceux de ses pas ; glisse : celle de ses pas ;
 * decalage : ses pas tombent sur la grille ; roulement : les coups répétés d'une note, ou le quatrième d'un fût ;
 * duree : une note tenue plus d'une mesure ; part : une note qui lâche avant la fin d'un pas de la DS ; division, longueur : ses pas ne tombent pas juste sur ceux de la DS ;
 * swing : le sien ; energie, relance : Energy et les fills ; octaves : la quatrième ; transposition : le reste d'une octave ;
 * egrenage : un accord égrené plus lentement que ne sait la DS ; superposes : deux tranches d'une boucle au même pas ;
 * coupe : ce qu'on a coupé, bouclé ou retourné d'un fichier (S712), que la DS joue entier ;
 * sons : ce que les scènes retiennent de lui (S730), la DS joue le sien partout ;
 * entree : la machine qu'il joue (piste.entree) est branchée ici : la DS n'aurait que ses notes, avec un son à elle ;
 * condition : un pas qui ne joue pas à chaque tour, la DS le joue à tous, ou jamais : comme au premier tour (S721) ;
 * machine : il joue un synthé extérieur ; la DS n'a que ses voix à lui. */
export const PERTES_D_UN_BRAS = [
  'plugin', 'effets', 'reverbe', 'largeur', 'variations', 'futs', 'verrous', 'glisse', 'decalage', 'roulement', 'duree',
  'division', 'longueur', 'swing', 'energie', 'relance', 'octaves', 'transposition', 'egrenage', 'superposes',
  'coupe', 'sons', 'condition', 'part', 'machine', 'entree',
] as const; // prettier-ignore
export type PerteDUnBras = (typeof PERTES_D_UN_BRAS)[number];
/** Ce que devient un bras du morceau. */
export interface LigneVersDs {
  readonly tranche: number;
  /** De 0 à 4 ; null : il reste là. */
  readonly place: number | null;
  readonly sort: SortDsDUnBras;
  readonly pertes: readonly PerteDUnBras[];
}
/** Ce que le morceau entier perd : un tempo entre deux nombres, ou celui d'une scène ; les scènes d'après la huitième ; les effets du général, ceux du retour Écho autres que lui (la
 * réverbe se dit bras par bras), un nom coupé ; un écho dont le côté droit a son temps à lui : la DS n'en a qu'un ; repart : une section recommence ses motifs,
 * et la DS les compte d'un trait. Les accords, eux, y vont tous (progressionsPourLaDs). */
export type PerteDuMorceau = 'tempo' | 'scenes' | 'repart' | 'general' | 'retours' | 'nom' | 'echo';

export interface VersDs {
  /** À donner au moteur. */
  readonly demande: string;
  /** La version des projets qu'une DS doit savoir lire pour l'ouvrir : 11 quand une scène a ses accords à elle, 10 sinon. */
  readonly version: number;
  /** Tous les bras du morceau, dans l'ordre de leurs places. */
  readonly bras: readonly LigneVersDs[];
  readonly morceau: readonly PerteDuMorceau[];
}

const vaut = (v: Reglages, id: IdReglage): number => valeurParmi(v, reglage(id));
const plusGrandDiviseur = (a: number, b: number): number => (b === 0 ? a : plusGrandDiviseur(b, a % b));
const plusPetitMultiple = (a: number, b: number): number => (a / plusGrandDiviseur(a, b)) * b;
const serrer = (v: number, bas: number, haut: number): number => Math.min(haut, Math.max(bas, v));

// --- Qui va où ------------------------------------------------------------------------------------

const scenesDe = (p: Projet): readonly number[] =>
  Array.from({ length: Math.min(valeurDe(p, auMorceau('morceau.nb_scenes')), SCENES_DS) }, (_, k) => k);
const jouentLa = (p: Projet, tranche: number): readonly number[] => {
  const joue = reglageDeScene(tranche);
  return scenesDe(p).filter((k) => joue === null || valeurDe(p, auMorceau(joue, k)) !== 0);
};
/** Les variations que jouent ses scènes, la plus jouée d'abord ; aucune ne le fait jouer : la sienne. */
function variationsJouees(p: Projet, tranche: number): readonly number[] {
  const l = jouentLa(p, tranche).map((k) => variationJouee(p, tranche, k));
  if (l.length === 0) return [variationJouee(p, tranche, null)];
  const fois = (v: number): number => l.filter((x) => x === v).length;
  return [...new Set(l)].sort((a, b) => fois(b) - fois(a) || l.indexOf(a) - l.indexOf(b));
}

const actif = (s: Pas, kit: boolean): boolean => vaut(s.reglages, kit ? 'frappe.actif' : 'pas.actif') !== 0;
/** Les frappes que lit un fût sur un tour, depuis cette variation. */
const lues = (rangee: readonly Pas[], variation: number, n: number, dans: number): readonly Pas[] =>
  Array.from({ length: n }, (_, i) => rangee[pasEcrit(variation, i, dans)]).filter((s) => s !== undefined);

/** Les trois fûts d'un kit qui y vont d'office : ceux de la DS s'il en vient ; sinon, à chaque place, le premier qui joue. */
export function futsDOffice(piste: Piste, variation: number): readonly [number, number, number] {
  if (Array.isArray(piste.ds.modele)) return [0, 1, 2];
  const joue = (f: number): boolean =>
    lues(piste.futs[f]?.frappes ?? [], variation, longueurDuFut(piste, f), tourDe(piste, f)).some((s) =>
      actif(s, true),
    );
  const [k, c, h] = FUTS_POUR.map((l) => l.find(joue) ?? l[0]);
  return [k ?? 0, c ?? 1, h ?? 2];
}

/** La boucle imprimée d'une variation, si la DS peut la tenir : quatre mesures au plus, sur ses pas. */
function boucleDe(piste: Piste, variation: number): BoucleImprimee | null {
  const b = piste.imprime?.boucles.find((x) => x.variation === variation);
  return b === undefined || b.impulsions % PAS !== 0 || b.impulsions > PAS * PAS_DS ? null : b;
}
/** Les progressions d'accords d'une DS (sa version 11) : huit, A à H. */
const PROGRESSIONS_DS = 8;
export interface ProgressionsDs {
  /** La suite qui va à chacune ; null : elle n'est pas écrite. A l'est toujours. */
  readonly suites: readonly (number | null)[];
  /** Celle que joue chaque scène, de 0 (A) à 7 (H). */
  readonly scenes: readonly number[];
}
/**
 * Où va chaque suite. La DS compte sa progression A depuis le début du morceau, et les autres depuis leur scène : comme
 * l'Atelier, sauf quand les sections repartent (morceau.repart), où A aussi commence avec chacune. Elle prend alors une autre
 * lettre ; seule, et si son tour tombe juste au début de chaque section, elle reste en A : on entend la même chose, et une DS
 * d'avant, qui n'a que celle-là, lit encore le morceau.
 *
 * Une suite garde sa lettre quand la DS l'a : un morceau repris d'elle y retourne tel quel. Huit suites à part, et c'est une de
 * trop pour sept lettres : celle de la première scène va en A, puisqu'elle commence avec le morceau.
 */
export function progressionsPourLaDs(p: Projet): ProgressionsDs {
  const jouee = scenesDe(p).map((k) => suiteDeLaScene(p, k));
  const jouees = [...new Set(jouee)];
  const tour = tempsDeLaSuite(p, 0);
  const sections = lesSections(p).slice(0, SCENES_DS);
  const depuisLeDebut =
    valeurDe(p, auMorceau('morceau.repart')) === 0 ||
    (jouees.length === 1 && sections.every(({ debut }) => (debut * IMPULSIONS.mesure) % (tour * NOIRE) === 0));
  const enA = jouees.includes(0) && depuisLeDebut ? 0 : jouees.length === SCENES_DS ? (jouees[0] ?? 0) : null;
  const suites: (number | null)[] = Array.from({ length: PROGRESSIONS_DS }, (_, g) => (g === 0 ? (enA ?? 0) : null));
  const apart = jouees.filter((s) => s !== enA);
  const aSaLettre = (s: number): boolean => s > 0 && s < PROGRESSIONS_DS;
  for (const s of apart) if (aSaLettre(s)) suites[s] = s;
  const ecrites = suitesEcrites(p);
  for (const s of apart.filter((x) => !aSaLettre(x))) {
    const libres = suites.flatMap((x, g) => (x === null ? [g] : []));
    suites[libres.find((g) => !ecrites.includes(g)) ?? enDur(libres[0])] = s;
  }
  // Une suite que personne ne joue n'y va que si le morceau demande déjà une DS d'aujourd'hui.
  const version = p.origine?.autres?.version;
  if (apart.length > 0 || (typeof version === 'number' && version >= SANS_PROGRESSIONS + 1))
    for (const s of ecrites) if (aSaLettre(s) && !jouees.includes(s)) suites[s] ??= s;
  return { suites, scenes: jouee.map((s) => (s === enA ? 0 : suites.indexOf(s, 1))) };
}
/** La dernière version des projets de la DS qui n'avait qu'une progression : un morceau qui n'en a pas d'autre s'y écrit encore. */
const SANS_PROGRESSIONS = 10;
const enDur = (x: number | undefined): number => {
  if (x === undefined) throw new Error('no letter left');
  return x;
};

/** Une section reprend-elle un motif de son premier pas, là où la DS, qui les compte d'un trait depuis le début du morceau, le
 * continuerait ? « envoyes » : les bras qui y vont ; ce que fait un autre n'y manque à personne. */
function reprendUnMotif(p: Projet, envoyes: ReadonlySet<number>): boolean {
  const sections = lesSections(p);
  const reprend = ({ tranche, piste }: { tranche: number; piste: Piste }, k: number): boolean => {
    const { motifs } = placeDeSuite(p, k, sections[k]?.debut ?? 0);
    const variation = variationJouee(p, tranche, k);
    const rangees = aUnKit(p, tranche)
      ? piste.futs.flatMap((x, f) => (vaut(x.reglages, 'fut_jeu.muet') !== 0 ? [] : [[x.frappes, longueurDuFut(piste, f), tourDe(piste, f), true] as const])) // prettier-ignore
      : [[piste.pas, vaut(piste.motif, 'motif.longueur'), tourDe(piste), false] as const];
    return rangees.some(
      ([pas, n, dans, kit]) =>
        motifs % (n * impulsionsDUnPas(piste)) !== 0 && lues(pas, variation, n, dans).some((x) => actif(x, kit)),
    );
  };
  return lesPistes(p).some((x) => envoyes.has(x.tranche) && jouentLa(p, x.tranche).some((k) => reprend(x, k)));
}
/** Ce que dure la progression A, en impulsions, si ce bras ne joue qu'avec elle ; null : une scène où il joue en a une autre, qui
 * commence où qu'on la lance. */
function tourDesAccords(p: Projet, tranche: number): number | null {
  const { suites, scenes } = progressionsPourLaDs(p);
  return jouentLa(p, tranche).every((k) => scenes[k] === 0) ? NOIRE * tempsDeLaSuite(p, suites[0] ?? 0) : null;
}

/** Les places où ce bras peut aller ; aucune : il reste là. */
export function placesPour(
  p: Projet,
  tranche: number,
  { variation, imprime }: Omit<BrasVersDs, 'tranche'>,
): readonly number[] {
  const [piste, sorte] = [p.pistes[tranche], sorteDe(p, tranche)];
  if (piste === undefined || sorte === null) return [];
  if (estUneBoucle(p, tranche)) return [MELODIE];
  if (!imprime) return [SORTES.indexOf(sorte)];
  const b = boucleDe(piste, variation);
  // Une basse dit ses notes par degrés : il faut que l'accord soit le même à chaque tour.
  if (b === null) return [];
  const tour = tourDesAccords(p, tranche);
  return tour !== null && b.impulsions % tour === 0 ? [MELODIE, BASSE] : [MELODIE];
}

/** Ce bras joue-t-il quelque chose, dans cette variation ? */
const joueLa = (piste: Piste, kit: boolean, variation: number): boolean =>
  (kit ? piste.futs.map((f) => f.frappes) : [piste.pas]).some((l, f) =>
    lues(
      l,
      variation,
      kit ? longueurDuFut(piste, f) : vaut(piste.motif, 'motif.longueur'),
      tourDe(piste, kit ? f : undefined),
    ).some((s) => actif(s, kit)),
  );
/** Ce qu'on propose : chacun à la place de sa sorte, le premier qui joue d'abord ; un bras qui a un plugin y va imprimé s'il
 * l'est, là où un bras imprimé peut jouer, et si ses notes sont encore celles-là. Un bras branché à l'entrée reste là : on
 * peut l'y envoyer, il y jouera ses notes avec le son qu'il a dessous. */
export function choixDOffice(p: Projet): ChoixDs {
  const places: (BrasVersDs | null)[] = Array.from({ length: PLACES_DS }, () => null);
  const pistes = lesPistes(p)
    .filter(({ tranche }) => !joueLEntree(p, tranche))
    .map(({ tranche, piste }) => {
      const variations = variationsJouees(p, tranche);
      const imprime = !aUnKit(p, tranche) && pluginsDuBras(piste).length > 0 && etatDImpression(p, tranche)?.autresNotes === false && variations.some((v) => boucleDe(piste, v) !== null); // prettier-ignore
      const variation = (imprime ? variations.find((v) => boucleDe(piste, v) !== null) : variations[0]) ?? 0;
      const bras: BrasVersDs = {
        tranche,
        variation,
        imprime,
        ...(aUnKit(p, tranche) && !estUneBoucle(p, tranche) ? { futs: futsDOffice(piste, variation) } : {}),
      };
      return { bras, piste, sienne: SORTES.indexOf(sorteDe(p, tranche) ?? 'melodie') };
    });
  const asseoir = (bras: BrasVersDs, voulue: number | null): boolean => {
    const la = placesPour(p, bras.tranche, bras).filter((x) => places[x] === null);
    const place = voulue === null ? la[0] : la.find((x) => x === voulue);
    if (place === undefined) return false;
    places[place] = bras;
    return true;
  };
  const debout = (l: typeof pistes): typeof pistes => l.filter(({ bras }) => !places.some((x) => x?.tranche === bras.tranche)); // prettier-ignore
  const muets = pistes.filter((x) => !joueLa(x.piste, aUnKit(p, x.bras.tranche), x.bras.variation));
  const ordre = [...pistes.filter((x) => !muets.includes(x)), ...muets];
  for (const x of ordre) asseoir(x.bras, x.sienne);
  for (const x of debout(ordre)) asseoir(x.bras, null);
  // Celui qui n'a pas trouvé où jouer son impression garde sa place, avec les voix de la DS.
  for (const x of debout(ordre)) if (x.bras.imprime) asseoir({ ...x.bras, imprime: false }, null);
  return places;
}

// --- Les pas --------------------------------------------------------------------------------------

type Pertes = Set<PerteDUnBras>;

/** Une rangée de pas sur la grille de la DS, « tour » pas : chacun à sa place, d'après ce que dure un pas d'ici. */
function rangeeDs(
  pas: readonly Pas[],
  { variation, longueur, facteur, tour, dans }: { variation: number; longueur: number; facteur: number; tour: number; dans: number }, // prettier-ignore
  kit: boolean,
  un: (s: Pas) => { readonly [c: string]: Json },
  pertes: Pertes,
): Json[] {
  const r: (Json | undefined)[] = Array.from({ length: tour }, () => undefined);
  const total = Math.ceil(tour / facteur - 1e-9);
  for (let k = 0; k < total; k++) {
    const s = pas[pasEcrit(variation, k % longueur, dans)];
    const ou = Math.floor(k * facteur + 1e-9);
    if (s === undefined || ou >= tour) continue;
    if (!actif(s, kit)) {
      r[ou] ??= un(s);
      continue;
    }
    if (Math.abs(k * facteur - ou) > 1e-6) pertes.add('division');
    const deja = r[ou];
    if (typeof deja === 'object' && deja !== null && 'on' in deja && deja.on === 1) pertes.add('division');
    else r[ou] = un(s);
    if (vaut(s.reglages, kit ? 'frappe.decalage' : 'pas.decalage') !== 0) pertes.add('decalage');
    if (Object.keys(s.verrous).length > 0) pertes.add('verrous');
  }
  return r.map((x) => x ?? { on: 0 });
}
const facteurDe = (piste: Piste): number => impulsionsDUnPas(piste) / PAS;

function motifDs(
  p: Projet,
  piste: Piste,
  sorte: Sorte,
  variation: number,
  pertes: Pertes,
): { readonly [c: string]: Json } {
  const m = (id: IdReglage): number => vaut(piste.motif, id);
  const [facteur, longueur] = [facteurDe(piste), m('motif.longueur')];
  const juste = longueur * facteur;
  const tour = serrer(Math.round(juste), 1, PAS_DS);
  if (Math.abs(juste - tour) > 1e-6) pertes.add('longueur');
  if (m('motif.humain') !== 0) pertes.add('decalage');
  if (m('motif.swing') !== 50) pertes.add('swing');
  if (m('motif.octaves') > 3 && sorte === 'arpege') pertes.add('octaves');
  // Une mélodie se transpose note à note ; les autres, par octaves.
  const transposition = m('motif.transposition');
  const melodie = sorte === 'melodie';
  const octave = m('motif.octave') + (melodie ? 0 : Math.trunc(transposition / 12));
  if ((!melodie && transposition % 12 !== 0) || Math.abs(octave) > 3) pertes.add('transposition');
  const egrenage = m('motif.egrenage');
  // Trois impulsions au plus entre deux notes d'un accord.
  const impulsion = 60_000 / (valeurDe(p, auMorceau('morceau.tempo')) * NOIRE);
  if (sorte === 'accords' && egrenage > EGRENAGE_MAX * impulsion) pertes.add('egrenage');
  const pas = rangeeDs(
    piste.pas,
    { variation, longueur, facteur, tour, dans: tourDe(piste) },
    false,
    (s) => {
      const x = (id: IdReglage): number => vaut(s.reglages, id);
      // Elle tient une part de son dernier pas ; la DS, des pas entiers.
      const part = x('pas.part') / 100;
      const tenue = (x('pas.duree') - 1 + part) * facteur;
      const duree = Math.max(1, Math.round(tenue));
      if (x('pas.actif') !== 0) {
        if (duree > DUREE_MAX) pertes.add('duree');
        if (part < 1 && Math.abs(tenue - duree) > 1e-6) pertes.add('part');
        if (x('pas.roulement') > 1) pertes.add('roulement');
        if (x('pas.glisse') !== 0) pertes.add('glisse');
        if (x('pas.condition') !== 0) pertes.add('condition');
      }
      return {
        on: joueDAbord(x('pas.condition')) ? x('pas.actif') : 0,
        vel: x('pas.velocite'),
        duree: Math.min(DUREE_MAX, duree),
        prob: Math.round(x('pas.chance')),
        ...(melodie ? { val: serrer(x('pas.note') + transposition, 0, 127) } : {}),
        ...(sorte === 'basse' ? { val: x('pas.degre') } : {}),
      };
    },
    pertes,
  );
  return {
    longueur: tour,
    octave: serrer(octave, -3, 3),
    pas,
    ...(sorte === 'arpege' ? { sens: serrer(m('motif.sens'), 0, 3), octaves: Math.min(3, m('motif.octaves')) } : {}),
    ...(sorte === 'accords' ? { egrenage } : {}),
  };
}

// --- Les bras -------------------------------------------------------------------------------------

const estObjet = (v: Json | undefined): v is Reglages => typeof v === 'object' && v !== null && !Array.isArray(v);
const texteDe = (v: Json | undefined): string => (typeof v === 'string' ? v : '');
/** La piste vient-elle de la DS, là où elle est ? Sa tranche y est alors sa place. */
/** La DS n'a pas le phrygien dominant : elle reçoit le mineur harmonique d'une quarte plus haut. Ce sont les mêmes notes,
 * et ce qui est écrit ne bouge pas. */
const [MINEUR_HARMONIQUE, PHRYGIEN_DOMINANT, QUARTE] = [6, 7, 5];
const tonaliteDs = (tonique: number, mode: number): { readonly tonique: number; readonly mode: number } =>
  mode === PHRYGIEN_DOMINANT ? { tonique: (tonique + QUARTE) % 12, mode: MINEUR_HARMONIQUE } : { tonique, mode };

const deLaDs = (p: Projet, tranche: number): boolean =>
  p.origine !== null && tranche < BATTERIE && Array.isArray(p.pistes[tranche]?.ds.patch);
/** Le nom d'un son du Lab que ce morceau nommait et que l'import n'a pas trouvé : la carte de la DS l'a peut-être. */
const manquait = (p: Projet, nom: string): Reglages => (nom === '' || p.origine?.sons?.[nom] !== undefined ? VIDE : { nomme: nom }); // prettier-ignore

/** Ce qu'un nom de fichier tient sur la DS, en octets (FICHIER_MAX, source/coeur/projet.h, moins son zéro). */
const NOM_DE_FICHIER_MAX = 31;
/**
 * Sous quel nom part le son du Lab de chaque piste. Deux sons peuvent porter le même : l'un vient du morceau de la DS, l'autre de
 * la sonothèque, où chacun a le nom qu'il avait dans le sien. Le premier le garde, un autre en prend un que le morceau ne donne pas,
 * pas même à un son qu'on n'a pas. Une carte ne distingue pas Aurora d'aurora.
 */
function nomsDesSamples(p: Projet): ReadonlyMap<number, string> {
  const pris = new Map<string, string | null>();
  for (const [nom, octets] of Object.entries(p.origine?.sons ?? {})) pris.set(nom.toLowerCase(), octets);
  for (const { piste } of lesPistes(p)) {
    const { sample, samples } = piste.ds;
    for (const v of [sample, ...(Array.isArray(samples) ? (samples as readonly Json[]) : [])]) {
      const nom = texteDe(v).toLowerCase();
      if (nom !== '' && !pris.has(nom)) pris.set(nom, null);
    }
  }
  const noms = new Map<number, string>();
  for (const { tranche, piste } of lesPistes(p)) {
    const s = piste.son.sample;
    if (s === undefined) continue;
    let nom = s.nom;
    for (let k = 2; pris.has(nom.toLowerCase()) && pris.get(nom.toLowerCase()) !== s.octets; k++) {
      let base = s.nom;
      while (new TextEncoder().encode(`${base}_${k}`).length > NOM_DE_FICHIER_MAX) base = base.slice(0, -1);
      nom = `${base}_${k}`;
    }
    pris.set(nom.toLowerCase(), s.octets);
    noms.set(tranche, nom);
  }
  return noms;
}

/** Ce que les molettes ajoutent à ce réglage, en part de sa course ; null : autre chose qu'elles le mène. La loi d'un fil est
 * celle du moteur (voix/modulation/fil.h, doser). */
function parLesMolettes(piste: Piste, cible: string): number | null {
  let somme = 0;
  for (const f of piste.son.fils) {
    if (f?.cible !== cible) continue;
    const macro = /^macro(\d)$/.exec(f.source);
    if (macro === null) return null;
    const x = (id: IdReglage): number => vaut(f.reglages, id);
    const v = vaut(piste.son.macros[Number(macro[1]) - 1]?.reglages ?? VIDE, 'macro.valeur') / 100;
    const s = x('fil.sens') === 1 ? 2 * v - 1 : v;
    const courbe = x('fil.courbe');
    const c = courbe === 1 ? s ** 3 : courbe === 2 ? Math.sign(s) * (1 - (1 - Math.abs(s)) ** 3) : s;
    somme += (x('fil.quantite') / 100) * (c + x('fil.decalage') / 100);
  }
  return somme;
}
/** Un effet qui ne fait rien : éteint, ou à 0 de mélange et rien qui l'en sorte. Les huit molettes en posent d'office, qui
 * attendent qu'on les tourne. */
function dort(piste: Piste, rang: number): boolean {
  const e = piste.effets[rang];
  if (e === null || e === undefined || vaut(e.reglages, 'emplacement.actif') === 0) return true;
  const melange = reglageNomme(`${e.sorte}.melange`);
  if (melange === undefined || valeurParmi(e.reglages, melange) !== 0) return false;
  const pousse = parLesMolettes(piste, ecrireCible(melange.id, rang));
  return pousse !== null && pousse < 1e-6;
}
const effetsDe = (piste: Piste): readonly string[] =>
  piste.effets.flatMap((e, rang) => (e === null || dort(piste, rang) ? [] : [e.sorte]));

/** Le nom d'un son du Lab : celui du morceau, coupé, et ce qu'il y est. */
function nomDuSon(p: Projet, quoi: string): string {
  const court = [...quoi].slice(0, 12).join('');
  return `${[...p.nom].slice(0, 22 - [...court].length).join('')} ${court}`.trim();
}

function pertesDuMixage(piste: Piste, pertes: Pertes): void {
  if (vaut(piste.tranche, 'tranche.envoi_reverbe') > 0) pertes.add('reverbe');
  if (vaut(piste.tranche, 'tranche.largeur') !== 100) pertes.add('largeur');
}

/** Ce que dit une piste d'instrument : ses pas, et son son tel que l'Atelier le joue. */
function brasDs(p: Projet, b: BrasVersDs, place: number, noms: ReadonlyMap<number, string>, pertes: Pertes): Json {
  const piste = p.pistes[b.tranche];
  const sorte = sorteDe(p, b.tranche);
  if (piste === undefined || sorte === null) return null;
  const { tranche } = piste;
  const commun = {
    ...(deLaDs(p, b.tranche) ? { de: b.tranche } : {}),
    ...Object.fromEntries(['canal', 'sortie'].flatMap((c) => (typeof piste.ds[c] === 'number' ? [[c, piste.ds[c]]] : []))), // prettier-ignore
    muet: vaut(tranche, 'tranche.muet'),
    volume: vaut(tranche, 'tranche.volume'),
    pano: vaut(tranche, 'tranche.pano'),
  };
  const enSon = { nom: nomDuSon(p, nomDeLaPiste(p, b.tranche)), envoi_echo: vaut(tranche, 'tranche.envoi_echo') };
  pertesDuMixage(piste, pertes);
  if (b.imprime) {
    const x = boucleDe(piste, b.variation);
    if (x === null) return null;
    const { impulsions, trames, tete, gain, octets } = x;
    return { ...commun, ...enSon, boucle: { impulsions, trames, tete, gain, octets } };
  }
  if (estUneBoucle(p, b.tranche)) return { ...commun, ...enSon, ...tranchesDs(piste, b.variation, pertes) };

  if (joueLEntree(p, b.tranche)) pertes.add('entree');
  if (pluginsDuBras(piste).length > 0) pertes.add('plugin');
  if (effetsDe(piste).some((s) => s !== PLUGIN)) pertes.add('effets');
  const motif = motifDs(p, piste, sorte, b.variation, pertes);
  // La console le joue : elle a son son.
  if (deLaDs(p, b.tranche) && vaut(piste.reglages, 'piste.cote') === 0) return { ...commun, ...motif, console: 1 };
  // Son son sans ce que le moteur ne saurait pas lire seul, ses plugins et son sample, ni les effets qui dorment.
  const { sample, ...son } = piste.son;
  // Un nuage de la DS a sa fenêtre et son sens : START, END et WAY n'y perdent rien.
  const nuage = vaut(son.reglages, 'nuage.lecture') === 1;
  const garde = (id: string): boolean => nuage && ['sample.debut', 'sample.fin', 'sample.sens'].includes(id);
  if (sample !== undefined && SAMPLE_COUPE.some((r) => !garde(r.id) && valeurParmi(son.reglages, r) !== r.defaut))
    pertes.add('coupe');
  const nu: Piste = {
    ...piste,
    son,
    effets: piste.effets.map((e, rang) => (e?.sorte === PLUGIN || dort(piste, rang) ? null : e)),
  };
  const pistes = [...p.pistes];
  pistes[b.tranche] = nu;
  const fichier = JSON.parse(
    ecrireFichierSon(
      sonDeLaPiste({ ...p, pistes }, b.tranche, { ...FICHE, note: NOTES_DE_MESURE[place] ?? FICHE.note }),
    ),
  ) as Json;
  return {
    ...commun,
    ...motif,
    son: fichier,
    ...(sample === undefined ? manquait(p, texteDe(piste.ds.sample)) : { sample: { nom: noms.get(b.tranche) ?? sample.nom, boucle: sample.boucle, envers: sample.envers } }), // prettier-ignore
  };
}
/** Ce qu'on fait d'un fichier qui joue à la place du premier oscillateur : la DS n'en sait rien. */
const SAMPLE_COUPE = REGLAGES.filter((r) => r.module === 'sample' && r.retire !== true);
/** La fiche d'un son qu'on ne garde pas ; « note » : là où son niveau se mesure, d'après ce que joue sa place. */
const FICHE = { nom: 'DS', famille: 'nappes', caracteres: [], description: '', auteur: '', note: 60, ds: '', pousseDe: '' } as const; // prettier-ignore
const NOTES_DE_MESURE = [60, 36, 60, 72];

/** Un fût, tel que le moteur le frappe : ses réglages, les huit molettes du kit à ce qu'elles valent, et son sample s'il le joue. */
function futAuMoteur(piste: Piste, f: number, sansSample = false): { readonly [c: string]: Json } {
  const fut = piste.futs[f];
  if (fut === undefined) return {};
  const reglages: Record<string, Json> = Object.fromEntries(
    Object.entries(fut.reglages).filter(([, x]) => typeof x === 'number'),
  );
  for (const cible of new Set(piste.son.fils.map((x) => x?.cible ?? ''))) {
    const { id, rang } = cible === '' ? { id: '', rang: 0 } : lireCible(cible);
    const r = rang === f ? reglageNomme(id) : undefined;
    const pousse = r?.portee === 'fut' ? parLesMolettes(piste, cible) : null;
    if (r === undefined || pousse === null || Math.abs(pousse) < 1e-6) continue;
    const base = valeurParmi(fut.reglages, r);
    reglages[r.id] = r.etendueMod === null ? deNorme(r, serrer(versNorme(r, base) + pousse, 0, 1)) : base + pousse * r.etendueMod; // prettier-ignore
  }
  const e = fut.echantillon;
  return {
    reglages,
    ...(!sansSample && e !== undefined && vaut(fut.reglages, 'fut_echantillon.actif') !== 0
      ? {
          echantillon: {
            frequence: e.frequence,
            canaux: e.canaux,
            octets: e.octets,
            ...(e.serre && { serre: { ...e.serre } }),
          },
        }
      : {}),
  };
}

/** Une boucle attrapée : ses tranches, et laquelle part à chaque pas. */
function tranchesDs(piste: Piste, variation: number, pertes: Pertes): { readonly [c: string]: Json } {
  const [facteur, longueur] = [facteurDe(piste), vaut(piste.motif, 'motif.longueur')];
  const tour = serrer(Math.round(longueur * facteur), 1, PAS_DS);
  const rangees = piste.futs.map(
    (f) =>
    rangeeDs(f.frappes, { variation, longueur, facteur, tour, dans: tourDe(piste) }, true, (s) => ({ on: vaut(s.reglages, 'frappe.actif'), vel: vaut(s.reglages, 'frappe.velocite'), prob: Math.round(vaut(s.reglages, 'frappe.chance')) }), pertes), // prettier-ignore
  );
  const la = (i: number): readonly number[] =>
    rangees.flatMap((r, f) => (estObjet(r[i]) && r[i].on === 1 && vaut(piste.futs[f]?.reglages ?? VIDE, 'fut_jeu.muet') === 0 ? [f] : [])); // prettier-ignore
  const departs = Array.from({ length: tour }, (_, i) => la(i));
  if (departs.some((l) => l.length > 1)) pertes.add('superposes');
  const pas = departs.map((l, i): Json => {
    const f = l[0];
    if (f === undefined) return { on: 0 };
    let duree = 1;
    while (duree < DUREE_MAX && i + duree < tour && departs[i + duree]?.length === 0) duree++;
    return { ...(rangees[f]?.[i] as Reglages), val: f, vel: 127, duree };
  });
  return {
    longueur: tour,
    pas,
    tranches: piste.futs.map((_, f) => futAuMoteur(piste, f)),
  };
}

/** Un fût joue-t-il encore, tel quel, le son du Lab que nommait son morceau de la DS ? */
function leSienDuLab(p: Projet, piste: Piste, f: number): string | null {
  const samples = piste.ds.samples;
  const nom = Array.isArray(samples) ? texteDe((samples as readonly Json[])[f]) : '';
  const fut = piste.futs[f];
  if (nom === '' || p.origine?.sons?.[nom] === undefined || fut?.echantillon === undefined) return null;
  // L'import n'allume que lui, d'un bout à l'autre, à son volume (importerProjet) : tout autre réglage de lui l'a changé.
  const vautIci = (id: IdReglage): number => vaut(fut.reglages, id);
  const seul = (['fut_claque.actif', 'fut_bruit.actif', 'fut_couleur.actif'] as const).every((id) => vautIci(id) === 0);
  const intact = Object.keys(fut.reglages).every((id) => {
    const r = /^fut_(echantillon|huit)\./.test(id) && id !== 'fut_echantillon.actif' ? reglageNomme(id) : undefined;
    return r === undefined || vautIci(r.id) === r.defaut;
  });
  return vautIci('fut_echantillon.actif') === 1 && seul && intact && fut.son === undefined ? nom : null;
}

function batterieDs(p: Projet, b: BrasVersDs, pertes: Pertes): Json {
  const piste = p.pistes[b.tranche];
  if (piste === undefined) return null;
  const futs = b.futs ?? futsDOffice(piste, b.variation);
  const venue = p.origine !== null && b.tranche === BATTERIE && Array.isArray(piste.ds.modele);
  const [facteur, m] = [facteurDe(piste), (id: IdReglage): number => vaut(piste.motif, id)];
  const longueurs = futs.map((f) => longueurDuFut(piste, f));
  const juste = longueurs.reduce(plusPetitMultiple, 1) * facteur;
  // Trois fûts de longueurs différentes ne se retrouvent qu'après leur plus petit commun multiple.
  const tour = serrer(Math.round(juste), 1, PAS_DS);
  if (Math.abs(juste - tour) > 1e-6) pertes.add('longueur');
  if (m('motif.humain') !== 0) pertes.add('decalage');
  if (m('motif.swing') !== 50) pertes.add('swing');
  if (m('motif.energie') !== 0 || jouentLa(p, b.tranche).some((k) => valeurDe(p, auMorceau('scene.energie', k)) !== 0)) pertes.add('energie'); // prettier-ignore
  if (m('motif.relance') !== 0) pertes.add('relance');
  if (effetsDe(piste).some((s) => s !== PLUGIN)) pertes.add('effets');
  if (pluginsDuBras(piste).length > 0) pertes.add('plugin');
  pertesDuMixage(piste, pertes);
  const joue = (f: number): boolean =>
    vaut(piste.futs[f]?.reglages ?? VIDE, 'fut_jeu.muet') === 0 && lues(piste.futs[f]?.frappes ?? [], b.variation, longueurDuFut(piste, f), tourDe(piste, f)).some((s) => actif(s, true)); // prettier-ignore
  if (piste.futs.some((_, f) => !futs.includes(f) && joue(f))) pertes.add('futs');
  if (futs.some((f) => joue(f) && vaut(piste.futs[f]?.reglages ?? VIDE, 'fut_jeu.decalage') !== 0))
    pertes.add('decalage');
  const samples = Array.isArray(piste.ds.samples) ? (piste.ds.samples as readonly Json[]) : [];
  return {
    ...(venue ? { de: 1 } : {}),
    ...Object.fromEntries(['canal', 'sortie'].flatMap((c) => (typeof piste.ds[c] === 'number' ? [[c, piste.ds[c]]] : []))), // prettier-ignore
    muet: vaut(piste.tranche, 'tranche.muet'),
    volume: vaut(piste.tranche, 'tranche.volume'),
    longueur: tour,
    futs: futs.map((f, place): Json => {
      const fut = piste.futs[f];
      if (fut === undefined) return null;
      const longueur = longueurs[place] ?? PAS_PAR_VARIATION;
      const lab = venue && f === place ? leSienDuLab(p, piste, f) : null;
      const forces = lues(fut.frappes, b.variation, longueur, tourDe(piste, f)).filter((s) => actif(s, true)).map((s) => vaut(s.reglages, 'frappe.velocite')); // prettier-ignore
      return {
        fut: f,
        nom: nomDuSon(p, FUTS[f]?.[0] ?? 'Drum'),
        muet: vaut(fut.reglages, 'fut_jeu.muet'),
        force: laPlusFrequente(forces) ?? FORCE,
        ...futAuMoteur(piste, f, lab !== null),
        ...(lab !== null ? { lab: { nom: lab } } : venue && f === place ? manquait(p, texteDe(samples[f])) : {}),
        pas: rangeeDs(
          fut.frappes,
          { variation: b.variation, longueur, facteur, tour, dans: tourDe(piste, f) },
          true,
          (s) => {
            const x = (id: IdReglage): number => vaut(s.reglages, id);
            if (x('frappe.actif') !== 0 && x('frappe.roulement') > FRAPPES_MAX) pertes.add('roulement');
            if (x('frappe.actif') !== 0 && x('frappe.condition') !== 0) pertes.add('condition');
            return {
              on: joueDAbord(x('frappe.condition')) ? x('frappe.actif') : 0,
              vel: x('frappe.velocite'),
              duree: Math.min(FRAPPES_MAX, x('frappe.roulement')),
              prob: Math.round(x('frappe.chance')),
            };
          },
          pertes,
        ),
      };
    }),
  };
}
const laPlusFrequente = (l: readonly number[]): number | undefined => {
  const fois = (v: number): number => l.filter((x) => x === v).length;
  return [...new Set(l)].sort((a, b) => fois(b) - fois(a) || b - a)[0];
};

// --- Le morceau -----------------------------------------------------------------------------------

function sortDe(p: Projet, b: BrasVersDs, pertes: ReadonlySet<PerteDUnBras>): SortDsDUnBras {
  const piste = p.pistes[b.tranche];
  if (pertes.has('machine')) return 'sans_machine';
  if (b.imprime || estUneBoucle(p, b.tranche)) return 'imprime';
  if (pertes.has('plugin')) return 'sans_plugin';
  if (pertes.has('effets')) return 'sans_effets';
  // Un kit part tel quel : la DS joue ses modèles, et ce qu'elle n'a pas y va en sample.
  return aUnKit(p, b.tranche) || (Array.isArray(piste?.ds.patch) && piste.son.origine === '') ? 'tel_quel' : 'proche';
}

/** Y a-t-il, sur un retour ou au général, un effet allumé, hors de celui-là ? */
const allumes = (b: Projet['general'] | undefined, sauf = ''): boolean =>
  (b?.effets ?? []).some((e) => e !== null && e.sorte !== sauf && vaut(e.reglages, 'emplacement.actif') !== 0);

/** Le premier écho du retour Écho, qui est celui de la DS ; null : il n'y en a pas, ou il se tait. */
const lEcho = ({ retours: [bus] }: Projet): NonNullable<Piste['effets'][number]> | null =>
  bus === undefined || vaut(bus.tranche, 'tranche.muet') !== 0
    ? null
    : (bus.effets.find((x) => x?.sorte === 'echo' && valeurParmi(x.reglages, reglage('emplacement.actif')) !== 0) ??
      null);

/** Son côté droit a son temps à lui ? */
const aDeuxTemps = (p: Projet): boolean => {
  const e = lEcho(p);
  return e !== null && (['echo.droite', 'echo.ecart'] as const).some((id) => vaut(e.reglages, id) !== 0);
};
/** L'écho de la DS, d'après lui. */
function echoDs(p: Projet): Json {
  const [bus, e] = [p.retours[0], lEcho(p)];
  if (bus === undefined || e === null) return null;
  const x = (id: IdReglage): number => vaut(e.reglages, id);
  const pas = 60_000 / valeurDe(p, auMorceau('morceau.tempo')) / 4;
  return {
    temps: x('echo.synchro') !== 0 ? x('echo.temps_pas') : serrer(x('echo.temps') / pas, 1, 16),
    retour: x('echo.retour'),
    volume: vaut(bus.tranche, 'tranche.volume'),
  };
}

const accordsDs = (p: Projet, suite: number): Json[] =>
  accordsDeLaSuite(p, suite).map((a) => ({
    fond: vaut(a, 'accord.fondamentale'),
    qualite: vaut(a, 'accord.qualite'),
    renv: vaut(a, 'accord.renversement'),
    voicing: vaut(a, 'accord.voicing'),
    octave: vaut(a, 'accord.octave') + OCTAVE_DS,
    duree: vaut(a, 'accord.duree'),
  }));

/** Le morceau pour une DS, chaque bras à la place qu'on lui a choisie, et ce qui se perd. */
export function versDs(p: Projet, choix: ChoixDs = choixDOffice(p)): VersDs {
  const vu = (id: IdReglage, rang = 0): number => valeurDe(p, auMorceau(id, rang));
  const perdus = new Map<number, Pertes>();
  const a = (place: number): BrasVersDs | null => {
    const b = choix[place] ?? null;
    return b !== null && placesPour(p, b.tranche, b).includes(place) ? b : null;
  };
  const de = (b: BrasVersDs): Pertes => {
    const s: Pertes = new Set();
    perdus.set(b.tranche, s);
    if (variationsJouees(p, b.tranche).some((v) => v !== b.variation)) s.add('variations');
    if (scenesDe(p).some((k) => p.morceau.scenes[k]?.sons?.[b.tranche] !== undefined)) s.add('sons');
    if (joueUneMachine(p, b.tranche)) s.add('machine');
    return s;
  };
  const noms = nomsDesSamples(p);
  const pistes = [ACCORDS, BASSE, ARPEGE, MELODIE].map((place): Json => {
    const b = a(place);
    return b === null ? null : brasDs(p, b, place, noms, de(b));
  });
  const kit = a(BATTERIE);
  const batterie = kit === null ? null : batterieDs(p, kit, de(kit));

  const progressions = progressionsPourLaDs(p);
  // Les scènes : ce qui y joue, bit par bit (les quatre pistes, la batterie, ses trois fûts). Une place vide n'y dit rien.
  const scenes = scenesDe(p).map((k): Json => {
    const joue = (id: IdReglage | null): number => (id === null ? 1 : vu(id, k));
    const cibles = [
      ...Array.from({ length: PLACES_DS }, (_, place) => {
        const b = a(place);
        return b === null ? 1 : joue(reglageDeScene(b.tranche));
      }),
      ...Array.from({ length: FUTS_DS }, (_, f) => {
        const fut =
          kit === null ? undefined : (kit.futs ?? futsDOffice(p.pistes[kit.tranche] as Piste, kit.variation))[f];
        return kit?.tranche === BATTERIE && fut !== undefined ? joue(`scene.fut${fut + 1}` as IdReglage) : 1;
      }),
    ];
    return {
      nom: p.morceau.scenes[k]?.nom ?? '',
      cycle: vu('scene.cycle', k),
      jouent: cibles.reduce((n, x, i) => n | ((x !== 0 ? 1 : 0) << i), 0),
      progression: progressions.scenes[k] ?? 0,
    };
  });
  const samples = [...noms].map(([tranche, nom]) => [nom, p.pistes[tranche]?.son.sample?.octets]);
  const reprend = reprendUnMotif(p, new Set(Array.from({ length: PLACES_DS }, (_, k) => a(k)?.tranche ?? -1)));
  const [premiere, ...autres] = progressions.suites.map((s) => (s === null ? [] : accordsDs(p, s)));
  const avec = autres.some((l) => l.length > 0);
  const tempo = vu('morceau.tempo');
  const echo = echoDs(p);
  const demande: Json = {
    format: 'takotakt-vers-ds',
    version: 1,
    ...(p.origine === null ? {} : { base: p.origine.sds }),
    nom: p.nom,
    tempo: Math.round(tempo),
    swing: Math.round(vu('morceau.swing')),
    ...tonaliteDs(vu('morceau.tonique'), vu('morceau.mode')),
    septiemes: vu('morceau.septiemes'),
    horloge: vu('morceau.horloge'),
    envoi_horloge: vu('morceau.envoi_horloge'),
    // Elle ne sait pas attendre 8 mesures : aux 4, elle part au plus près.
    depart: vu('morceau.depart') === 3 ? 1 : vu('morceau.depart'),
    general: vaut(p.general.tranche, 'tranche.volume'),
    accords: premiere ?? [],
    ...(avec ? { progressions: autres } : {}),
    scenes,
    echo: echo ?? { temps: 3, retour: 0, volume: -90 },
    pistes,
    batterie,
    sons: { ...(p.origine?.sons ?? {}), ...Object.fromEntries(samples) },
  };
  const octets = (s: string): number => new TextEncoder().encode(s).length;
  return {
    demande: JSON.stringify(demande),
    version: avec ? SANS_PROGRESSIONS + 1 : SANS_PROGRESSIONS,
    bras: lesPistes(p).map(({ tranche }) => {
      const place = Array.from({ length: PLACES_DS }, (_, k) => k).find((k) => a(k)?.tranche === tranche);
      const b = place === undefined ? null : a(place);
      const s = perdus.get(tranche) ?? new Set<PerteDUnBras>();
      if (place === undefined || b === null)
        return { tranche, place: null, sort: 'laisse', pertes: joueLEntree(p, tranche) ? ['entree'] : [] };
      return { tranche, place, sort: sortDe(p, b, s), pertes: PERTES_D_UN_BRAS.filter((x) => s.has(x)) };
    }),
    morceau: [
      ...(tempo === Math.round(tempo) && scenesDe(p).every((k) => vu('scene.tempo', k) === 0)
        ? []
        : (['tempo'] as const)),
      ...(vu('morceau.nb_scenes') > SCENES_DS ? (['scenes'] as const) : []),
      ...(reprend ? (['repart'] as const) : []),
      ...(allumes(p.general) ? (['general'] as const) : []),
      ...(allumes(p.retours[0], 'echo') ? (['retours'] as const) : []),
      ...(aDeuxTemps(p) ? (['echo'] as const) : []),
      ...(octets(p.nom) > NOM_MAX || p.morceau.scenes.some((x) => octets(x.nom) > NOM_SCENE_MAX) ? (['nom'] as const) : []), // prettier-ignore
    ],
  };
}

/** Un son qui part en sample : le nom qu'il porte sur la carte, et de combien il a fallu l'alléger. */
interface SampleEcrit {
  readonly sample?: string;
  /** 0 : entier ; 1 : en mono ; 2 : à 16 kHz. Absent : un son du Lab qui part tel quel, ou pas de sample. */
  readonly cran?: number;
}
/** Ce que le moteur a fait d'un bras. */
export interface BrasEcrit extends SampleEcrit {
  /** Ce qui sépare ses réglages de ceux d'ici, en %. */
  readonly ecart: number;
  /** Ce qui sépare encore les deux sons, en dB ; 0 : la DS joue le même. */
  readonly timbre?: number;
  /** Ce que la DS n'a pas pu accorder ; absent : tout. */
  readonly demi_tons?: number;
}
/** Et d'un fût ; vide : un son de la DS, tel quel. */
export type FutEcrit = SampleEcrit;
/** Ce que le moteur a fait (contrats/VERS-DS.md, « La réponse »). */
export interface ReponseVersDs {
  /** Rien n'est écrit : « lourd », les samples ne tiennent pas dans une DS ; le reste dit une demande qui se tient mal. */
  readonly refus?: string;
  readonly fichier?: string;
  /** Tel que la DS le montrera. */
  readonly nom?: string;
  /** Par place, l'accompagnement et la mélodie ; null : elle est vide. */
  readonly pistes?: readonly (BrasEcrit | null)[];
  /** Les trois fûts, quand il y a un kit : le kick, la caisse, le charley. */
  readonly futs?: readonly FutEcrit[];
  readonly sons?: readonly string[];
  /** De chaque son, ce que la DS en joue (fson_empreinte), en hexadécimal : elle reconnaît ceux que sa carte a déjà. */
  readonly empreintes?: readonly string[];
  readonly poids?: number;
  /** De combien tout a baissé, en dB, pour que le plus fort tienne. */
  readonly baisse?: number;
  /** 1 : ce sont les octets du morceau d'où il vient, rien n'en a bougé. */
  readonly pareil?: number;
  /** 1 : le jeu a dû corriger ce qu'on lui a écrit. Jamais, sauf un défaut du moteur. */
  readonly corrige?: number;
}
