// Les suites d'accords d'un morceau (S823) : seize, A à P, de seize accords au plus. Chaque scène dit la sienne (scene.suite).
// Ici, les règles, sans écran.
//
// UN RANG D'ACCORD EST TOUJOURS L'ADRESSE ENTIÈRE, suite × 16 + place : celle des réglages accord.*, des opérations
// inserer_accord, retirer_accord et deplacer_accord, et de ce que dit le moteur (position.accord).
//
// D'OÙ ELLES SE COMPTENT (Sequenceur::accord_a et pas_de, moteur/src/sequence/). La suite A, celle du morceau, se compte depuis
// son début : une section la prend où elle en est. Les autres commencent avec leur section. Quand les sections repartent
// (morceau.repart), A aussi, et les motifs avec. « placeDeSuite » le dit, pour tous ceux qui lisent un accord ou un pas à sa place.
import { NOMBRES, reglage, type IdReglage } from '../gen/registre';
import { longueurDuFut, longueurDuMotif } from './futs/longueur';
import type { Operation } from './operations';
import { lesPistes } from './pistes';
import {
  auMorceau,
  nombreDeLaSuite,
  valeurDe,
  valeurParmi,
  VIDE,
  type Piste,
  type Projet,
  type Reglages,
} from './projet';
import { lesSections } from './sections';

/** Ce que comptent le séquenceur et l'écran : 24 impulsions par noire. */
export const IMPULSIONS = { noire: 24, mesure: 96 } as const;
/** Ce que dure un pas de chaque division (motif.division). */
const DIVISIONS = [24, 12, 8, 6, 3] as const;
export const impulsionsDUnPas = (piste: Piste): number =>
  DIVISIONS[valeurParmi(piste.motif, reglage('motif.division'))] ?? 6;

const DUREE = reglage('accord.duree');
const regler = (id: IdReglage, rang: number, valeur: number): Operation => ({
  op: 'regler',
  adresse: auMorceau(id, rang),
  valeur,
});

// --- Lire ----------------------------------------------------------------------------------------------------------

/** Celle que joue cette scène, de 0 (A) à 15 (P). */
export const suiteDeLaScene = (p: Projet, scene: number): number => valeurDe(p, auMorceau('scene.suite', scene));
export const suiteDuRang = (rang: number): number => Math.floor(rang / NOMBRES.accords);
export const rangDAccord = (suite: number, k: number): number => suite * NOMBRES.accords + k;
export const nombreDAccords = (p: Projet, suite: number): number => valeurDe(p, auMorceau(nombreDeLaSuite(suite)));
/** Ses accords, dans l'ordre : ceux qui servent. */
export const accordsDeLaSuite = (p: Pick<Projet, 'morceau'>, suite: number): readonly Reglages[] => {
  const { accords, reglages } = p.morceau;
  const de = rangDAccord(suite, 0);
  return accords.slice(de, de + valeurParmi(reglages, reglage(nombreDeLaSuite(suite))));
};
/** Ce que dure son tour, en temps. */
export const tempsDeLaSuite = (p: Pick<Projet, 'morceau'>, suite: number): number =>
  accordsDeLaSuite(p, suite).reduce((n, a) => n + valeurParmi(a, DUREE), 0);

/** Les scènes qui la jouent. */
export const scenesDeLaSuite = (p: Projet, suite: number): readonly number[] =>
  lesSections(p).flatMap(({ rang }) => (suiteDeLaScene(p, rang) === suite ? [rang] : []));

/** D'où se comptent les accords et les motifs, en impulsions depuis le début du morceau. */
export interface PlaceDeSuite {
  readonly suite: number;
  /** Où a commencé la suite. */
  readonly depuis: number;
  /** Où ont commencé les motifs. */
  readonly motifs: number;
}
/** Là où joue cette scène, partie à cette mesure. */
export function placeDeSuite(p: Projet, scene: number, mesure: number): PlaceDeSuite {
  const suite = suiteDeLaScene(p, scene);
  const repart = valeurDe(p, auMorceau('morceau.repart')) !== 0;
  const la = mesure * IMPULSIONS.mesure;
  return { suite, depuis: suite !== 0 || repart ? la : 0, motifs: repart ? la : 0 };
}

// --- Écrire --------------------------------------------------------------------------------------------------------

/** Ce qu'une suite à part lui donnerait : ses accords tels qu'on les y entend, et d'où vient chacun (son rang d'avant). La
 * suite A peut en être à son milieu quand la section commence : la copie commence donc là, et l'accord qu'elle coupe se
 * partage entre le début et la fin. */
