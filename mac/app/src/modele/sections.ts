// Les sections d'un morceau (S801) : une section est une scène, par son rang. Ce qu'un bras y joue est un motif : une ou
// plusieurs lettres de suite (variations.ts), une phrase de deux mesures en occupe deux. Ici, les règles, sans écran.
//
// Deux sections qui jouent la même lettre partagent leur motif : dupliquer une section ne recopie rien. C'est en écrivant que
// son motif devient le sien (chezElle). Le partage se juge sur toutes les lettres que lit la boucle, fûts compris : deux
// phrases peuvent se chevaucher sans commencer au même endroit. Une section où le bras se tait compte comme les autres : son
// motif l'y attend, et faireJouer doit l'y retrouver. Quand la place manque, c'est lui qui cède, et cela se dit (ceQuiSEfface).
import { NOMBRES, reglage, type IdReglage } from '../gen/registre';
import { estUneBoucle } from './boucle';
import { longueurDuFut, longueurDuMotif } from './futs/longueur';
import { appliquer, differences, type Operation } from './operations';
import { aUnePiste, aUnKit, reglageDeScene } from './pistes';
import {
  auMorceau,
  BATTERIE,
  PAS_PAR_TOUR,
  PAS_VIDE,
  rangDeFrappe,
  valeurDe,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
} from './projet';
import {
  PAS_PAR_VARIATION,
  pasEcrit,
  tourDe,
  variationDeLaPiste,
  variationDeScene,
  variationJouee,
  VARIATIONS_PAR_PISTE,
} from './variations';

export interface Section {
  readonly rang: number;
  /** Celui qu'on lui a donné ; sans nom, « SECTION 3 ». */
  readonly nom: string;
  /** Où elle commence, en mesures depuis le début du morceau. */
  readonly debut: number;
  readonly mesures: number;
}

/** Ce que joue un bras dans une section : sa première lettre, de 0 à 15 ; joue : faux, il s'y tait. */
export interface CaseDuBras {
  readonly joue: boolean;
  readonly depart: number;
}

/** Où écrire. « copie » d'abord, puis « lettre », puis les notes : trois opérations d'un même geste, jamais un ensemble (le
 * moteur apprendrait la lettre avant ses pas). */
export interface ChezElle {
  /** La première lettre où écrire. */
  readonly depart: number;
  /** Son motif, recopié là où personne ne le joue ; null : rien à y recopier. */
  readonly copie: Operation | null;
  /** La section prend cette lettre ; null : plus de place, elle écrit dans celle qu'elle partage. */
  readonly lettre: Operation | null;
  /** Plus de place : ces sections, où on l'entend, changeront aussi. */
  readonly avec: readonly number[];
  /** Les sections où le bras se tait, et dont ce qu'on écrira là remplace le motif. */
  readonly attendaient: readonly number[];
  /** Les lettres déjà écrites que la copie recouvre : aucune section ne les faisait entendre. */
  readonly recouvre: readonly number[];
}

/** Sous ce tempo, une scène joue à ce tempo (TEMPO_MIN, moteur/src/sequence/morceau.h). */
const TEMPO_MIN = 40;
const TEMPS_PAR_MESURE = 4;
const LES_FUTS = Array.from({ length: NOMBRES.futs }, (_, f) => `scene.fut${f + 1}` as IdReglage);

const nombre = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));
const existe = (p: Projet, section: number): boolean =>
  Number.isInteger(section) && section >= 0 && section < nombre(p);
const rangs = (p: Projet): readonly number[] => Array.from({ length: nombre(p) }, (_, s) => s);
const mesuresDe = (p: Projet, section: number): number => valeurDe(p, auMorceau('scene.cycle', section));
const regler = (id: IdReglage, section: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, section),
  valeur,
});

// --- Lire ----------------------------------------------------------------------------------------------------------

/** Les sections, dans l'ordre où le morceau les joue. */
export function lesSections(p: Projet): readonly Section[] {
  let debut = 0;
  return rangs(p).map((rang) => {
    const mesures = mesuresDe(p, rang);
    const s = { rang, nom: p.morceau.scenes[rang]?.nom || `SECTION ${rang + 1}`, debut, mesures };
    debut += mesures;
    return s;
  });
}

