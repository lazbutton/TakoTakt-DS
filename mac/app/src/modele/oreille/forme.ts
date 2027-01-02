// La forme d'un morceau (S801) : varier un motif dans une seule section, et proposer un morceau entier à partir d'une section.
// Comme toute l'oreille, rien ne s'écrit ici : une proposition vaut pour le projet dont elle vient.
import { reglage, type IdReglage } from '../../gen/registre';
import { appliquer, type Operation } from '../operations';
import { lesPistes, reglageDeScene, sorteDe } from '../pistes';
import { auMorceau, valeurDe, type Json, type Projet, type Scene, type Sorte } from '../projet';
import { caseDuBras, chezElle } from '../sections';
import { lireLaPiste } from './passage';
import { MODELES, quiJoue, type NomDePartie } from './parties';
import { varier, type Proposition, type PropositionDeNotes } from './propositions';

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

/** Une variation de ce que joue ce bras dans cette section, et là seulement. « VARY ». null : il s'y tait, ou n'a rien à
 * varier. */
export function varierDans(
  p: Projet,
  section: number,
  tranche: number,
  graine: number,
): PropositionDansLaSection | null {
  const la = caseDuBras(p, section, tranche);
  if (la?.joue !== true) return null;
  const chez = chezElle(p, section, tranche);
  const avant = [chez?.copie, chez?.lettre].filter((o) => o !== null && o !== undefined);
  // L'oreille lit la lettre de la piste : on lui montre un morceau où c'est celle de la section.
  const vu = [
    ...avant,
    { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.depart' }, valeur: chez?.depart ?? la.depart } as const,
  ].reduce((q, o) => appliquer(q, o).projet, p);
  for (let i = 0; i < ESSAIS; i++) {
    const x = varier(vu, tranche, (graine + i * AUTRE_GRAINE) | 0);
    if (x === null || appliquer(vu, x.operation).projet === vu) continue;
    const etapes = [...avant, x.operation];
    return { ...x, operation: { op: 'ensemble', nom: 'pas', operations: etapes }, etapes, avec: chez?.avec ?? [] };
  }
  return null;
}

// --- Arranger ------------------------------------------------------------------------------------------------------

export interface SectionProposee {
  readonly nom: NomDePartie;
  readonly mesures: number;
  /** Les tranches des pistes qu'elle fait jouer, dans l'ordre des places. */
  readonly pistes: readonly number[];
}

/** Un morceau entier : ses sections remplacent celles d'aujourd'hui. À dessiner, pas à essayer : atelier.essayer ne sait pas
 * défaire un changement de rang des scènes. La prendre : atelier.faire(operation), sans numéro de geste, et un seul
 * « défaire » rend le morceau et la section qu'on entendait. */
export interface PropositionDeForme extends Proposition {
  readonly sections: readonly SectionProposee[];
  /** La place que prend la section d'où elle vient : la lecture la suit. */
  readonly rang: number;
  /** Les rangs d'aujourd'hui qui s'en vont. */
  readonly retire: readonly number[];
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

/** INTRO, BUILD, DROP, BREAK, OUTRO, à partir de cette section, qui devient le DROP : les mêmes motifs, les mêmes sons, et ce
 * qui change d'une section à l'autre est qui joue. « ARRANGE ». null : rien n'y joue. */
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
  const operations: Operation[] = [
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
  return {
    mot: 'ARRANGE',
    sections: proposees,
    rang: DROP,
    retire,
    operation: { op: 'ensemble', nom: 'arranger', operations },
  };
}
