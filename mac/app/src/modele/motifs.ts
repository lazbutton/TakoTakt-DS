// Les motifs prêts : sept batteries et trois basses, relevés sur les posts de l'utilisateur (PLAN-POSTS-motifs.json, qui
// fait foi : l'essai les compare). Rien n'y est composé ni corrigé ; seules les forces sont de nous (112 fort, 84 moyen,
// 52 fantôme). Une mesure de doubles croches, des pas de 1 à 16.
//
// Poser un motif remplit une variation et vide ce qu'elle avait, sans rien toucher d'autre : le tempo du motif se montre,
// il ne s'écrit pas.
import { borner, reglage, type IdReglage } from '../gen/registre';
import type { Operation } from './operations';
import { parPasDe } from './oreille/passage';
import { aUnKit } from './pistes';
import {
  auMorceau,
  PAS_VIDE,
  rangDeFrappe,
  valeurDe,
  valeurParmi,
  VIDE,
  type Pas,
  type Piste,
  type Projet,
} from './projet';
import { deLaTenue } from './tenue';
import { PAS_PAR_VARIATION, pasEcrit } from './variations';

/** Les fûts, dans l'ordre du registre : leur rang dans un kit. */
export const NOMS_DES_FUTS = ['kick', 'snare', 'hat', 'open', 'clap', 'tom', 'perc', 'ride'] as const;
export type NomDeFut = (typeof NOMS_DES_FUTS)[number];
/** Les choix de « frappe.condition » qu'écrivent les motifs. */
type Quand = '1:2' | '2:2';
/** « ecart » : une part de pas, en avance ou en retard. */
export type Coup = readonly [pas: number, force: number, ecart?: number, quand?: Quand];

export interface MotifDeKit {
  readonly nom: string;
  readonly tempo: number;
  readonly futs: Readonly<Partial<Record<NomDeFut, readonly Coup[]>>>;
}
/** « duree » : en pas (tenue.ts). « glisse » : marqué comme sur la machine du post, une TB-303, sur la note d'où l'on part. */
export type NoteDeBasse = readonly [pas: number, demiTons: number, force: number, duree: number, glisse?: boolean];
export interface MotifDeBasse {
  readonly nom: string;
  readonly tempo: number;
  readonly notes: readonly NoteDeBasse[];
}
export type Motif = MotifDeKit | MotifDeBasse;