/** La section qui joue à cette mesure du morceau (0 : la première), et la mesure où elle en est ; null : hors du morceau. */
export function sectionA(p: Projet, mesure: number): { readonly rang: number; readonly mesure: number } | null {
  const s = lesSections(p).find((x) => mesure >= x.debut && mesure < x.debut + x.mesures);
  return s === undefined ? null : { rang: s.rang, mesure: mesure - s.debut };
}

/** null : pas de piste là, ou pas de section. La batterie dont la section coupe les huit fûts s'y tait aussi. */
export function caseDuBras(p: Projet, section: number, tranche: number): CaseDuBras | null {
  const id = reglageDeScene(tranche);
  if (id === null || !aUnePiste(p, tranche) || !existe(p, section)) return null;
  const vaut = (x: IdReglage): boolean => valeurDe(p, auMorceau(x, section)) !== 0;
  return {
    joue: vaut(id) && (tranche !== BATTERIE || LES_FUTS.some(vaut)),
    depart: variationJouee(p, tranche, section),
  };
}

/** Une boucle du bras : ses pas écrits, combien elle en lit, et dans quel tour. Un kit en a une par fût. */
interface Rangee {
  readonly fut: number;
  readonly ecrits: readonly Pas[];
  readonly pas: number;
  readonly tour: number;
}
const lesRangees = (piste: Piste): readonly Rangee[] =>
  piste.futs.length === 0
    ? [{ fut: 0, ecrits: piste.pas, pas: longueurDuMotif(piste), tour: tourDe(piste) }]
    : piste.futs.map((f, fut) => ({
        fut,
        ecrits: f.frappes,
        pas: longueurDuFut(piste, fut),
        tour: tourDe(piste, fut),
      }));

/** La lettre où est ce pas écrit. */
const laLettre = (pas: number): number => Math.floor(pas / PAS_PAR_VARIATION);
/** Les lettres que lisent ces boucles depuis celle-ci : tous les fûts d'un kit ensemble. */
function lettresLues(rangees: readonly Rangee[], depart: number): ReadonlySet<number> {
  const l = new Set<number>();
  for (const { pas, tour } of rangees)
    for (let k = 0; k < pas; k += PAS_PAR_VARIATION) l.add(laLettre(pasEcrit(depart, k, tour)));
  return l;
}

/** Les autres sections où ce bras a le même motif, qu'il y joue ou s'y taise : au moins une des lettres qu'il lit ici. */
export function quiPartagent(p: Projet, section: number, tranche: number): readonly number[] {
  const [la, piste] = [caseDuBras(p, section, tranche), p.pistes[tranche]];
  return la === null || piste === undefined ? [] : quiLisent(p, section, tranche, lesRangees(piste), la.depart);
}
/** Les autres sections dont le motif lit une des lettres de celui-là. */
function quiLisent(
  p: Projet,
  section: number,
  tranche: number,
  rangees: readonly Rangee[],
  depart: number,
): readonly number[] {
  const siennes = lettresLues(rangees, depart);
  return rangs(p).filter((s) => {
    const c = s === section ? null : caseDuBras(p, s, tranche);
    return c !== null && [...lettresLues(rangees, c.depart)].some((l) => siennes.has(l));
  });
}

/** Ce que dure cette section, ou tout le morceau : chacune à son tempo. */
export const secondes = (p: Projet, section?: number): number =>
  (section === undefined ? rangs(p) : existe(p, section) ? [section] : []).reduce((n, s) => {
    const sien = valeurDe(p, auMorceau('scene.tempo', s));
    const tempo = sien === 0 ? valeurDe(p, auMorceau('morceau.tempo')) : Math.max(sien, TEMPO_MIN);
    return n + (mesuresDe(p, s) * TEMPS_PAR_MESURE * 60) / tempo;
  }, 0);

// --- Écrire --------------------------------------------------------------------------------------------------------

