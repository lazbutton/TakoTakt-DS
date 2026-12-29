// Ce qu'on entend, sur un téléphone, d'un bras venu du Mac. Un bras joué par un plugin n'a pas le sien ici : il joue ce que le
// Mac en a imprimé, ou à défaut ses propres voix. Sans écran : le projet, et ce que la machine n'a pas.
import {
  auMorceau,
  etatDImpression,
  joueSonImpression,
  pluginsDuBras,
  type Fil,
  type Machine,
  type Piste,
  type Projet,
  valeurDe,
} from '../../../modele';

/**
 * imprime   ses boucles : le son du Mac, effets compris
 * vieilli   ses boucles encore, mais son son ou le tempo ont changé depuis
 * notes     ses voix : ses notes ne sont plus celles de l'impression
 * lettre    ses voix : la variation qui joue n'est pas imprimée
 * sans      ses voix : il a un plugin, et pas d'impression
 */
export type Cas = 'imprime' | 'vieilli' | 'notes' | 'lettre' | 'sans';
/** Ce qu'il joue, sans dire si l'impression a vieilli : se redemande à chaque image d'un glissé. « variation » : celle qui
 * joue. null : un bras ordinaire, dont il n'y a rien à dire. */
export function jeuDuBras(
  p: Projet,
  tranche: number,
  machine: Machine,
  variation: number,
): Exclude<Cas, 'vieilli'> | null {
  const piste = p.pistes[tranche];
  if (piste === undefined || !pluginsDuBras(piste).some(machine.manque)) return null;
  if (piste.imprime === undefined || piste.reglages['piste.cote'] === 0) return 'sans';
  if (!joueSonImpression(p, tranche, machine)) return 'notes';
  return piste.imprime.boucles.some((b) => b.variation === variation) ? 'imprime' : 'lettre';
}
/** Le même, et son âge. (Son empreinte relit tout l'état du plugin : 6 ms pour trois mégaoctets, une fois par bras changé.) */
export function casDuBras(p: Projet, tranche: number, machine: Machine, variation: number): Cas | null {
  const jeu = jeuDuBras(p, tranche, machine, variation);
  return jeu === 'imprime' && etatDImpression(p, tranche)?.perime === true ? 'vieilli' : jeu;
}
/** Joue-t-il ses boucles ? */
export const enBoucles = (cas: Cas | null): boolean => cas === 'imprime' || cas === 'vieilli';

/** Un fil qui mène le fader, la place ou un envoi : il s'entend, l'impression est prise avant. */
const estVivant = (f: Fil | null): boolean => f !== null && f.cible.startsWith('tranche.');
const memesFils = (a: Piste, b: Piste): boolean =>
  a.son.fils === b.son.fils ||
  a.son.fils.every((f, i) => {
    const g = b.son.fils[i] ?? null;
    return f === g || ((f === null || estVivant(f)) && (g === null || estVivant(g)));
  });
/** Son son, sans ses fils : ce qui change là est déjà rendu dans ses boucles. */
const memeSon = (a: Piste, b: Piste): boolean =>
  a.son === b.son || (['reglages', 'macros', 'dessins', 'sample'] as const).every((c) => a.son[c] === b.son[c]);

/** Ce qu'on vient de changer à ce bras ne s'entend pas : il jouait ses boucles, et les joue encore. */
export function estMuet(avant: Projet, apres: Projet, tranche: number, machine: Machine): boolean {
  const [a, b] = [avant.pistes[tranche], apres.pistes[tranche]];
  if (a === undefined || b === undefined || a === b) return false;
  if (memeSon(a, b) && memesFils(a, b) && a.effets === b.effets && a.synthe === b.synthe) return false;
  return joueSonImpression(avant, tranche, machine) && joueSonImpression(apres, tranche, machine);
}
/** Le tempo auquel ses boucles ont été imprimées : ce qu'elles durent, dans le morceau et en son (48 kHz, 24 impulsions par
 * noire) ; null : il n'en a pas. */
export function tempoDImpression(p: Projet, tranche: number): number | null {
  const [b] = p.pistes[tranche]?.imprime?.boucles ?? [];
  return b === undefined || b.trames <= 0 ? null : (b.impulsions * 120_000) / b.trames;
}
const tempoDe = (p: Projet): number => valeurDe(p, auMorceau('morceau.tempo'));
/** Le tempo vient de changer, et n'est plus celui de ses boucles : la hauteur reste juste, le son hache à chaque double
 * croche, d'autant plus qu'on s'en éloigne. */
export function seMetAHacher(avant: Projet, apres: Projet, tranche: number, machine: Machine): boolean {
  const sien = tempoDImpression(apres, tranche);
  if (sien === null || tempoDe(avant) === tempoDe(apres) || Math.abs(tempoDe(apres) - sien) < 0.1) return false;
  return joueSonImpression(apres, tranche, machine);
}
/** Son plugin est parti avec ce qu'on vient de changer : un autre son, une variante. */
export function plugInParti(avant: Projet, apres: Projet, tranche: number): boolean {
  const [a, b] = [avant.pistes[tranche], apres.pistes[tranche]];
  if (a === undefined || b === undefined || a === b) return false;
  return b.imprime === a.imprime && pluginsDuBras(a).length > 0 && pluginsDuBras(b).length === 0;
}
