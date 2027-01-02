// L'oreille sur le vrai projet : ce qu'elle propose pour une piste, un accord, une scène. Une proposition n'écrit rien :
// elle porte l'opération qui la prend, et ce qu'il faut pour la montrer en pointillé. null : rien à proposer.
//
// Une proposition vaut pour le projet dont elle vient. Le projet change : la redemander, c'est du calcul.
import { NOMBRES, reglage } from '../../gen/registre';
import { longueurAPart } from '../futs/longueur';
import type { Operation } from '../operations';
import { lesPistes, reglageDeScene, sorteDe } from '../pistes';
import { auMorceau, PAS_PAR_MOITIE, PAS_VIDE, valeurDe, valeurParmi, type Projet, type Sorte } from '../projet';
import { accordsDeLaSuite, rangDAccord, suiteDuRang } from '../suites';
import * as accords from './accords';
import type { Accord, Chantee } from './accords';
import { gammeDuMorceau, INTERVALLES, mod, nomDeLAccord } from './gamme';
import * as lois from './lois';
import type { Lecture, Note, Suite } from './lois';
import * as parties from './parties';
import type { NomDePartie, Partie } from './parties';
import {
  DOUBLE_CROCHE,
  ecrireLaLigne,
  ecrireLesCoups,
  lireLaPiste,
  lireLeKit,
  MESURE,
  NOIRE,
  noteEntendue,
  reglerLeMotif,
  type Ecriture,
  type Ligne,
  type NoteProposee,
} from './passage';

export interface Proposition {
  /** Ce qui la nomme à l'écran. */
  readonly mot: string;
  /** La prendre : atelier.faire(operation), une annulation. L'entendre sans la prendre : atelier.essayer(operation). */
  readonly operation: Operation;
}

/** Des notes, ou des frappes, pour une piste. */
export interface PropositionDeNotes extends Proposition {
  readonly tranche: number;
  /** Celle du motif, une fois prise. */
  readonly longueur: number;
  /** Ce qu'elle poserait : les notes neuves, et celles qui changent. */
  readonly notes: readonly NoteProposee[];
  /** Les pas dont la note s'en va, ou change ; sur un kit, fût × 64 + pas. */
  readonly ote: readonly number[];
}

function enNotes(
  tranche: number,
  mot: string,
  e: Ecriture,
  plus: readonly Operation[] = [],
): PropositionDeNotes | null {
  const operations = [...plus, ...e.operations];
  if (operations.length === 0) return null;
  const { longueur, notes, ote } = e;
  return { mot, tranche, longueur, notes, ote, operation: { op: 'ensemble', nom: 'pas', operations } };
}

/** La ligne entière, une fois la suite prise. */
function avecLaSuite(l: Ligne, s: Suite | null): PropositionDeNotes | null {
  if (s === null) return null;
  const vers = [...l.notes.filter((q) => !s.ote.includes(q)), ...s.notes];
  return enNotes(l.tranche, s.mot, ecrireLaLigne(l, vers, { longueur: s.n ?? l.n }));
}

/** Une piste dont on choisit les hauteurs, et qui a des notes. */
function ligneChantee(p: Projet, tranche: number): Ligne | null {
  const l = lireLaPiste(p, tranche);
  return l === null || l.hauteur === 'accord' || l.notes.length === 0 ? null : l;
}

// --- Ce qu'elle glisse d'elle-même -------------------------------------------------------------------------------

/** La fin qui manque : la phrase redescend sur la tonique. « ENDS HOME » */
export function finir(p: Projet, tranche: number): PropositionDeNotes | null {
  const l = ligneChantee(p, tranche);
  if (l === null) return null;
  const s = lois.finir(l.notes, l.n);
  // Une dernière note hors de la gamme, sans place après elle : elle reste où elle est.
  return s?.ote.some((q) => q.dehors) === true ? null : avecLaSuite(l, s);
}