const ACTIFS = [reglage('pas.actif'), reglage('frappe.actif')] as const;
const estVide = (x: Pas | undefined): boolean =>
  x === undefined || (ACTIFS.every((r) => valeurParmi(x.reglages, r) === 0) && Object.keys(x.verrous).length === 0);
/** Y a-t-il quelque chose dans cette lettre : une note, ou un réglage qu'un pas tient ? La DS laisse des notes sous les pas
 * éteints : ce n'est pas écrit. */
const estEcrite = (rangees: readonly Rangee[], lettre: number): boolean =>
  rangees.some(({ ecrits }) => !laMesure(ecrits, lettre).every(estVide));
const laMesure = (ecrits: readonly Pas[], lettre: number): readonly Pas[] =>
  ecrits.slice(lettre * PAS_PAR_VARIATION, (lettre + 1) * PAS_PAR_VARIATION);

/** Ce que coûte une lettre qu'on prend : rien ; ce qu'on y avait écrit, que personne ne joue ; ce qui attend une section où
 * le bras se tait ; elle se joue ailleurs, on ne la prend pas. */
const [LIBRE, ECRITE, MUETTE, PRISE] = [0, 1, 2, 3] as const;
/** Celui de chaque lettre, pour cette section ; null : pour tout le bras. */
function lesCouts(p: Projet, tranche: number, rangees: readonly Rangee[], section: number | null): readonly number[] {
  const couts: number[] = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, l) =>
    estEcrite(rangees, l) ? ECRITE : LIBRE,
  );
  const lue = (depart: number, cout: number): void => {
    for (const l of lettresLues(rangees, depart)) couts[l] = Math.max(couts[l] ?? 0, cout);
  };
  for (const s of rangs(p)) {
    const c = s === section ? null : caseDuBras(p, s, tranche);
    if (c !== null) lue(c.depart, c.joue ? PRISE : MUETTE);
  }
  return couts;
}

/** Les places où tient une phrase, des moins chères aux plus chères. Les phrases de deux mesures vont de deux en deux, celles
 * de quatre de quatre en quatre : c'est ainsi qu'il en tient le plus. */
function lesPlaces(rangees: readonly Rangee[], couts: readonly number[]): readonly number[] {
  const ecart = ecartDesPlaces(rangees);
  return Array.from({ length: VARIATIONS_PAR_PISTE }, (_, depart) => {
    const siens = [...lettresLues(rangees, depart)].map((l) => couts[l] ?? PRISE);
    const pire = Math.max(...siens);
    return { depart, ordre: [pire, siens.filter((c) => c === pire).length, depart % ecart === 0 ? 0 : 1, depart] };
  })
    .filter(({ ordre }) => ordre[0] !== PRISE)
    .sort((a, b) => a.ordre.map((x, i) => x - (b.ordre[i] ?? 0)).find((d) => d !== 0) ?? 0)
    .map(({ depart }) => depart);
}
/** Une, deux, quatre ou huit lettres : la plus petite où tient la plus longue de ces boucles. */
const ecartDesPlaces = (rangees: readonly Rangee[]): number =>
  2 ** Math.ceil(Math.log2(Math.max(...rangees.map((r) => Math.ceil(r.pas / PAS_PAR_VARIATION)))));

/** Ce qui change dans les pas d'un bras, mesure par mesure : une opération par lettre de chaque rangée. */
class Mesures {
  private readonly operations: Operation[] = [];
  constructor(
    private readonly tranche: number,
    private readonly kit: boolean,
  ) {}
  /** Cette mesure, à cette lettre ; rien ne se dit si elle y est déjà. */
  poser(r: Rangee, lettre: number, pas: readonly Pas[]): void {
    if (differences(laMesure(r.ecrits, lettre), pas).length === 0) return;
    const de = lettre * PAS_PAR_VARIATION;
    const rang = this.kit ? rangDeFrappe(r.fut, de) : de;
    this.operations.push({ op: 'poser_pas', tranche: this.tranche, rang, pas });
  }
  get toutes(): readonly Operation[] {
    return this.operations;
  }
}

