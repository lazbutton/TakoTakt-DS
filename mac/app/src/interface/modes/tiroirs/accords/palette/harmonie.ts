// L'harmonie, sans écran : les accords que la tonalité propose, et ceux qu'elle emprunte ; ce que devient un accord
// quand on change ses notes ; celui qui le suit bien ; ses notes sur un petit clavier. Des fonctions pures.
//
// Un accord est toujours ce que dit le registre : accord.fondamentale (0 à 11, C à B) et accord.qualite (21). Ses
// notes et son nom sont ceux d'etat/accords.ts, son degré celui de ecrans/morceau/gamme.ts : la boucle dit donc les mêmes.
import { reglage } from '../../../../../gen/registre';
import { valeurParmi, type Projet, type Reglages } from '../../../../../modele';
import { nomDeLAccord, notesDe } from '../../../../etat/accords';
import { degreDe, GAMMES, gammeDe, type Gamme } from '../../../../ecrans/morceau/gamme';

export const FONDAMENTALES: readonly string[] = reglage('accord.fondamentale').choix;
const MODES = reglage('morceau.mode').choix;
const NOMS_DES_QUALITES = reglage('accord.qualite').choix;

const rang = (nom: string): number => {
  const r = NOMS_DES_QUALITES.indexOf(nom);
  if (r < 0) throw new Error(`qualité inconnue : ${nom}`);
  return r;
};
const mod12 = (n: number): number => ((n % 12) + 12) % 12;

// --- Les qualités ----------------------------------------------------------------------------------

/** Combien de notes : ce que règle « Notes » (3, 7e, 9e, sus). */
export const TROIS = 0;
export const SEPTIEME = 1;
export const NEUVIEME = 2;
export const SUSPENDU = 3;
export type Notes = typeof TROIS | typeof SEPTIEME | typeof NEUVIEME | typeof SUSPENDU;
export const CHOIX_DE_NOTES: readonly Notes[] = [TROIS, SEPTIEME, NEUVIEME, SUSPENDU];

/** Les qualités de chaque choix. Celles qui n'y sont pas (6, m6, 5) ne sont d'aucun. */
const PAR_NOTES: readonly (readonly number[])[] = [
  ['maj', 'm', 'dim', 'aug'],
  ['7', 'maj7', 'm7', 'm7b5', 'dim7', 'mMaj7', '7b9', '7#9', '7alt'],
  ['9', 'maj9', 'm9', 'add9', 'madd9', 'mMaj9', '69', 'm69', 'm11', '13', 'maj7#11'],
  ['sus4', 'sus2', '7sus4', '13sus'],
].map((noms) => noms.map(rang));

/** Celles qu'on trouve en empilant les notes d'une gamme, de la plus attendue à la moins. */
const EMPILEES: readonly (readonly number[])[] = [
  ['maj', 'm', 'dim', 'aug'],
  ['7', 'maj7', 'm7', 'm7b5', 'dim7', 'mMaj7'],
  ['9', 'maj9', 'm9'],
  ['sus4', 'sus2'],
].map((noms) => noms.map(rang));

/** Hors des deux gammes, chacun garde sa famille : les mêmes notes, une de plus ou une de moins. */
const HORS_GAMME: readonly { readonly de: readonly number[]; readonly vers: readonly (number | null)[] }[] = [
  { de: ['m', 'm7', 'm6', 'madd9', 'm9', 'mMaj7', 'm11', 'mMaj9', 'm69'], vers: ['m', 'm7', 'm9', 'sus4'] },
  { de: ['7', '9', '7sus4', '13', '13sus', '7b9', '7#9', '7alt'], vers: ['maj', '7', '9', '7sus4'] },
  { de: ['dim', 'dim7', 'm7b5'], vers: ['dim', 'm7b5', null, null] },
  { de: ['aug'], vers: ['aug', null, null, null] },
  {
    de: ['maj', 'maj7', '6', 'add9', 'maj9', 'sus2', 'sus4', '5', 'maj7#11', '69'],
    vers: ['maj', 'maj7', 'maj9', 'sus4'],
  },
].map(({ de, vers }) => ({ de: de.map(rang), vers: vers.map((n) => (n === null ? null : rang(n))) }));

/** Les rangées de « Tous les accords » : les majeurs, les mineurs, les autres, puis les grands. */
export const TOUTES_LES_QUALITES: readonly (readonly number[])[] = [
  ['maj', 'maj7', '7', '6', 'add9', 'maj9', '9'],
  ['m', 'm7', 'm6', 'madd9', 'm9', 'mMaj7', 'm7b5'],
  ['sus2', 'sus4', '7sus4', 'dim', 'dim7', 'aug', '5'],
  ['m11', '13', '13sus', '7b9', '7#9', '7alt', 'maj7#11', 'mMaj9', '69', 'm69'],
].map((noms) => noms.map(rang));

