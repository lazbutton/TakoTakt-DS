// La forme d'un morceau (S801, S827) : varier un motif dans une seule section, et proposer un morceau entier à partir d'une
// section, roulement compris.
// Comme toute l'oreille, rien ne s'écrit ici : une proposition vaut pour le projet dont elle vient.
import { reglage, type IdReglage } from '../../gen/registre';
import { estUneBoucle } from '../boucle';
import { CONDITIONS, joueAuPassage } from '../conditions';
import { longueurDuFut, longueurDuMotif } from '../futs/longueur';
import { appliquer, type Operation } from '../operations';
import { aUnKit, lesPistes, reglageDeScene, sorteDe } from '../pistes';
import {
  auMorceau,
  BATTERIE,
  PAS_VIDE,
  rangDeFrappe,
  valeurDe,
  valeurParmi,
  VIDE,
  type Json,
  type Pas,
  type Projet,
  type Scene,
  type Sorte,
} from '../projet';
import { caseDuBras, chezElle, lesSections, type ChezElle } from '../sections';
import { faireRepartir } from '../suites';
import { PAS_PAR_VARIATION, pasEcrit, tourDe, VARIATIONS_PAR_PISTE } from '../variations';
import { borne } from './gamme';
import { lireLaPiste, MESURE, parPasDe } from './passage';
import { MODELES, quiJoue, type NomDePartie } from './parties';
import { varier, type Proposition, type PropositionDeNotes } from './propositions';

// --- Ce qu'on entend -----------------------------------------------------------------------------------------------

/** Entendrait-on ce fût dans cette section ? Ni coupé au kit, ni par elle, ni derrière un autre qu'on écoute seul. */
export function sEntend(p: Projet, section: number, tranche: number, fut: number): boolean {
  const vaut = (f: number, id: 'fut_jeu.muet' | 'fut_jeu.solo'): boolean => valeurDe(p, { tranche, rang: f, id }) !== 0;
  const seuls = ROULENT.some((f) => vaut(f, 'fut_jeu.solo'));
  const joue = tranche !== BATTERIE || valeurDe(p, auMorceau(`scene.fut${fut + 1}` as IdReglage, section)) !== 0;
  return joue && (seuls ? vaut(fut, 'fut_jeu.solo') : !vaut(fut, 'fut_jeu.muet'));
}
/** Chaque section repart-elle de son premier pas ? */
const repart = (p: Projet): boolean => valeurDe(p, auMorceau('morceau.repart')) !== 0;

/** Ce bras fait-il entendre quelque chose dans cette section ? Une boucle plus longue qu'elle peut n'y passer que par des pas
 * vides, une condition n'y jamais tenir : « il y joue » ne suffit pas. */
export function sonneDans(p: Projet, section: number, tranche: number): boolean {
  const [piste, la, s] = [p.pistes[tranche], caseDuBras(p, section, tranche), lesSections(p)[section]];
  if (piste === undefined || la?.joue !== true || s === undefined) return false;
  const [kit, parMesure] = [piste.futs.length > 0, MESURE / parPasDe(piste)];
  const debut = repart(p) ? 0 : s.debut * parMesure;
  const fin = debut + s.mesures * parMesure;
  const boucle = (ecrits: readonly Pas[], longueur: number, tour: number, quoi: 'pas' | 'frappe'): boolean => {
    for (let k = debut; k < fin; k++) {
      const x = ecrits[pasEcrit(la.depart, k % longueur, tour)] ?? PAS_VIDE;
      const vaut = (id: 'actif' | 'chance' | 'condition'): number => valeurParmi(x.reglages, reglage(`${quoi}.${id}`));
      if (vaut('actif') === 0 || vaut('chance') === 0) continue;
      const passage = { tour: Math.floor((k - debut) / longueur), dernier: k + longueur >= fin, fill: false };
      if (joueAuPassage(vaut('condition'), passage)) return true;
    }
    return false;
  };
  return kit
    ? piste.futs.some(
        (f, i) =>
          sEntend(p, section, tranche, i) && boucle(f.frappes, longueurDuFut(piste, i), tourDe(piste, i), 'frappe'),
      )
    : boucle(piste.pas, longueurDuMotif(piste), tourDe(piste), 'pas');
}