/** Une boucle attrapée de quatre ou huit mesures se lit toujours depuis A (bras/boucle/loi.ts) : elle ne se recopie pas. */
const seLitDepuisA = (p: Projet, tranche: number, piste: Piste): boolean =>
  longueurDuMotif(piste) > 2 * PAS_PAR_VARIATION && estUneBoucle(p, tranche);

/** Où écrire ce bras dans cette section, sans que les autres changent. null : rien à faire, son motif est déjà à elle (ou il
 * n'y a pas de piste là). Un bras qui se tait dans cette section s'y tait encore après : faireJouer le rallume. */
export function chezElle(p: Projet, section: number, tranche: number): ChezElle | null {
  const [la, piste] = [caseDuBras(p, section, tranche), p.pistes[tranche]];
  const [partagent, variation] = [quiPartagent(p, section, tranche), variationDeScene(tranche)];
  if (la === null || piste === undefined || variation === null || partagent.length === 0) return null;
  const seTaisent = (l: readonly number[]): readonly number[] =>
    l.filter((s) => caseDuBras(p, s, tranche)?.joue === false);
  const attendaient = seTaisent(partagent);
  const avec = partagent.filter((s) => !attendaient.includes(s));
  const rangees = lesRangees(piste);
  const couts = lesCouts(p, tranche, rangees, section);
  const depart = seLitDepuisA(p, tranche, piste) ? undefined : lesPlaces(rangees, couts)[0];
  // Prendre la lettre d'un muet pour en épargner un autre ne sauverait rien.
  const pourRien = (d: number): boolean =>
    avec.length === 0 && [...lettresLues(rangees, d)].some((l) => couts[l] === MUETTE);
  if (depart === undefined || pourRien(depart))
    return { depart: la.depart, copie: null, lettre: null, avec, attendaient, recouvre: [] };

  const [siennes, neuves] = [lettresLues(rangees, la.depart), lettresLues(rangees, depart)];
  const mesures = new Mesures(tranche, aUnKit(p, tranche));
  for (const r of rangees)
    for (let k = 0; k < r.tour; k += PAS_PAR_VARIATION) {
      const [de, vers] = [laLettre(pasEcrit(la.depart, k, r.tour)), laLettre(pasEcrit(depart, k, r.tour))];
      if (siennes.has(de) && neuves.has(vers)) mesures.poser(r, vers, laMesure(r.ecrits, de));
    }
  return {
    depart,
    copie: mesures.toutes.length === 0 ? null : { op: 'ensemble', nom: 'copie', operations: mesures.toutes },
    lettre: regler(variation, section, depart + 1),
    avec: [],
    attendaient: seTaisent(quiLisent(p, section, tranche, rangees, depart)),
    recouvre: [...neuves].filter((l) => !siennes.has(l) && estEcrite(rangees, l)).sort((a, b) => a - b),
  };
}

/** Le même pas, qu'une valeur d'office y soit écrite ou non : 100 dit deux fois. Un verrou, lui, tient même à cette valeur. */
export function memePas(a: Pas, b: Pas): boolean {
  if (a === b) return true;
  const ids = new Set([...Object.keys(a.reglages), ...Object.keys(b.reglages)]) as ReadonlySet<IdReglage>;
  for (const id of ids) if (valeurParmi(a.reglages, reglage(id)) !== valeurParmi(b.reglages, reglage(id))) return false;
  return differences({ ...a, reglages: {} }, { ...b, reglages: {} }).length === 0;
}
const pareils = (a: Pas = PAS_VIDE, b: Pas = PAS_VIDE): boolean => (estVide(a) && estVide(b)) || memePas(a, b);
/** Ce que lit chaque boucle depuis cette lettre, pas après pas. */
const lus = ({ ecrits, pas, tour }: Rangee, depart: number): readonly (Pas | undefined)[] =>
  Array.from({ length: pas }, (_, k) => ecrits[pasEcrit(depart, k, tour)]);