/** La même phrase une seconde fois, dont la fin rentre ; le motif double. « ANSWER ». null aussi quand il n'y a plus la
 * place : un motif a soixante-quatre pas. */
export function repondre(p: Projet, tranche: number): PropositionDeNotes | null {
  const l = lireLaPiste(p, tranche);
  if (l === null || l.notes.length === 0 || 2 * l.n > PAS_PAR_MOITIE) return null;
  return avecLaSuite(l, lois.repondre(l.notes, l.n, l.monde));
}

/** Les temps où le premier kit frappe son kick, à la place « p » d'une piste. */
function lesTempsDuKick(p: Projet, parPas: number): (rang: number) => boolean {
  const kit = lesPistes(p).flatMap(({ tranche }) => lireLeKit(p, tranche) ?? [])[0];
  const kick = kit?.coups[0] ?? '';
  return (rang) => {
    const t = rang * parPas;
    if (kit === undefined || t % NOIRE !== 0) return false;
    const pas = t / kit.parPas;
    return Number.isInteger(pas) && (kick[pas % kick.length] ?? '.') !== '.';
  };
}

/** Les notes qui tombent sur le kick passent une croche plus loin. « CLEARS KICK » */
export function degager(p: Projet, tranche: number): PropositionDeNotes | null {
  const l = ligneChantee(p, tranche);
  if (l === null) return null;
  const creux = NOIRE / 2 / l.parPas;
  if (!Number.isInteger(creux)) return null;
  const surLeKick = lesTempsDuKick(p, l.parPas);
  // Reste où elle est : ce qui est hors de la gamme, ou n'a pas où aller (la fin du motif, un pas qui porte un verrou).
  const peut = (q: Note): boolean =>
    q.dehors !== true && q.p + creux < l.n && Object.keys((l.pas[q.p + creux] ?? PAS_VIDE).verrous).length === 0;
  const immobiles = new Set(l.notes.filter((q) => !peut(q)).map((q) => q.p));
  return avecLaSuite(
    l,
    lois.degager(l.notes, (x) => surLeKick(x) && !immobiles.has(x), creux),
  );
}

/** Ce que l'app glisse d'elle-même dans la grille : une fin, de la place pour le kick, une réponse. null pour un kit,
 * et pour les accords et l'arpège : redits, ils sonneraient pareil. */
export function suggestion(p: Projet, tranche: number): PropositionDeNotes | null {
  const l = ligneChantee(p, tranche);
  if (l === null) return null;
  const premiere = l.role === 'basse' ? degager(p, tranche) : finir(p, tranche);
  if (premiere !== null) return premiere;
  const courte = l.n * l.parPas < 2 * MESURE;
  return courte && (l.role === 'basse' || l.notes.length > 1) ? repondre(p, tranche) : null;
}

// --- Ce qu'on lui demande ----------------------------------------------------------------------------------------

/** Deux dés, pour les montrer et pour savoir combien changer. */
export function des(graine: number): readonly [number, number] {
  const h = lois.hasard(graine);
  return [lois.jeter(h), lois.jeter(h)];
}

/** Le sens et les octaves qui font entendre chacun des ARPEGES de la maquette : sur un arpège du projet, on ne choisit
 * pas ses notes, seulement leur ordre. motif.sens : 0 monte, 1 descend, 2 va et vient. */
const MARCHES = [
  { sens: 2, octaves: 1 },
  { sens: 2, octaves: 2 },
  { sens: 1, octaves: 1 },
  { sens: 0, octaves: 2 },
  { sens: 0, octaves: 1 },
] as const;

function marcheDe(notes: readonly Note[]): (typeof MARCHES)[number] {
  return MARCHES[lois.ARPEGES.findIndex((a) => a.every((d, i) => notes[i]?.d === d))] ?? MARCHES[0];
}