export function accordsEntendus(
  p: Projet,
  scene: number,
): readonly { readonly rang: number; readonly accord: Reglages }[] {
  const { suite, depuis } = placeDeSuite(p, scene, lesSections(p)[scene]?.debut ?? 0);
  const siens = accordsDeLaSuite(p, suite).map((accord, k) => ({ rang: rangDAccord(suite, k), accord }));
  const debut = (lesSections(p)[scene]?.debut ?? 0) * IMPULSIONS.mesure - depuis;
  let reste = (debut / IMPULSIONS.noire) % Math.max(tempsDeLaSuite(p, suite), 1);
  const k = siens.findIndex(({ accord }) => {
    const d = valeurParmi(accord, DUREE);
    if (reste < d) return true;
    reste -= d;
    return false;
  });
  const coupe = siens[k];
  if (coupe === undefined) return siens;
  const tour = [...siens.slice(k), ...siens.slice(0, k)];
  // (Seize accords déjà, et il faudrait en couper un : il reste entier.)
  if (reste === 0 || siens.length >= NOMBRES.accords) return tour;
  const dure = (temps: number): (typeof siens)[number] => ({
    ...coupe,
    accord: { ...coupe.accord, [DUREE.id]: temps },
  });
  return [dure(valeurParmi(coupe.accord, DUREE) - reste), ...tour.slice(1), dure(reste)];
}

/** Une suite que personne ne joue : la première jamais écrite, sinon la première qu'aucune scène ne joue plus ; A en dernier,
 * elle est au morceau. */
function suiteLibre(p: Projet): number | null {
  const jouees = new Set(lesSections(p).map(({ rang }) => suiteDeLaScene(p, rang)));
  const libres = [...Array.from({ length: NOMBRES.suites - 1 }, (_, i) => i + 1), 0].filter((s) => !jouees.has(s));
  const vide = (s: number): boolean =>
    p.morceau.accords.slice(rangDAccord(s, 0), rangDAccord(s + 1, 0)).every((a) => Object.keys(a).length === 0);
  return libres.find((s) => s !== 0 && vide(s)) ?? libres[0] ?? null;
}

/** Les sections repartent désormais de leur premier pas (morceau.repart). null : elles le font déjà ; ou bien cela changerait ce
 * que joue une section d'un morceau d'avant, parce qu'elle prend un motif ou la suite A en son milieu, et le morceau garde alors
 * sa façon de compter. « sauf » : une section qui vient de prendre sa suite, dont les accords commencent déjà avec elle. */
export function faireRepartir(p: Projet, sauf: number | null = null): Operation | null {
  if (valeurDe(p, auMorceau('morceau.repart')) !== 0) return null;
  const pistes = lesPistes(p);
  // (Une boucle imprimée a la longueur de tout ce qu'elle écoute : on n'en juge pas ici.)
  if (pistes.some(({ piste }) => piste.imprime !== undefined) && lesSections(p).length > 1) return null;
  const motifs = pistes.flatMap(({ piste }) => {
    const longueurs = [longueurDuMotif(piste), ...piste.futs.map((_, f) => longueurDuFut(piste, f))];
    return longueurs.map((n) => n * impulsionsDUnPas(piste));
  });
  const justes = lesSections(p).every(({ rang, debut }) => {
    const accords = rang !== sauf && suiteDeLaScene(p, rang) === 0 ? [tempsDeLaSuite(p, 0) * IMPULSIONS.noire] : [];
    return [...motifs, ...accords].every((tour) => (debut * IMPULSIONS.mesure) % tour === 0);
  });
  return justes ? regler('morceau.repart', 0, 1) : null;
}

/** Cette scène a ses accords à elle : une copie de ceux qu'elle joue, que plus personne ne change avec elle. Rien de ce qu'on
 * entend ne change. Le rang de chaque accord y est neuf : « accordsEntendus » dit d'où il vient. null : elle est déjà seule. */
export function detacher(p: Projet, scene: number): Operation | null {
  if (!scenesDeLaSuite(p, suiteDeLaScene(p, scene)).some((s) => s !== scene)) return null;
  const suite = suiteLibre(p);
  if (suite === null || lesSections(p)[scene] === undefined) return null;
  const siens = accordsEntendus(p, scene);
  // D'un bloc, places vides comprises : ce qu'une suite laissée avait écrit n'y reste pas.
  const noeuds = Array.from({ length: NOMBRES.accords }, (_, k) => ({
    chemin: ['morceau', 'accords', rangDAccord(suite, k)],
    valeur: siens[k]?.accord ?? VIDE,
  }));
  const repart = faireRepartir(p, scene);
  const operations: readonly Operation[] = [
    { op: 'remettre', noeuds },
    regler(nombreDeLaSuite(suite), 0, siens.length),
    regler('scene.suite', scene, suite),
    ...(repart === null ? [] : [repart]),
  ];
  return { op: 'ensemble', nom: 'suite', operations };
}

/** La scène « vers » joue les mêmes accords que la scène « de » : la même suite, jusqu'à ce qu'on la détache. null : c'est déjà
 * ainsi. */
export function prendreLaSuite(p: Projet, de: number, vers: number): Operation | null {
  const combien = lesSections(p).length;
  const existe = (s: number): boolean => Number.isInteger(s) && s >= 0 && s < combien;
  if (!existe(de) || !existe(vers) || suiteDeLaScene(p, de) === suiteDeLaScene(p, vers)) return null;
  return regler('scene.suite', vers, suiteDeLaScene(p, de));
}