export const BATTERIES: readonly MotifDeKit[] = [
  {
    nom: 'ROLLING TECHNO',
    tempo: 132,
    futs: {
      kick: [
        [1, 112],
        [4, 52],
        [5, 112],
        [9, 112],
        [12, 52],
        [13, 112],
      ],
      clap: [
        [5, 96],
        [13, 96],
        [16, 52, 0, '1:2'],
      ],
      hat: [
        [1, 60],
        [2, 84],
        [4, 84],
        [5, 60],
        [6, 84],
        [8, 84],
        [9, 60],
        [10, 84],
        [12, 84],
        [13, 60],
        [14, 84],
        [16, 84],
      ],
      open: [
        [3, 92],
        [7, 92],
        [11, 92],
        [15, 92],
      ],
    },
  },
  {
    nom: 'TAMBORZAO',
    tempo: 130,
    futs: {
      kick: [[1, 112, 0, '1:2']],
      snare: [
        [1, 84, 0, '2:2'],
        [4, 84, -0.5, '2:2'],
        [7, 92, -0.5],
        [11, 92, -0.5],
        [13, 112],
      ],
      hat: [
        [1, 84],
        [5, 84],
        [9, 84],
        [13, 84],
      ],
      tom: [[4, 84, -0.5, '1:2']],
      perc: [
        [8, 84, -0.5],
        [9, 84],
        [16, 84, -0.5],
      ],
    },
  },
  {
    nom: 'R&B 94',
    tempo: 94,
    futs: {
      kick: [
        [1, 112],
        [7, 96],
        [10, 112, 0.25],
        [15, 96, 0, '2:2'],
      ],
      snare: [
        [5, 112],
        [10, 52, 0.25],
        [13, 112],
      ],
      hat: [
        [1, 84],
        [3, 52, 0.2],
        [4, 84, 0.35],
        [8, 84, 0.3],
        [10, 52, 0.3],
        [11, 84, 0.25],
        [12, 84, 0.2],
        [15, 52, 0.2],
      ],
      perc: [
        [3, 84, 0.25],
        [4, 84, 0.4],
        [6, 84, 0.3],
        [7, 84, 0.4],
        [8, 84, 0.35],
        [10, 84, 0.25],
        [11, 84, 0.35],
        [14, 84, 0.4],
      ],
    },
  },
  {
    nom: 'R&B 97',
    tempo: 97,
    futs: {
      kick: [
        [1, 112],
        [8, 96, 0, '2:2'],
        [11, 112],
        [14, 96, 0, '2:2'],
      ],
      snare: [
        [5, 112],
        [8, 84],
        [13, 112],
        [15, 84, 0.15, '2:2'],
      ],
      hat: [
        [3, 52, 0.2],
        [4, 84, 0.2],
        [8, 84],
        [11, 52],
        [12, 84],
      ],
      perc: [
        [3, 52, 0.2],
        [4, 84, 0.2],
        [6, 52, 0.15],
        [9, 84, 0.2],
        [12, 52, 0.2],
        [14, 52, 0.25],
        [15, 84, 0.15],
      ],
    },
  },
  {
    nom: 'JUNGLE ROLLER',
    tempo: 174,
    futs: {
      kick: [
        [1, 112],
        [11, 112],
      ],
      snare: [
        [5, 112],
        [8, 52],
        [10, 52],
        [13, 112],
        [16, 52],
      ],
      hat: [
        [1, 84],
        [3, 84],
        [5, 84],
        [7, 84],
        [9, 84],
        [11, 84],
        [13, 84],
        [15, 84],
      ],
      ride: [
        [3, 72],
        [7, 72],
        [11, 72],
        [15, 72],
      ],
    },
  },
  {
    nom: 'DANCEHALL',
    tempo: 100,
    futs: {
      kick: [
        [1, 112],
        [5, 112],
        [9, 112],
        [12, 112],
        [15, 112],
      ],
      snare: [
        [2, 84],
        [10, 84, 0, '1:2'],
      ],
      hat: [
        [3, 84],
        [7, 84],
        [9, 84],
        [11, 84],
        [12, 84],
        [13, 84],
        [15, 84],
      ],
      open: [[1, 84, 0, '1:2']],
      clap: [
        [1, 64],
        [3, 64],
        [4, 92],
        [5, 64],
        [7, 64],
        [8, 92],
        [9, 64],
        [10, 92],
        [11, 64],
        [13, 112],
        [15, 92],
        [16, 64],
      ],
      tom: [
        [1, 84],
        [2, 84],
        [4, 84],
        [5, 84],
        [6, 84],
        [8, 84],
        [10, 84],
        [12, 84],
        [15, 84],
        [16, 84],
      ],
      perc: [
        [1, 84],
        [2, 84],
        [4, 84],
        [9, 84],
        [10, 84],
        [12, 84],
        [14, 84],
      ],
      ride: [
        [1, 52],
        [3, 52],
        [5, 52],
        [7, 52],
        [9, 52],
        [11, 52],
        [13, 52],
        [15, 52],
      ],
    },
  },
  {
    nom: 'TOM GROOVE',
    tempo: 138,
    futs: {
      kick: [
        [1, 112],
        [5, 112],
        [9, 112],
        [13, 112],
      ],
      tom: [
        [3, 92],
        [6, 92],
        [11, 92],
        [14, 92],
        [16, 84, 0, '1:2'],
      ],
      snare: [[15, 96, 0, '2:2']],
    },
  },
];

export const BASSES: readonly MotifDeBasse[] = [
  {
    nom: 'OFFBEAT',
    tempo: 144,
    notes: [
      [3, 0, 104, 1],
      [7, 0, 104, 1],
      [11, 0, 104, 1],
      [15, 0, 104, 1],
    ],
  },
  {
    nom: 'ROLLING',
    tempo: 144,
    notes: [
      [2, 0, 98, 1],
      [3, 0, 78, 1],
      [4, 0, 120, 1],
      [6, 0, 98, 1],
      [7, 0, 78, 1],
      [8, 3, 120, 1],
      [10, 0, 98, 1],
      [11, 0, 78, 1],
      [12, 0, 120, 1],
      [14, 0, 98, 1],
      [15, 0, 78, 1],
      [16, -2, 120, 1],
    ],
  },
  {
    nom: 'ACID',
    tempo: 155,
    notes: [
      [1, 0, 104, 0.4],
      [2, 0, 104, 0.4],
      [3, 0, 104, 0.4, true],
      [4, 0, 104, 0.4],
      [5, 0, 104, 0.4, true],
      [7, 0, 104, 0.4],
      [8, 1, 104, 0.4],
      [9, 0, 104, 0.4],
      [10, 0, 104, 0.4],
      [11, 0, 104, 0.4],
      [12, 1, 104, 0.4, true],
      [13, 0, 104, 0.4],
      [14, 0, 104, 0.4],
      [15, 15, 104, 0.4, true],
      [16, 0, 104, 0.4],
    ],
  },
];

/** Ceux qu'on peut poser sur cette piste : les batteries sur un kit, les basses sur un bras qui joue ses propres notes
 * (il ne suit pas les accords : « Partition(…).hauteur » vaut « note ») ; aucun ailleurs. */
export function motifsPour(p: Projet, tranche: number): readonly Motif[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  if (aUnKit(p, tranche)) return BATTERIES;
  return valeurParmi(piste.motif, reglage('motif.suit')) === 0 ? BASSES : [];
}