/** Une idée neuve à la place du motif, dans le rôle de la piste : une mesure de doubles croches. « IDEA » */
export function idee(p: Projet, tranche: number, graine: number): PropositionDeNotes | null {
  const n = lois.MESURE_D_UNE_IDEE;
  const motif = [
    reglerLeMotif(tranche, 'motif.longueur', n),
    reglerLeMotif(tranche, 'motif.division', DOUBLE_CROCHE),
  ] as const;
  const kit = lireLeKit(p, tranche);
  if (kit !== null) {
    const i = lois.idee('batterie', graine);
    if (!('coups' in i)) return null;
    // Une ligne neuve se lit d'un bout à l'autre : un fût qui avait sa longueur reprend celle du motif.
    const longueurs = kit.piste.futs.flatMap((_, rang): Operation[] =>
      longueurAPart(kit.piste, rang) === 0
        ? []
        : [{ op: 'regler', adresse: { tranche, rang, id: 'fut_jeu.longueur' }, valeur: 0 }],
    );
    return enNotes(tranche, 'IDEA', { ...ecrireLesCoups(kit, i.coups, true), longueur: n }, [...motif, ...longueurs]);
  }
  const l = lireLaPiste(p, tranche);
  if (l === null) return null;
  const i = lois.idee(l.role, graine, l.monde);
  if (!('notes' in i)) return null;
  const { sens, octaves } = marcheDe(i.notes);
  const marche =
    l.role === 'arpege'
      ? [reglerLeMotif(tranche, 'motif.sens', sens), reglerLeMotif(tranche, 'motif.octaves', octaves)]
      : [];
  const { operations, ...reste } = ecrireLaLigne(l, i.notes, { longueur: n, neuve: true });
  // La longueur est déjà dans « motif ».
  const pas = operations.filter((o) => o.op === 'poser_pas');
  return enNotes(tranche, 'IDEA', { ...reste, operations: pas }, [...motif, ...marche]);
}

/**
 * Une variation du motif : quelques notes, ou quelques frappes, changent. « VARY »
 * @param de le premier dé (de 1 à 6) : sur une ligne, il change la moitié d'autant de notes ; sur un kit, une frappe de
 *   plus que lui
 */
export function varier(p: Projet, tranche: number, graine: number, de = des(graine)[0]): PropositionDeNotes | null {
  const kit = lireLeKit(p, tranche);
  if (kit !== null) return enNotes(tranche, 'VARY', ecrireLesCoups(kit, lois.varierLesCoups(kit.coups, graine, de)));
  const l = lireLaPiste(p, tranche);
  if (l === null || l.notes.length === 0) return null;
  const loi = l.hauteur === 'accord' ? lois.varierLeRythme : lois.varier;
  return enNotes(tranche, 'VARY', ecrireLaLigne(l, loi(l.notes, graine, Math.ceil(de / 2), l.monde)));
}

/** DOUBLE : la phrase et sa réponse (« ANSWER ») ; quand le motif ne peut plus doubler, il revient à sa première mesure
 * (« ONE BAR »), et le reste dort au-delà. */
export function doubler(p: Projet, tranche: number): PropositionDeNotes | null {
  const l = lireLaPiste(p, tranche);
  if (l === null) return null;
  if (2 * l.n <= PAS_PAR_MOITIE) return repondre(p, tranche);
  const longueur = Math.min(MESURE / l.parPas, l.n);
  return enNotes(tranche, 'ONE BAR', {
    operations: longueur === l.n ? [] : [reglerLeMotif(tranche, 'motif.longueur', longueur)],
    longueur,
    notes: [],
    ote: l.notes.flatMap((q) => (q.p >= longueur ? [q.p] : [])),
  });
}

// --- La forme d'une ligne ----------------------------------------------------------------------------------------

/** Ce qu'est la ligne : sa forme, ses sauts, combien de notes, combien d'air. null : un kit, ou pas de piste. */
export function lireLigne(p: Projet, tranche: number): Lecture | null {
  const l = lireLaPiste(p, tranche);
  return l === null ? null : lois.lireLigne(l.notes, l.n);
}