/** Les demi-tons d'une qualité depuis sa fondamentale : [0, 3, 7, 10]. */
export const intervallesDe = (qualite: number): number[] => {
  const n = notesDe({ 'accord.qualite': qualite });
  return n.map((x) => x - (n[0] ?? 0));
};

/** Le choix de « Notes » où tombe une qualité ; null : aucun (6, m6, 5). */
export const notesDeLaQualite = (qualite: number): Notes | null =>
  CHOIX_DE_NOTES.find((n) => PAR_NOTES[n]?.includes(qualite)) ?? null;

/** L'accord nu sous une qualité : sa tierce et sa quinte. Bm, Bm7 et Bm9 ont le même. */
const nue = (qualite: number): string =>
  intervallesDe(qualite)
    .filter((i) => i > 0 && i < 9)
    .join();

// --- La gamme --------------------------------------------------------------------------------------

/** Toutes les notes de cet accord sont-elles dans la gamme ? */
export const dansLaGamme = (g: Gamme, fondamentale: number, qualite: number): boolean =>
  intervallesDe(qualite).every((i) => g.demiTons.includes(mod12(fondamentale + i - g.tonique)));

const [MAJEUR, MINEUR] = [0, 1];
/** Le mode parallèle : la même tonique, l'autre tierce. Le mineur pour un mode majeur, le majeur pour un mineur. */
export function parallele(g: Gamme): Gamme {
  const mode = g.demiTons.includes(4) ? MINEUR : MAJEUR;
  return { tonique: g.tonique, mode, demiTons: GAMMES[mode] ?? [] };
}
/** Le parallèle est-il plus sombre que la gamme ? */
export const plusSombre = (g: Gamme): boolean => parallele(g).mode === MINEUR;

/** « B majeur ». */
export const nomDeLaGamme = (g: Gamme): string =>
  `${FONDAMENTALES[g.tonique] ?? ''} ${(MODES[g.mode] ?? '').toLowerCase()}`;

// --- Les accords proposés ---------------------------------------------------------------------------

export interface AccordPropose {
  /** Ce qu'il vaut au registre. */
  readonly fondamentale: number;
  readonly qualite: number;
  /** « Bm7 ». */
  readonly nom: string;
  /** « i » : celui que dit la boucle. */
  readonly degre: string;
  /** « B D F# A », de la fondamentale à la dernière. */
  readonly notes: string;
}

const ecrireLesNotes = (notes: readonly number[]): string =>
  [...new Set(notes.map(mod12))].map((n) => FONDAMENTALES[n] ?? '').join(' ');

export const reglagesDe = (fondamentale: number, qualite: number): Reglages => ({
  'accord.fondamentale': fondamentale,
  'accord.qualite': qualite,
});

export function proposer(tonique: number, fondamentale: number, qualite: number): AccordPropose {
  const nu = reglagesDe(fondamentale, qualite);
  return {
    fondamentale,
    qualite,
    nom: nomDeLAccord(nu),
    degre: degreDe(tonique, nu),
    notes: ecrireLesNotes(notesDe(nu)),
  };
}

/** Sur cette note de la gamme, la qualité qui a autant de notes, toutes de la gamme ; null : il n'y en a pas. */
const empiler = (g: Gamme, fondamentale: number, notes: Notes): number | null =>
  EMPILEES[notes]?.find((q) => dansLaGamme(g, fondamentale, q)) ?? null;

/**
 * Les sept accords d'une gamme, du premier au septième degré. Là où elle n'a pas l'accord demandé (la neuvième du
 * troisième degré en majeur), il a une note de moins : tout ce qui est proposé reste dans la gamme.
 */
export function accordsDe(g: Gamme, notes: Notes): AccordPropose[] {
  const essais: readonly Notes[] =
    notes === SUSPENDU ? [SUSPENDU, TROIS] : notes === NEUVIEME ? [NEUVIEME, SEPTIEME, TROIS] : [notes, TROIS];
  return g.demiTons.flatMap((d) => {
    const fondamentale = mod12(g.tonique + d);
    for (const n of essais) {
      const q = empiler(g, fondamentale, n);
      if (q !== null) return [proposer(g.tonique, fondamentale, q)];
    }
    return [];
  });
}

/** Ceux du mode parallèle que la gamme n'a pas : un accord des deux gammes ne s'emprunte pas. */
export const empruntes = (g: Gamme, notes: Notes): AccordPropose[] =>
  accordsDe(parallele(g), notes).filter((a) => !dansLaGamme(g, a.fondamentale, a.qualite));

const fondamentaleDe = (a: Reglages): number => valeurParmi(a, reglage('accord.fondamentale'));
const qualiteDe = (a: Reglages): number => valeurParmi(a, reglage('accord.qualite'));

/** Cet accord est exactement celui-là (sa couleur, renversement et octave, mise à part). */
export const estLui = (p: AccordPropose, a: Reglages): boolean =>
  p.fondamentale === fondamentaleDe(a) && p.qualite === qualiteDe(a);

