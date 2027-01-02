// La suite d'accords, sans écran : les sept degrés et ce qu'ils poseraient, les cinq couleurs, ce qui viendrait bien, la
// tonalité qu'on change. Un accord est ce que dit le registre (accord.fondamentale, accord.qualite) ; l'harmonie est celle de
// la palette du Mac (modes/tiroirs/accords/palette/harmonie.ts), les propositions celles de l'oreille.
import { NOMBRES, reglage } from '../../../gen/registre';
import {
  accordsDeLaSuite,
  auMorceau,
  lesPistes,
  nombreDeLaSuite,
  oreille,
  rangDAccord,
  sorteDe,
  suiteDuRang,
  suitesEcrites,
  valeurDe,
  valeurParmi,
  type Operation,
  type Projet,
  type Reglages,
} from '../../../modele';
import { nomDeLAccord } from '../../etat/accords';
import { echelon, GAMMES, gammeDe, noteDeLEchelon, type Gamme } from '../../ecrans/morceau/gamme';
import { avec, versCela } from '../../ecrans/pas/motifs';
import { accordsDe, avecCesNotes, suivant } from '../../modes/tiroirs/accords/palette/harmonie';

const [FOND, QUALITE] = ['accord.fondamentale', 'accord.qualite'] as const;
const QUALITES = reglage(QUALITE).choix;
const rangDe = (nom: string): number => {
  const r = QUALITES.indexOf(nom);
  if (r < 0) throw new Error(`qualité inconnue : ${nom}`);
  return r;
};
const mod12 = (n: number): number => ((n % 12) + 12) % 12;
const regler = (rang: number, id: typeof FOND | typeof QUALITE, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});
const ensemble = (operations: readonly Operation[]): Operation => ({ op: 'ensemble', nom: 'accord', operations });

/** Combien en a une suite ; celle du morceau d'office. Partout ici, un rang est l'adresse entière (modele/suites.ts). */
export const nombreDAccords = (p: Projet, suite = 0): number => valeurDe(p, auMorceau(nombreDeLaSuite(suite)));
export const ACCORDS_MAX = NOMBRES.accords;
export const lAccord = (p: Projet, rang: number): Reglages => p.morceau.accords[rang] ?? {};
export const fondamentaleDe = (a: Reglages): number => valeurParmi(a, reglage(FOND));
export const qualiteDe = (a: Reglages): number => valeurParmi(a, reglage(QUALITE));
export const tempsDe = (a: Reglages): number => valeurParmi(a, reglage('accord.duree'));
/** Son nom, sans la basse d'un renversement : INVERT la dit. */
export const nomDe = (fondamentale: number, qualite: number): string =>
  nomDeLAccord({ [FOND]: fondamentale, [QUALITE]: qualite });

// --- Les couleurs ---------------------------------------------------------------------------------------

/** Les trente et une qualités de l'app sous cinq mots ; dans chacun, retoucher le mot passe à la suivante. */
export const COULEURS: readonly (readonly number[])[] = [
  ['maj', 'm', 'dim', 'aug'],
  ['7', 'maj7', 'm7', 'm7b5', 'dim7', 'mMaj7', '6', 'm6', '7b9', '7#9', '7alt'],
  ['9', 'maj9', 'm9', 'add9', 'madd9', 'mMaj9', '69', 'm69', 'm11', '13', 'maj7#11'],
  ['sus4', 'sus2', '7sus4', '13sus'],
  ['5'],
].map((noms) => noms.map(rangDe));
const VIDE = 4;
export const couleurDe = (qualite: number): number =>
  Math.max(
    COULEURS.findIndex((l) => l.includes(qualite)),
    0,
  );
/** La qualité que prend cet accord dans cette couleur : celle de la gamme. Il l'a déjà : la suivante de la même. */
export function enCouleur(p: Projet, a: Reglages, couleur: number): number {
  const siennes = COULEURS[couleur] ?? [];
  const q = qualiteDe(a);
  if (couleurDe(q) === couleur) return siennes[(siennes.indexOf(q) + 1) % siennes.length] ?? q;
  if (couleur === VIDE) return siennes[0] ?? q;
  return avecCesNotes(gammeDe(p), a, couleur as 0 | 1 | 2 | 3) ?? siennes[0] ?? q;
}

// --- Les degrés -----------------------------------------------------------------------------------------