// --- Varier --------------------------------------------------------------------------------------------------------

/** Une variation qui ne change que la section dite. */
export interface PropositionDansLaSection extends PropositionDeNotes {
  /** Ce qui la prend pour de bon, dans l'ordre et sous un même numéro de geste : la copie, la lettre, les notes.
   * « operation » les fait en une fois, pour l'essayer. */
  readonly etapes: readonly Operation[];
  /** Plus de place pour la mettre à part : ces sections changeraient aussi (chezElle). */
  readonly avec: readonly number[];
}

/** Une graine peut ne rien changer : on passe à la suivante, toujours dans le même ordre. */
const ESSAIS = 8;
const AUTRE_GRAINE = 0x9e3779b9;
/** La première de ces graines qui propose quelque chose. */
export function uneDesGraines<T>(graine: number, tirer: (graine: number) => T | null): T | null {
  for (let i = 0; i < ESSAIS; i++) {
    const x = tirer((graine + i * AUTRE_GRAINE) | 0);
    if (x !== null) return x;
  }
  return null;
}

/** Ce bras dans cette section, prêt pour l'oreille : elle lit la lettre de la piste, on lui montre un morceau où c'est celle
 * de la section. */
export interface BrasDansLaSection {
  readonly vu: Projet;
  /** La copie, puis la lettre : ce qui se fait avant d'écrire, pour que les autres sections ne changent pas. */
  readonly avant: readonly Operation[];
  readonly avec: readonly number[];
}
/** null : il s'y tait, ou il n'y a pas de piste là. */
export function dansLaSection(p: Projet, section: number, tranche: number): BrasDansLaSection | null {
  const la = caseDuBras(p, section, tranche);
  if (la?.joue !== true) return null;
  const chez = chezElle(p, section, tranche);
  const avant = [chez?.copie, chez?.lettre].filter((o) => o !== null && o !== undefined);
  const depart = { tranche, rang: 0, id: 'motif.depart' } as const;
  const vu = [...avant, { op: 'regler', adresse: depart, valeur: chez?.depart ?? la.depart } as const].reduce(
    (q, o) => appliquer(q, o).projet,
    p,
  );
  return { vu, avant, avec: chez?.avec ?? [] };
}

/** Une variation de ce que joue ce bras dans cette section, et là seulement. « VARY ». null : il s'y tait, ou n'a rien à
 * varier. */
export function varierDans(
  p: Projet,
  section: number,
  tranche: number,
  graine: number,
): PropositionDansLaSection | null {
  const ici = dansLaSection(p, section, tranche);
  if (ici === null) return null;
  const { vu, avant, avec } = ici;
  const sonnait = sonneDans(vu, section, tranche);
  return uneDesGraines(graine, (g) => {
    const x = varier(vu, tranche, g);
    const apres = x === null ? vu : appliquer(vu, x.operation).projet;
    // Rien ne change ; ou sa seule note s'en va, et le bras se tairait.
    if (x === null || apres === vu || (sonnait && !sonneDans(apres, section, tranche))) return null;
    const etapes = [...avant, x.operation];
    return { ...x, operation: { op: 'ensemble', nom: 'pas', operations: etapes }, etapes, avec };
  });
}

// --- Arranger ------------------------------------------------------------------------------------------------------

export interface SectionProposee {
  readonly nom: NomDePartie;
  readonly mesures: number;
  /** Les tranches des pistes qu'elle fait jouer, dans l'ordre des places. Un kit qui n'y entre que pour son roulement n'y est
   * pas : « roulement » le dit. */
  readonly pistes: readonly number[];
}

/** Ce qui mène au DROP : une mesure de coups qui se resserrent et montent, à la toute fin du BUILD. */
export interface Roulement {
  /** La place de sa section, et sa mesure dans elle, de 0. */
  readonly section: number;
  readonly mesure: number;
  readonly tranche: number;
  readonly fut: number;
  /** Le kit ne joue que lui dans cette section. */
  readonly seul: boolean;
}
/** Pourquoi il n'y en a pas : aucun kit ne joue là, ou le kit n'a plus de place pour un motif de plus. */
export type SansRoulement = 'kit' | 'place';