/** Lui donner une forme, d'après son rang dans FORMES : le rythme reste. « ARCH », « RISE », « FALL », « WAVE » */
export function former(p: Projet, tranche: number, forme: number): PropositionDeNotes | null {
  const l = ligneChantee(p, tranche);
  const mot = lois.FORMES[forme];
  if (l === null || mot === undefined) return null;
  return enNotes(tranche, mot, ecrireLaLigne(l, lois.former(l.notes, l.n, forme, l.monde)));
}

const plusOuMoins = (apres: number, avant: number, plus: string, moins: string): string =>
  apres >= avant ? plus : moins;

/** Des sauts plus grands ou plus petits, de 0 à 100. « WIDER », « CLOSER » */
export function etirer(p: Projet, tranche: number, sauts: number): PropositionDeNotes | null {
  const l = ligneChantee(p, tranche);
  if (l === null) return null;
  const mot = plusOuMoins(sauts, lois.lireLigne(l.notes, l.n).sauts, 'WIDER', 'CLOSER');
  return enNotes(tranche, mot, ecrireLaLigne(l, lois.etirer(l.notes, sauts, l.monde)));
}

/** Tant de notes, de une à une par pas. « MORE NOTES », « FEWER NOTES » */
export function peupler(p: Projet, tranche: number, combien: number): PropositionDeNotes | null {
  const l = lireLaPiste(p, tranche);
  if (l === null) return null;
  const mot = plusOuMoins(combien, l.notes.length, 'MORE NOTES', 'FEWER NOTES');
  return enNotes(tranche, mot, ecrireLaLigne(l, lois.peupler(l.notes, l.n, combien, l.monde)));
}

/** Tant d'air entre les notes, de 0 à 100. « MORE SPACE », « LESS SPACE » */
export function aerer(p: Projet, tranche: number, espace: number): PropositionDeNotes | null {
  const l = lireLaPiste(p, tranche);
  if (l === null || l.notes.length === 0) return null;
  const mot = plusOuMoins(espace, lois.lireLigne(l.notes, l.n).espace, 'MORE SPACE', 'LESS SPACE');
  return enNotes(tranche, mot, ecrireLaLigne(l, lois.aerer(l.notes, l.n, espace)));
}

// --- Les accords -------------------------------------------------------------------------------------------------

/** Un accord, son nom, et de combien il est loin de la tonique, de 0 à 1. */
export interface AccordTendu extends Accord {
  readonly nom: string;
  readonly tension: number;
}
export interface PropositionDAccord extends Proposition {
  /** Sa place dans la progression. */
  readonly rang: number;
  readonly accord: AccordTendu;
}

const [FONDAMENTALE, QUALITE, DUREE] = ['accord.fondamentale', 'accord.qualite', 'accord.duree'] as const;

const tendu = (p: Projet, a: Accord): AccordTendu => ({
  ...a,
  nom: nomDeLAccord(a.fondamentale, a.qualite),
  tension: accords.tension(gammeDuMorceau(p), a),
});

/** Les accords d'une suite, celle du morceau d'office, dans l'ordre, et leur tension : ce que tire l'arc. */
export function lesAccords(p: Projet, suite = 0): readonly AccordTendu[] {
  return accordsDeLaSuite(p, suite).map((a) =>
    tendu(p, {
      fondamentale: valeurParmi(a, reglage(FONDAMENTALE)),
      qualite: valeurParmi(a, reglage(QUALITE)),
    }),
  );
}

/** Cette suite joue-t-elle des accords de quatre notes ? Ceux qu'on lui propose les suivent. */
const aimeLesRiches = (p: Projet, suite = 0): boolean =>
  valeurDe(p, auMorceau('morceau.septiemes')) !== 0 ||
  lesAccords(p, suite).filter((a) => (INTERVALLES[a.qualite]?.length ?? 0) > 3).length >
    lesAccords(p, suite).length / 2;