/** Ce qu'une écriture dans « section » a effacé de ce bras, d'un morceau à l'autre, et qu'on n'entendait pas. */
export interface Efface {
  /** Les lettres qui étaient écrites, et qui ne sont plus nulle part. */
  readonly recouvre: readonly number[];
  /** Les sections où le bras se tait, et qui n'ont plus le motif qu'elles gardaient. Une phrase plus courte, ou qui se redit,
   * est toujours la leur. */
  readonly attendaient: readonly number[];
}
export function ceQuiSEfface(p: Projet, q: Projet, tranche: number, section: number): Efface {
  const [piste, apres] = [p.pistes[tranche], q.pistes[tranche]];
  if (piste === undefined || apres === undefined || (piste === apres && p.morceau.scenes === q.morceau.scenes))
    return { recouvre: [], attendaient: [] };
  const [avant, neuves] = [lesRangees(piste), lesRangees(apres)];
  const cases = rangs(p).map((s) => ({ s, c: caseDuBras(p, s, tranche), d: caseDuBras(q, s, tranche) }));
  // Un motif vide n'attendait rien.
  const garde = (de: number, vers: number): boolean => {
    const siens = avant.map((r) => lus(r, de));
    if (siens.every((a) => a.every(estVide))) return true;
    return siens.every((a, i) => {
      const b = neuves[i] === undefined ? [] : lus(neuves[i], vers);
      return a.slice(0, b.length).every((x, k) => pareils(x, b[k]));
    });
  };
  const attendaient = cases.flatMap(({ s, c, d }) =>
    s === section || c === null || d === null || c.joue || d.joue || garde(c.depart, d.depart) ? [] : [s],
  );
  const entendues = new Set(
    cases.flatMap(({ s, c }) => (c !== null && (c.joue || s === section) ? [...lettresLues(avant, c.depart)] : [])),
  );
  const lettres = Array.from({ length: VARIATIONS_PAR_PISTE }, (_, l) => l);
  const perdue = (r: Rangee, i: number, lettre: number): boolean => {
    const a = laMesure(r.ecrits, lettre);
    const reste = (l: number): boolean => {
      const b = laMesure(neuves[i]?.ecrits ?? [], l);
      return a.every((x, k) => pareils(x, b[k]));
    };
    return !reste(lettre) && !a.every(estVide) && !lettres.some(reste);
  };
  return { recouvre: lettres.filter((l) => !entendues.has(l) && avant.some((r, i) => perdue(r, i, l))), attendaient };
}

/** Les motifs différents d'un bras, par leur première lettre : ceux qu'on entend, puis ceux qui attendent une section où il se
 * tait, puis le sien, qu'aucune section ne joue. */
function lesMotifs(p: Projet, tranche: number, piste: Piste): { joues: readonly number[]; muets: readonly number[] } {
  const cases = rangs(p).flatMap((s) => caseDuBras(p, s, tranche) ?? []);
  const joues = [...new Set(cases.filter((c) => c.joue).map((c) => c.depart))];
  const muets = new Set([...cases.map((c) => c.depart), variationDeLaPiste(piste)]);
  return { joues, muets: [...muets].filter((d) => !joues.includes(d)) };
}

/** Où va chaque motif du bras, une fois ses boucles à ces longueurs ; null : pas la place. Ceux qu'on n'entend pas vont où il
 * en reste, sinon ils restent où ils sont, et un autre peut les recouvrir (ceQuiSEfface le dit). */