/** Le même accord, avec plus ou moins de notes : D, Dmaj7 et D6. */
export const estDeLui = (p: AccordPropose, a: Reglages): boolean =>
  p.fondamentale === fondamentaleDe(a) && nue(p.qualite) === nue(qualiteDe(a));

/**
 * La qualité que prend un accord quand on lui donne ces notes : celle de sa gamme (la tonalité, sinon son parallèle),
 * sinon celle de sa famille. null : il n'y en a pas de juste.
 */
export function avecCesNotes(g: Gamme, accord: Reglages, notes: Notes): number | null {
  const [f, q] = [fondamentaleDe(accord), qualiteDe(accord)];
  if (notesDeLaQualite(q) === notes) return q;
  const sienne = [g, parallele(g)].find((x) => dansLaGamme(x, f, q));
  if (sienne !== undefined) return empiler(sienne, f, notes);
  return HORS_GAMME.find((x) => x.de.includes(q))?.vers[notes] ?? null;
}

/** Le degré (de 0 à 6) qui suit bien chacun des sept : depuis le premier, I V vi IV, puis V. */
const SUITE = [4, 4, 5, 4, 5, 3, 0];
/** L'accord que « + Accord » ajoute après celui-ci : dans la tonalité, avec autant de notes. */
export function suivant(g: Gamme, dernier: Reglages): AccordPropose {
  const f = fondamentaleDe(dernier);
  const degre = dansLaGamme(g, f, qualiteDe(dernier)) ? g.demiTons.indexOf(mod12(f - g.tonique)) : -1;
  const accords = accordsDe(g, notesProposees(dernier));
  return accords[SUITE[degre] ?? 0] ?? proposer(g.tonique, g.tonique, 0);
}

/** Les notes que la palette donne à ses accords : autant que l'accord choisi ; 6, m6 et 5 comptent pour une 7e. */
export const notesProposees = (choisi: Reglages): Notes => notesDeLaQualite(qualiteDe(choisi)) ?? SEPTIEME;

/** Tout ce que la palette montre pour cet accord choisi. */
export interface Palette {
  readonly gamme: Gamme;
  readonly tonalite: readonly AccordPropose[];
  readonly empruntes: readonly AccordPropose[];
}
export function paletteDe(p: Projet, choisi: Reglages): Palette {
  const gamme = gammeDe(p);
  const notes = notesProposees(choisi);
  return { gamme, tonalite: accordsDe(gamme, notes), empruntes: empruntes(gamme, notes) };
}

/** Les notes telles qu'elles sonnent, de la plus grave à la plus aiguë, chacune une fois : « D F# A B ». */
export const notesQuiSonnent = (accord: Reglages): string => ecrireLesNotes(notesDe(accord));

// --- Le petit clavier -------------------------------------------------------------------------------

const BLANCHES = [0, 2, 4, 5, 7, 9, 11];
const estBlanche = (note: number): boolean => BLANCHES.includes(mod12(note));
/** Les blanches du petit clavier : un peu plus de deux octaves. */
export const NB_BLANCHES = 17;

/** Les blanches depuis celle-ci, et les noires entre elles (par la blanche qui les précède). */
export function touchesDepuis(premiere: number): { blanches: number[]; noires: { note: number; apres: number }[] } {
  const blanches: number[] = [];
  for (let n = premiere; blanches.length < NB_BLANCHES; n++) if (estBlanche(n)) blanches.push(n);
  const noires = blanches.slice(0, -1).flatMap((n, apres) => (estBlanche(n + 1) ? [] : [{ note: n + 1, apres }]));
  return { blanches, noires };
}

/**
 * La première blanche du petit clavier : la tonique à l'octave de l'accord sans octave, ou à l'octave la plus proche
 * d'où toutes ses notes se voient. L'accord y monte donc quand on le monte, tant qu'il y tient.
 */
export function premiereTouche(tonique: number, notes: readonly number[]): number {
  const depart = estBlanche(tonique) ? 60 + tonique : 59 + tonique;
  const [bas, haut] = [Math.min(...notes), Math.max(...notes)];
  const tient = (premiere: number): boolean =>
    bas >= premiere && haut <= (touchesDepuis(premiere).blanches.at(-1) ?? 0);
  for (const octaves of [0, -1, 1, -2, 2, -3, 3, -4, 4]) if (tient(depart + 12 * octaves)) return depart + 12 * octaves;
  // Les grands accords (une treizième) ne tiennent pas toujours depuis une tonique : depuis la blanche sous le bas.
  const sous = estBlanche(bas) ? bas : bas - 1;
  if (tient(sous)) return sous;
  // Trop large pour le clavier : on voit au moins le bas.
  return depart + 12 * Math.floor((bas - depart) / 12);
}