/** Ceux de sa tonalité, et la vraie dominante. */
export const accordsDuTon = (p: Projet): readonly AccordTendu[] =>
  accords.accordsDeLaGamme(gammeDuMorceau(p), aimeLesRiches(p)).map((a) => tendu(p, a));

/** Celui de la tonalité dont la tension est la plus proche : la corde qu'on tire. */
export const accordALaTension = (p: Projet, voulue: number): AccordTendu | null =>
  accordsDuTon(p).reduce<AccordTendu | null>(
    (m, a) => (m === null || Math.abs(a.tension - voulue) < Math.abs(m.tension - voulue) ? a : m),
    null,
  );

/** Mettre cet accord à cette place : son renversement, son octave et sa durée restent. */
export const poserLAccord = (rang: number, { fondamentale, qualite }: Accord): Operation => ({
  op: 'ensemble',
  nom: 'accord',
  operations: [
    { op: 'regler', adresse: auMorceau(FONDAMENTALE, rang), valeur: fondamentale },
    { op: 'regler', adresse: auMorceau(QUALITE, rang), valeur: qualite },
  ],
});

/** Ce que chante la mélodie pendant que joue l'accord de ce rang : la première piste de mélodie, sinon la première qui
 * écrit ses notes. Les autres suivent les accords : elles vont sous n'importe lequel. */
function chantePendant(p: Projet, rang: number): readonly Chantee[] {
  const lignes = lesPistes(p)
    .flatMap(({ tranche }) => lireLaPiste(p, tranche) ?? [])
    .filter((x) => x.hauteur === 'note' && x.notes.length > 0);
  const l = lignes.find((x) => x.role === 'melodie') ?? lignes[0];
  if (l === undefined) return [];
  const suite = suiteDuRang(rang);
  const k0 = rang - rangDAccord(suite, 0);
  const durees = accordsDeLaSuite(p, suite).map((a) => valeurParmi(a, reglage(DUREE)) * NOIRE);
  const debut = durees.slice(0, k0).reduce((s, x) => s + x, 0);
  const fin = debut + (durees[k0] ?? 0);
  const parRang = new Map(l.notes.map((q) => [q.p, q]));
  const chantees: Chantee[] = [];
  for (let k = Math.ceil(debut / l.parPas); k * l.parPas < fin; k++) {
    const q = parRang.get(k % l.n);
    if (q !== undefined) chantees.push({ c: mod(noteEntendue(l, q.p) - l.gamme.tonique, 12), l: q.l });
  }
  return chantees;
}

/** L'accord qui irait mieux à cette place (son rang entier), entre ceux de sa suite et sous ce que joue la mélodie. Son mot est
 * son nom : « C#7 » */
export function accordQuiIraitMieux(p: Projet, rang: number): PropositionDAccord | null {
  const suite = suiteDuRang(rang);
  const [siens, k] = [lesAccords(p, suite), rang - rangDAccord(suite, 0)];
  if (siens[k] === undefined) return null;
  const a = accords.mieux(gammeDuMorceau(p), siens, k, chantePendant(p, rang), { riches: aimeLesRiches(p, suite) });
  if (a === null) return null;
  const accord = tendu(p, a);
  return { mot: accord.nom, rang, accord, operation: poserLAccord(rang, a) };
}

// --- Les parties -------------------------------------------------------------------------------------------------

export interface PropositionDeScene extends Proposition {
  /** Où elle irait : juste après la dernière. */
  readonly rang: number;
  readonly partie: NomDePartie;
  /** Son cycle. */
  readonly mesures: number;
  /** Les tranches des pistes qu'elle ferait jouer, dans l'ordre des places. */
  readonly pistes: readonly number[];
}