function ranger(
  rangees: readonly Rangee[],
  couts: readonly number[],
  { joues, muets }: ReturnType<typeof lesMotifs>,
): ReadonlyMap<number, number> | null {
  const vers = new Map<number, number>();
  const prises = new Set<number>();
  const libre = (depart: number): boolean => [...lettresLues(rangees, depart)].every((l) => !prises.has(l));
  const poser = (motif: number, depart: number): void => {
    vers.set(motif, depart);
    for (const l of lettresLues(rangees, depart)) prises.add(l);
  };
  const surPlace = (l: readonly number[]): void => {
    for (const d of l) if (libre(d)) poser(d, d);
  };
  surPlace(joues);
  const ecart = ecartDesPlaces(rangees);
  if (vers.size < joues.length) {
    // Rangés, il en tient le plus : chacun à un multiple de sa longueur.
    vers.clear();
    prises.clear();
    surPlace(joues.filter((d) => d % ecart === 0));
  }
  // (Ce qu'on entend se range : les lettres de tous ces motifs sont à prendre.)
  const places = lesPlaces(
    rangees,
    couts.map((c) => (c === PRISE ? ECRITE : c)),
  );
  for (const d of joues) {
    if (vers.has(d)) continue;
    const la = places.find((x) => x % ecart === 0 && libre(x));
    if (la === undefined) return null;
    poser(d, la);
  }
  surPlace(muets);
  for (const d of muets) {
    const la = vers.has(d) ? undefined : places.find(libre);
    if (la !== undefined) poser(d, la);
  }
  return vers;
}

/**
 * La phrase de ce bras fait tant de pas, dans toutes ses sections, et chacune garde la sienne : ses motifs s'écartent pour
 * qu'aucun ne lise la lettre d'un autre. Une mesure gagnée redit la phrase ; déjà écrite, et à personne, elle se joue telle
 * quelle. Raccourcir n'efface rien.
 * null : pas la place, ou plus de huit mesures ; ou une boucle attrapée, dont la longueur est celle de ses tranches (refaireLesTranches).
 */
export const allongerLeBras = (p: Projet, tranche: number, pas: number): Operation | null =>
  Number.isInteger(pas) && pas >= 1 && pas <= PAS_PAR_TOUR ? allonger(p, tranche, 0, 'motif.longueur', pas) : null;
/** De même, le tour que fait ce fût à lui ; 0 : celui du motif. */
export const allongerLeFut = (p: Projet, tranche: number, fut: number, pas: number): Operation | null =>
  Number.isInteger(pas) && pas >= 0 && pas <= PAS_PAR_TOUR && p.pistes[tranche]?.futs[fut] !== undefined
    ? allonger(p, tranche, fut, 'fut_jeu.longueur', pas)
    : null;

function allonger(p: Projet, tranche: number, rang: number, id: IdReglage, pas: number): Operation | null {
  const [piste, variation] = [p.pistes[tranche], variationDeScene(tranche)];
  if (piste === undefined || variation === null || estUneBoucle(p, tranche)) return null;
  const mene: Operation = { op: 'regler', adresse: { tranche, rang, id }, valeur: pas };
  const apres = appliquer(p, mene).projet.pistes[tranche] ?? piste;
  const [avant, rangees] = [lesRangees(piste), lesRangees(apres)];
  const motifs = lesMotifs(p, tranche, piste);
  const vers = ranger(rangees, lesCouts(p, tranche, avant, null), motifs);
  if (vers === null) return null;

  const mesures = new Mesures(tranche, aUnKit(p, tranche));
  // Une mesure de plus est à lui si aucun motif ne la lisait : ce qu'on y a laissé en raccourcissant s'y retrouve. Chaque fût a
  // les siennes.
  const lues = avant.map((r) => new Set([...motifs.joues, ...motifs.muets].flatMap((d) => [...lettresLues([r], d)])));
  for (const [motif, depart] of vers) {
    for (const [i, r] of rangees.entries()) {
      const la = avant[i] ?? r;
      const aLui = (l: number): boolean => lues[i]?.has(l) === false && estEcrite([la], l);
      const dites = Math.ceil(la.pas / PAS_PAR_VARIATION);
      for (let m = 0; m * PAS_PAR_VARIATION < r.pas; m++) {
        const k = m * PAS_PAR_VARIATION;
        const gagnee = laLettre(pasEcrit(motif, k, r.tour));
        const de =
          m >= dites && aLui(gagnee) ? gagnee : laLettre(pasEcrit(motif, (m % dites) * PAS_PAR_VARIATION, la.tour));
        mesures.poser(la, laLettre(pasEcrit(depart, k, r.tour)), laMesure(la.ecrits, de));
      }
    }
  }
  const sien = variationDeLaPiste(piste);
  const neuf = vers.get(sien) ?? sien;
  const lettres = rangs(p).flatMap((s): Operation[] => {
    const dite = valeurDe(p, auMorceau(variation, s));
    const depart = vers.get(dite > 0 ? dite - 1 : sien);
    return depart === undefined || (dite > 0 ? dite - 1 : neuf) === depart ? [] : [regler(variation, s, depart + 1)];
  });
  return {
    op: 'ensemble',
    nom: 'longueur',
    operations: [
      ...mesures.toutes,
      ...(neuf === sien
        ? []
        : [{ op: 'regler', adresse: { tranche, rang: 0, id: 'motif.depart' }, valeur: neuf } as const]),
      ...lettres,
      mene,
    ],
  };
}