const CONDITIONS: readonly string[] = reglage('frappe.condition').choix;
const borne = (id: IdReglage, v: number): number => borner(reglage(id), v);
/** Ce que dure un pas de cette piste, en ms, au tempo du morceau. */
const pasEnMs = (p: Projet, piste: Piste): number =>
  (60_000 / valeurDe(p, auMorceau('morceau.tempo')) / 24) * parPasDe(piste);

/** La rangée d'une variation : ses seize pas, ceux que le motif ne dit pas sont vides. */
const rangee = (pose: ReadonlyMap<number, Pas>): readonly Pas[] =>
  Array.from({ length: PAS_PAR_VARIATION }, (_, j) => pose.get(j + 1) ?? PAS_VIDE);

function frappe([, force, ecart = 0, quand]: Coup, ms: number): Pas {
  const decalage = borne('frappe.decalage', Math.round(ecart * ms * 10) / 10);
  return {
    verrous: VIDE,
    reglages: {
      'frappe.actif': 1,
      'frappe.velocite': force,
      ...(decalage === 0 ? {} : { 'frappe.decalage': decalage }),
      ...(quand === undefined ? {} : { 'frappe.condition': CONDITIONS.indexOf(quand) }),
    },
  };
}

function poserLaBatterie(p: Projet, piste: Piste, tranche: number, variation: number, m: MotifDeKit): Operation[] {
  const ms = pasEnMs(p, piste);
  return NOMS_DES_FUTS.map((nom, f) => ({
    op: 'poser_pas',
    tranche,
    rang: rangDeFrappe(f, pasEcrit(variation, 0)),
    pas: rangee(new Map((m.futs[nom] ?? []).map((c) => [c[0], frappe(c, ms)]))),
  }));
}

/** La tonique grave des basses : celle du morceau, deux octaves sous le C3. */
const GRAVE = 36;
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const lu = (x: Pas, id: IdReglage): number => valeurParmi(x.reglages, reglage(id));
/** Ce que le motif de la piste ajoute à la note écrite pour faire celle qu'on entend. */
const plusDe = (piste: Piste): number =>
  12 * valeurParmi(piste.motif, reglage('motif.octave')) + valeurParmi(piste.motif, reglage('motif.transposition'));

/** La tonique qu'on entend sous la basse : à l'octave des notes de la phrase (la plus proche de leur note du milieu) ;
 * une piste sans note la prend grave. */
function toniqueDeLaPhrase(p: Projet, piste: Piste): number {
  const tonique = valeurDe(p, auMorceau('morceau.tonique'));
  const notes = piste.pas
    .filter((x) => lu(x, 'pas.actif') !== 0)
    .map((x) => lu(x, 'pas.note') + plusDe(piste))
    .sort((a, b) => a - b);
  const milieu = notes[Math.floor(notes.length / 2)];
  return milieu === undefined ? GRAVE + tonique : milieu - mod(milieu - tonique + 6, 12) + 6;
}

function poserLaBasse(p: Projet, piste: Piste, tranche: number, variation: number, m: MotifDeBasse): Operation[] {
  const base = toniqueDeLaPhrase(p, piste) - plusDe(piste);
  // Sur une TB-303, la note marquée tient jusqu'à la suivante, et c'est vers celle-ci qu'on glisse. Chez nous, le glissé
  // se marque sur la note où l'on arrive, et le moteur tient celle d'avant. Devant un silence, il n'en reste que la tenue.
  const joues = new Set(m.notes.map(([pas]) => pas));
  const arrivees = new Set(m.notes.flatMap(([pas, , , duree, glisse]) => (glisse ? [pas + Math.ceil(duree)] : [])));
  const pose = m.notes.map(([pas, demiTons, force, duree, glisse]): [number, Pas] => [
    pas,
    {
      verrous: VIDE,
      reglages: {
        'pas.actif': 1,
        'pas.note': borne('pas.note', base + demiTons),
        'pas.velocite': force,
        ...deLaTenue(glisse && !joues.has(pas + Math.ceil(duree)) ? Math.ceil(duree) : duree),
        ...(arrivees.has(pas) ? { 'pas.glisse': 1 } : {}),
      },
    },
  ]);
  return [{ op: 'poser_pas', tranche, rang: pasEcrit(variation, 0), pas: rangee(new Map(pose)) }];
}

/** Le motif « rang » de motifsPour, dans cette variation : une seule annulation. Une piste qui n'en a pas : rien. */
export function poserLeMotif(p: Projet, tranche: number, variation: number, rang: number): Operation {
  const piste = p.pistes[tranche];
  const motif = motifsPour(p, tranche)[rang];
  const operations =
    piste === undefined || motif === undefined
      ? []
      : 'futs' in motif
        ? poserLaBatterie(p, piste, tranche, variation, motif)
        : poserLaBasse(p, piste, tranche, variation, motif);
  return { op: 'ensemble', nom: 'pas', operations };
}