export interface Degre {
  /** Son accord nu : « F#m ». */
  readonly nom: string;
  readonly fondamentale: number;
  /** Celle qu'il prendrait, avec la couleur de l'accord qu'on règle. */
  readonly qualite: number;
}
export function lesDegres(p: Projet, couleur: number): readonly Degre[] {
  const g = gammeDe(p);
  const [nus, siens] = [accordsDe(g, 0), couleur === VIDE ? [] : accordsDe(g, couleur as 0 | 1 | 2 | 3)];
  return g.demiTons.map((d) => {
    const fondamentale = mod12(g.tonique + d);
    const nu = nus.find((x) => x.fondamentale === fondamentale)?.qualite ?? 0;
    const sien = siens.find((x) => x.fondamentale === fondamentale)?.qualite ?? nu;
    return {
      nom: nomDe(fondamentale, nu),
      fondamentale,
      qualite: couleur === VIDE ? (COULEURS[VIDE]?.[0] ?? sien) : sien,
    };
  });
}
/** Le degré d'un accord, de 0 à 6 ; −1 : sa fondamentale est hors de la gamme. */
export const degreDe = (p: Projet, a: Reglages): number => {
  const g = gammeDe(p);
  return g.demiTons.indexOf(mod12(fondamentaleDe(a) - g.tonique));
};
export const poser = (rang: number, fondamentale: number, qualite: number): Operation =>
  ensemble([regler(rang, FOND, fondamentale), regler(rang, QUALITE, qualite)]);

// --- Ce qui viendrait bien ------------------------------------------------------------------------------

/** Autant qu'on en montre. */
export const SUITES = 3;
const gardees = new WeakMap<Projet, Map<number, readonly number[]>>();
/**
 * Les degrés qui iraient bien à cette place, entre l'accord d'avant et celui d'après, sous ce que chante la mélodie ; sans
 * celui qui y est. L'oreille dit d'un accord s'il y en a un nettement meilleur : ceux-là sont ceux à qui elle n'en trouve
 * pas. Quand elle en veut un que la gamme n'a pas (la vraie dominante), c'est son degré.
 */
export function quiIraient(p: Projet, rang: number): readonly number[] {
  if (nombreDAccords(p, suiteDuRang(rang)) < 2) return [];
  const deja = gardees.get(p) ?? new Map<number, readonly number[]>();
  gardees.set(p, deja);
  const la = deja.get(rang);
  if (la !== undefined) return la;
  const ici = degreDe(p, lAccord(p, rang));
  const essayer = (d: Degre): Projet => ({
    ...p,
    morceau: {
      ...p.morceau,
      accords: p.morceau.accords.map((a, i) =>
        i === rang ? { ...a, [FOND]: d.fondamentale, [QUALITE]: d.qualite } : a,
      ),
    },
  });
  const degres = lesDegres(p, 0);
  // Un accord redit celui d'à côté : l'oreille n'en veut jamais, elle en trouve donc toujours un meilleur.
  const bons = degres.flatMap((d, i) =>
    i !== ici && oreille.accordQuiIraitMieux(essayer(d), rang) === null ? [i] : [],
  );
  const mieux = oreille.accordQuiIraitMieux(p, rang);
  const sien = mieux === null ? -1 : degreDe(p, { [FOND]: mieux.accord.fondamentale });
  const l = [...(sien >= 0 && sien !== ici ? [sien] : []), ...bons.filter((i) => i !== sien)].slice(0, SUITES);
  deja.set(rang, l);
  return l;
}

/** L'accord que + pose après celui de ce rang : il en a la durée et la couleur. */
export function apres(p: Projet, rang: number): Reglages {
  const a = lAccord(p, rang);
  const { fondamentale, qualite } = suivant(gammeDe(p), a);
  const reste = Object.fromEntries(Object.entries(a).filter(([id]) => id !== 'accord.renversement'));
  return { ...reste, [FOND]: fondamentale, [QUALITE]: qualite };
}

// --- La tonalité ----------------------------------------------------------------------------------------

const TONIQUE = 'morceau.tonique';
const MODE = 'morceau.mode';
/** Tout ce qui est écrit en notes suit : les accords, et les pistes qui écrivent les leurs. La basse, l'arpège et les
 * accords suivent déjà la suite. « note » : ce que devient une note entendue ; « accord » : un accord. */