/** Un morceau entier : ses sections remplacent celles d'aujourd'hui. À dessiner, pas à essayer : atelier.essayer ne sait pas
 * défaire un changement de rang des scènes. La prendre : atelier.faire(operation), sans numéro de geste, et un seul
 * « défaire » rend le morceau et la section qu'on entendait. */
export interface PropositionDeForme extends Proposition {
  readonly sections: readonly SectionProposee[];
  /** La place que prend la section d'où elle vient : la lecture la suit. */
  readonly rang: number;
  /** Les rangs d'aujourd'hui qui s'en vont. */
  readonly retire: readonly number[];
  /** Celui qui mène au DROP, ou pourquoi il n'y en a pas : l'écran le dit. */
  readonly roulement: Roulement | SansRoulement;
}

/** Qui entre, qui se tait, comme dans la maquette (outils/maquette_compose/morceau.js) ; le DROP est la section elle-même. */
const FORME: readonly (readonly [nom: NomDePartie, roles: readonly Sorte[] | 'tous'])[] = [
  ['INTRO', ['accords', 'arpege']],
  ['BUILD', ['accords', 'arpege', 'basse', 'melodie']],
  ['DROP', 'tous'],
  ['BREAK', ['accords', 'melodie']],
  ['OUTRO', ['accords', 'arpege', 'batterie']],
];
const DROP = FORME.findIndex(([, roles]) => roles === 'tous');
const BUILD = DROP - 1;
const SUITE = 'scene.suite';

interface Joueuse {
  readonly tranche: number;
  readonly id: IdReglage;
  readonly role: Sorte;
}
/** Les pistes qu'on entend dans cette section, dans l'ordre des places. */
const quiSEntendent = (p: Projet, section: number): readonly Joueuse[] =>
  lesPistes(p).flatMap(({ tranche }) => {
    const [id, sorte] = [reglageDeScene(tranche), sorteDe(p, tranche)];
    if (id === null || sorte === null || caseDuBras(p, section, tranche)?.joue !== true) return [];
    return [{ tranche, id, role: lireLaPiste(p, tranche)?.role ?? sorte }];
  });

/** Les rôles de la maquette ; s'il n'y en a aucun, ou que ce serait le DROP, c'est l'énergie de la partie qui en décide. */
function quiReste(nom: NomDePartie, joueuses: readonly Joueuse[], voulus: readonly Sorte[]): readonly Joueuse[] {
  const l = joueuses.filter((x) => voulus.includes(x.role));
  if (l.length > 0 && l.length < joueuses.length) return l;
  const jouent = quiJoue(
    { nom, energie: MODELES[nom][1] },
    joueuses.map((x) => x.role),
  );
  return joueuses.filter((_, i) => jouent[i]);
}

/** Une autre suite d'accords que celle-là, s'il y en a une dans le morceau : rien n'est inventé. */
function autreSuite(scenes: readonly Scene[], section: number): Json | undefined {
  const suite = (s: Scene | undefined): Json => s?.reglages[SUITE] ?? 0;
  const autre = scenes.find((s) => suite(s) !== suite(scenes[section]));
  return autre === undefined ? undefined : suite(autre);
}

// --- Le roulement ---------------------------------------------------------------------------------------------------

/** Ce qui roule, dans l'ordre où on le préfère : la caisse, le clap, le tom, la percussion, puis ce qui reste. */
const ROULENT = [1, 4, 5, 6, 2, 7, 3, 0] as const;
/** L'écart entre deux coups, temps par temps, en impulsions : croches, croches, doubles, triples. */
const ECARTS = [12, 12, 6, 3] as const;
const TEMPS = MESURE / ECARTS.length;
const [FAIBLE, FORTE] = [44, 116] as const;
const ROULEMENT_MAX = reglage('frappe.roulement').max;

/** Le coup du roulement à ce pas de sa mesure ; null : rien n'y tombe. « Last » : il ne joue qu'au dernier passage avant la
 * fin de sa section, quelle que soit la longueur de la boucle. */