/** Une piste, et le réglage par lequel une scène la fait jouer. */
interface Joueuse {
  readonly tranche: number;
  readonly id: NonNullable<ReturnType<typeof reglageDeScene>>;
  readonly role: Sorte;
}
const lesJoueuses = (p: Projet): readonly Joueuse[] =>
  lesPistes(p).flatMap(({ tranche }) => {
    const [id, sorte] = [reglageDeScene(tranche), sorteDe(p, tranche)];
    return id === null || sorte === null ? [] : [{ tranche, id, role: lireLaPiste(p, tranche)?.role ?? sorte }];
  });

const nombreDeScenes = (p: Projet): number => valeurDe(p, auMorceau('morceau.nb_scenes'));

/** Les tranches des pistes que cette scène fait jouer, dans l'ordre des places : sa pile. */
export const quiJoueDans = (p: Projet, scene: number): readonly number[] =>
  scene < 0 || scene >= nombreDeScenes(p)
    ? []
    : lesJoueuses(p).flatMap(({ tranche, id }) => (valeurDe(p, auMorceau(id, scene)) === 0 ? [] : [tranche]));

/** Ce qu'est chaque scène du morceau. Son énergie est la part de ses pistes qui jouent, de 0 à 100. */
export function lesParties(p: Projet): readonly Partie[] {
  const total = Math.max(lesJoueuses(p).length, 1);
  return parties.lesParties(
    Array.from({ length: nombreDeScenes(p) }, (_, i) => ({
      nom: p.morceau.scenes[i]?.nom ?? '',
      energie: (100 * quiJoueDans(p, i).length) / total,
    })),
  );
}

/** La partie qui vient après celles qu'on a : une scène de plus. « BREAK », « PEAK »… null : le morceau finit là, il a
 * ses huit scènes, ou il n'a pas de piste. */
export function partieSuivante(p: Projet): PropositionDeScene | null {
  const rang = nombreDeScenes(p);
  const joueuses = lesJoueuses(p);
  if (rang >= NOMBRES.scenes || joueuses.length === 0) return null;
  const suite = parties.partieSuivante(lesParties(p));
  if (suite === null) return null;
  const { nom, mesures } = suite;
  const jouent = parties.quiJoue(
    suite,
    joueuses.map((x) => x.role),
  );
  const reglages = {
    'scene.cycle': mesures,
    ...Object.fromEntries(joueuses.flatMap(({ id }, i) => (jouent[i] === true ? [] : [[id, 0]]))),
  };
  const scene = { nom: nom.charAt(0) + nom.slice(1).toLowerCase(), reglages };
  return {
    mot: nom,
    rang,
    partie: nom,
    mesures,
    pistes: joueuses.flatMap(({ tranche }, i) => (jouent[i] === true ? [tranche] : [])),
    operation: { op: 'inserer_scene', rang, scene },
  };
}

/** Faire jouer tant de pistes dans cette scène, dans l'ordre que dit l'oreille : la pile qu'on tire. Les autres ne
 * changent pas : elle en ajoute, ou elle en ôte. null : c'est déjà ainsi. */
export function empiler(p: Projet, scene: number, combien: number): Operation | null {
  const partie = lesParties(p)[scene];
  if (partie === undefined) return null;
  const joueuses = lesJoueuses(p);
  const jouent = new Set(quiJoueDans(p, scene));
  const ordre = parties
    .ordreDesPistes(
      partie.nom,
      joueuses.map((x) => x.role),
    )
    .flatMap((i) => joueuses[i] ?? []);
  const manque = combien - jouent.size;
  const changent =
    manque > 0
      ? ordre.filter((x) => !jouent.has(x.tranche)).slice(0, manque)
      : ordre
          .filter((x) => jouent.has(x.tranche))
          .reverse()
          .slice(0, -manque);
  if (changent.length === 0) return null;
  return {
    op: 'ensemble',
    nom: 'scene',
    operations: changent.map(({ id }) => ({
      op: 'regler',
      adresse: auMorceau(id, scene),
      valeur: manque > 0 ? 1 : 0,
    })),
  };
}