/** « VERSE », puis « VERSE 2 » ; un nom déjà pris passe au nombre d'après. */
function nomDApres(p: Projet, nom: string): string {
  if (nom === '') return '';
  const pris = new Set(rangs(p).map((s) => p.morceau.scenes[s]?.nom));
  const debut = nom.replace(/\s+\d+$/, '');
  let n = 2;
  while (pris.has(`${debut} ${n}`)) n++;
  return `${debut} ${n}`;
}

/** La même, juste après elle : elle joue les mêmes motifs, jusqu'à ce qu'on y touche. null : seize sections déjà. */
export function dupliquerLaSection(p: Projet, section: number): Operation | null {
  const scene = p.morceau.scenes[section];
  if (scene === undefined || !existe(p, section) || nombre(p) >= NOMBRES.scenes) return null;
  return { op: 'inserer_scene', rang: section + 1, scene: { ...scene, nom: nomDApres(p, scene.nom) } };
}

/** Ce bras se tait dans cette section ; son motif l'y attend. null : il s'y tait déjà. */
export function faireTaire(p: Projet, section: number, tranche: number): Operation | null {
  const id = reglageDeScene(tranche);
  return id === null || caseDuBras(p, section, tranche)?.joue !== true ? null : regler(id, section, 0);
}

/** Il y joue de nouveau ; la batterie, avec ses huit fûts si la section les coupait tous. null : il y joue déjà. */
export function faireJouer(p: Projet, section: number, tranche: number): Operation | null {
  const id = reglageDeScene(tranche);
  if (id === null || caseDuBras(p, section, tranche)?.joue !== false) return null;
  const futs = tranche === BATTERIE && LES_FUTS.every((f) => valeurDe(p, auMorceau(f, section)) === 0);
  const operations = [regler(id, section, 1), ...(futs ? LES_FUTS.map((f) => regler(f, section, 1)) : [])];
  return { op: 'ensemble', nom: 'case', operations };
}

/** Ce bras joue dans « vers » ce qu'il joue dans « de » : la même lettre, les mêmes fûts, ou le silence. Rien ne se recopie :
 * les deux partagent le motif jusqu'à ce qu'on y touche. null : c'est déjà ainsi. */
export function copierLaCase(p: Projet, tranche: number, de: number, vers: number): Operation | null {
  const [ici, la] = [caseDuBras(p, de, tranche), caseDuBras(p, vers, tranche)];
  const [joue, variation] = [reglageDeScene(tranche), variationDeScene(tranche)];
  if (ici === null || la === null || joue === null || variation === null || de === vers) return null;
  if (!ici.joue) return faireTaire(p, vers, tranche);
  const voulus: [IdReglage, number][] = [
    [joue, 1],
    ...(tranche === BATTERIE ? LES_FUTS.map((f): [IdReglage, number] => [f, valeurDe(p, auMorceau(f, de))]) : []),
  ];
  const operations = voulus
    .filter(([id, v]) => valeurDe(p, auMorceau(id, vers)) !== v)
    .map(([id, v]) => regler(id, vers, v));
  if (ici.depart !== la.depart) operations.push(regler(variation, vers, ici.depart + 1));
  return operations.length === 0 ? null : { op: 'ensemble', nom: 'case', operations };
}