function leCoup(pas: number, parPas: number): Pas | null {
  const t = pas * parPas;
  const ecart = ECARTS[Math.floor(t / TEMPS)] ?? TEMPS;
  const fois = borne(Math.round(parPas / ecart), 1, ROULEMENT_MAX);
  if (pas % Math.max(Math.round(ecart / parPas), 1) !== 0) return null;
  return {
    verrous: VIDE,
    reglages: {
      'frappe.actif': 1,
      'frappe.velocite': Math.round(FAIBLE + ((FORTE - FAIBLE) * t) / (MESURE - parPas)),
      'frappe.condition': CONDITIONS.dernier,
      ...(fois === 1 ? {} : { 'frappe.roulement': fois }),
    },
  };
}

/** Le roulement d'un kit à la fin de cette section, sur un motif à elle. « joue » : son motif s'y entend déjà, et reste ; sinon
 * elle ne fait entendre que le roulement. */
function rouler(
  p: Projet,
  section: number,
  tranche: number,
  chez: ChezElle | null,
  joue: boolean,
): { readonly fut: number; readonly operations: readonly Operation[] } | null {
  const depart = chez?.depart ?? caseDuBras(p, section, tranche)?.depart ?? 0;
  const avant = joue ? [chez?.copie, chez?.lettre] : [chez?.lettre];
  const poses = avant.filter((o) => o !== null && o !== undefined);
  const q = poses.reduce((x, o) => appliquer(x, o).projet, p);
  const [piste, id] = [q.pistes[tranche], reglageDeScene(tranche)];
  if (piste === undefined || id === null) return null;

  const parPas = parPasDe(piste);
  const parMesure = MESURE / parPas;
  // La boucle se compte depuis le début de la section, ou depuis celui du morceau.
  const mesures = q.morceau.scenes.slice(0, section + 1).map((_, s) => valeurDe(q, auMorceau('scene.cycle', s)));
  const debut = ((repart(q) ? (mesures[section] ?? 1) : mesures.reduce((n, m) => n + m, 0)) - 1) * parMesure;
  /** Les coups de ce fût, à leur place dans sa boucle. Une frappe du motif reste ce qu'elle est : elle s'entend à tous les
   * passages. */
  const lesCoups = (rang: number): ReadonlyMap<number, Pas> => {
    const longueur = longueurDuFut(piste, rang);
    const coups = new Map<number, Pas>();
    for (let k = Math.max(parMesure - longueur, 0); k < parMesure; k++) {
      const [la, coup] = [(debut + k) % longueur, leCoup(k, parPas)];
      const sien = piste.futs[rang]?.frappes[pasEcrit(depart, la, tourDe(piste, rang))] ?? PAS_VIDE;
      if (coup !== null && !(joue && valeurParmi(sien.reglages, reglage('frappe.actif')) !== 0)) coups.set(la, coup);
    }
    return coups;
  };
  const fut = ROULENT.find((f) => sEntend(q, section, tranche, f) && lesCoups(f).size > 0);
  if (fut === undefined) return null;
  const coups = lesCoups(fut);

  const operations = piste.futs.flatMap((f, rang): Operation[] => {
    if (joue && rang !== fut) return [];
    const tour = tourDe(piste, rang);
    const frappes = [...f.frappes];
    if (!joue) for (let k = 0; k < longueurDuFut(piste, rang); k++) frappes[pasEcrit(depart, k, tour)] = PAS_VIDE;
    if (rang === fut) for (const [k, pas] of coups) frappes[pasEcrit(depart, k, tour)] = pas;
    // Lettre par lettre : ce qui n'a pas changé ne se dit pas.
    return Array.from({ length: VARIATIONS_PAR_PISTE }, (_, l) => l * PAS_PAR_VARIATION).flatMap((de): Operation[] => {
      const pas = frappes.slice(de, de + PAS_PAR_VARIATION);
      if (pas.every((x, k) => x === f.frappes[de + k])) return [];
      return [{ op: 'poser_pas', tranche, rang: rangDeFrappe(rang, de), pas }];
    });
  });
  const rallume: Operation = { op: 'regler', adresse: auMorceau(id, section), valeur: 1 };
  const toutes = [joue ? chez?.copie : null, ...operations, chez?.lettre, joue ? null : rallume];
  return { fut, operations: toutes.filter((o) => o !== null && o !== undefined) };
}