function changer(
  p: Projet,
  id: typeof TONIQUE | typeof MODE,
  valeur: number,
  note: (n: number) => number,
  accord: (a: Reglages) => { readonly fondamentale: number; readonly qualite: number },
): Operation {
  // Ceux de chaque section : la suite du morceau, et toutes celles où il y a quelque chose d'écrit.
  const accords = suitesEcrites(p).flatMap((suite) =>
    accordsDeLaSuite(p, suite).map((a, k) => {
      const x = accord(a);
      return poser(rangDAccord(suite, k), x.fondamentale, x.qualite);
    }),
  );
  const notes = lesPistes(p).flatMap(({ tranche, piste }): readonly Operation[] => {
    if (sorteDe(p, tranche) !== 'melodie') return [];
    const plus =
      12 * valeurParmi(piste.motif, reglage('motif.octave')) + valeurParmi(piste.motif, reglage('motif.transposition'));
    const vers = piste.pas.map((x) => {
      if (valeurParmi(x.reglages, reglage('pas.actif')) === 0) return x;
      const ecrite = valeurParmi(x.reglages, reglage('pas.note'));
      const la = note(ecrite + plus) - plus;
      return la === ecrite ? x : avec(x, { 'pas.note': Math.min(Math.max(la, 0), 127) });
    });
    const o = versCela(tranche, piste.pas, vers);
    return o === null ? [] : [o];
  });
  return ensemble([{ op: 'regler', adresse: auMorceau(id), valeur }, ...accords, ...notes]);
}
/** KEY : tout le morceau monte ou descend, au plus court. */
export function transposer(p: Projet, tonique: number): Operation {
  const ici = valeurDe(p, auMorceau(TONIQUE));
  // Un triton est aussi loin des deux côtés : celui où va la tonique, pour qu'en revenir rende les mêmes notes.
  const court = ((tonique - ici + 18) % 12) - 6;
  const de = court === -6 && tonique > ici ? 6 : court;
  return changer(
    p,
    TONIQUE,
    tonique,
    (n) => n + de,
    (a) => ({ fondamentale: mod12(fondamentaleDe(a) + de), qualite: qualiteDe(a) }),
  );
}
/** SCALE : chaque note, chaque accord de la gamme garde son degré dans la nouvelle ; ce qui n'en était pas ne bouge pas. */
export function changerDeGamme(p: Projet, mode: number): Operation {
  const avant = gammeDe(p);
  const la: Gamme = { ...avant, mode, demiTons: GAMMES[mode] ?? avant.demiTons };
  return changer(
    p,
    MODE,
    mode,
    (n) => {
      const e = echelon(avant, n);
      return Number.isInteger(e) ? noteDeLEchelon(la, e) : n;
    },
    (a) => {
      const [fondamentale, qualite] = [fondamentaleDe(a), qualiteDe(a)];
      const d = degreDe(p, a);
      const c = couleurDe(qualite);
      const sienne = lesDegres(p, c)[d];
      // Un accord emprunté reste ce qu'il est.
      if (sienne?.qualite !== qualite) return { fondamentale, qualite };
      const vers = lesDegres({ ...p, morceau: { ...p.morceau, reglages: { ...p.morceau.reglages, [MODE]: mode } } }, c)[
        d
      ];
      return vers ?? { fondamentale, qualite };
    },
  );
}

// --- La rangée d'accords --------------------------------------------------------------------------------

/** Autant d'accords qu'un doigt en vise d'un coup. */
export const VUS = 8;
/** Combien s'en voient : huit de front, sept quand le + prend sa place à côté d'eux ; un doigt chacun. */
export const seVoient = (nombre: number): number => (nombre >= VUS && nombre < ACCORDS_MAX ? VUS - 1 : VUS);
/** Le premier qu'on voit : le plus proche de « debut » d'où se voient le choisi et ses deux voisins. */
export function premierVu(nombre: number, choisi: number, debut: number): number {
  const vus = seVoient(nombre);
  if (nombre <= vus) return 0;
  const [bas, haut] = [choisi + 1 - (vus - 1), choisi - 1];
  return Math.min(Math.max(Math.min(Math.max(debut, bas), haut), 0), nombre - vus);
}
/** Leurs largeurs : chacun ce qu'il faut à un doigt, puis selon ce qu'il dure. */
export function largeurs(temps: readonly number[], large: number, doigt: number): readonly number[] {
  const total = temps.reduce((s, x) => s + x, 0);
  const mini = Math.min(doigt, large / Math.max(temps.length, 1));
  const reste = large - mini * temps.length;
  return temps.map((t) => mini + (reste * t) / Math.max(total, 1));
}