/** Le roulement du BUILD, une fois les sections posées : le premier kit qui a la place. */
function menerAuDrop(
  p: Projet,
  joueuses: readonly Joueuse[],
): { readonly roulement: Roulement | SansRoulement; readonly operations: readonly Operation[] } {
  const kits = joueuses.filter((x) => aUnKit(p, x.tranche) && !estUneBoucle(p, x.tranche));
  for (const { tranche } of kits) {
    const joue = caseDuBras(p, BUILD, tranche)?.joue === true;
    const chez = chezElle(p, BUILD, tranche);
    if (chez !== null && chez.avec.length > 0) continue;
    const x = rouler(p, BUILD, tranche, chez, joue);
    if (x === null) continue;
    const mesure = valeurDe(p, auMorceau('scene.cycle', BUILD)) - 1;
    return { roulement: { section: BUILD, mesure, tranche, fut: x.fut, seul: !joue }, operations: x.operations };
  }
  return { roulement: kits.length === 0 ? 'kit' : 'place', operations: [] };
}

/** INTRO, BUILD, DROP, BREAK, OUTRO, à partir de cette section, qui devient le DROP : les mêmes motifs, les mêmes sons, et ce
 * qui change d'une section à l'autre est qui joue ; à la fin du BUILD, un roulement mène au DROP, sur un motif à lui.
 * « ARRANGE ». null : rien n'y joue. */
export function arranger(p: Projet, section: number): PropositionDeForme | null {
  const n = valeurDe(p, auMorceau('morceau.nb_scenes'));
  const scenes = p.morceau.scenes.slice(0, n);
  const source = scenes[section];
  const joueuses = quiSEntendent(p, section);
  if (source === undefined || joueuses.length === 0) return null;

  const proposees = FORME.map(([nom, roles]) => {
    const jouent = roles === 'tous' ? joueuses : quiReste(nom, joueuses, roles);
    return { nom, mesures: MODELES[nom][0], pistes: jouent.map((x) => x.tranche) };
  });
  const enScene = ({ nom, mesures, pistes }: SectionProposee): Scene => {
    const suite = nom === 'BREAK' ? autreSuite(scenes, section) : undefined;
    const muettes = joueuses.filter((x) => !pistes.includes(x.tranche)).map(({ id }) => [id, 0] as const);
    return {
      ...source,
      nom,
      reglages: {
        ...source.reglages,
        [reglage('scene.cycle').id]: mesures,
        ...Object.fromEntries(muettes),
        ...(suite === undefined ? {} : { [SUITE]: suite }),
      },
    };
  };
  const retire = scenes.flatMap((_, s) => (s === section ? [] : [s]));
  const poses: Operation[] = [
    ...retire.toReversed().map((rang): Operation => ({ op: 'retirer_scene', rang })),
    ...proposees.flatMap((s, rang): Operation[] =>
      rang !== DROP
        ? [{ op: 'inserer_scene', rang, scene: enScene(s) }]
        : [
            { op: 'nommer', cible: { quoi: 'scene', rang }, nom: s.nom },
            { op: 'regler', adresse: auMorceau('scene.cycle', rang), valeur: s.mesures },
          ],
    ),
  ];
  const faire = (q: Projet, o: Operation | null): Projet => (o === null ? q : appliquer(q, o).projet);
  // Ses sections sont neuves : elles repartent de leur premier pas, si rien de ce qu'on entend n'en change.
  const pose = poses.reduce(faire, p);
  const repartent = faireRepartir(pose);
  const { roulement, operations } = menerAuDrop(faire(pose, repartent), joueuses);
  return {
    mot: 'ARRANGE',
    sections: proposees,
    rang: DROP,
    retire,
    roulement,
    operation: {
      op: 'ensemble',
      nom: 'arranger',
      operations: [...poses, ...(repartent === null ? [] : [repartent]), ...operations],
    },
  };
}
