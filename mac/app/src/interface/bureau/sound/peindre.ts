// STEP BY STEP, sans écran : ce qu'un pas a à lui d'un réglage, et ce que devient le motif quand on le peint.
import { reglage, type IdReglage } from '../../../gen/registre';
import { HUIT_DU_FUT, LFOS, valeurParmi, type Pas, type RangDesHuit, type Reglages } from '../../../modele';
import { ecartPourLaPlace, placeDesHuit } from '../../../modele/futs/huit';
import { dire, placeDuReglage, valeurALaPlace } from '../../bras/sound/montre';
import { RAPIDE } from '../../ecrans/modulation/lois';
import { SOUND as T } from '../../textes/bureau-sound';
import { ecrit, lire, mettre, type Motif, type Vue } from '../compo/loi';

/** Ce qu'on peint : un réglage de la chaîne, par un verrou du pas, ou la force. */
export interface Peint {
  readonly nom: string;
  readonly id: IdReglage;
  /** Combien de choix ; null : un nombre. */
  readonly choix: number | null;
  /** null : la force. */
  readonly cible: string | null;
  /** Ce que vaut le son, de 0 à 1. */
  readonly base: number;
  /** Où se place une valeur, et retour, quand ce n'est pas la course du registre : les molettes d'un fût sont des écarts
   * autour de son son. */
  readonly course?: Course;
}
/** De qui il est, devant son nom : un fût, ou le kit entier (RUMBLE, les huit du kit). La force est celle des notes du fût. */
export const deQui = (x: Pick<Peint, 'id' | 'cible'>, fut: string): string =>
  x.cible === null || x.id.startsWith('fut') ? fut : T.etapes.kit;
export interface Course {
  readonly part: (valeur: number) => number;
  readonly valeur: (part: number) => number;
  readonly dit: (part: number) => string;
}
export const enPart = (place: number, choix: number | null): number =>
  choix === null ? place : choix < 2 ? 0 : place / (choix - 1);
/** Ce que ce pas a à lui ; undefined : rien, il suit le son. */
export function sien(x: Peint, p: Pas): number | undefined {
  if (x.cible === null) return lire(p, x.id);
  const v = p.verrous[x.cible];
  return typeof v === 'number' ? v : undefined;
}
/** Sa hauteur, de 0 à 1. */
export function hauteurDe(x: Peint, p: Pas): number {
  const v = sien(x, p);
  if (v === undefined) return x.base;
  return x.course?.part(v) ?? enPart(placeDuReglage(reglage(x.id), v), x.choix);
}
/** Ce que vaut cette hauteur, et comme elle se lit. */
export function valeurEn(x: Peint, part: number): number {
  if (x.cible === null) return Math.max(1, Math.round(part * 127));
  return x.course?.valeur(part) ?? valeurALaPlace(reglage(x.id), x.choix === null ? part : Math.round(part * (x.choix - 1))); // prettier-ignore
}
export const ditEn = (x: Peint, part: number): string => x.course?.dit(part) ?? dire(reglage(x.id), valeurEn(x, part));

/** La course d'une molette de ce fût, telle que son panneau la montre (../../bras/sound/kit.ts) ; undefined : ce réglage
 * n'en est pas une. */
export function courseDUnFut(id: IdReglage, r: Reglages): Course | undefined {
  const rang = HUIT_DU_FUT.findIndex((x) => x === id) as RangDesHuit | -1;
  if (rang === -1) return undefined;
  return {
    part: (v) => placeDesHuit({ ...r, [id]: v }, rang),
    valeur: (part) => ecartPourLaPlace(r, rang, part),
    dit: (part) => {
      const accord = Math.round((part - 0.5) * 48);
      return rang === 0 ? `${accord > 0 ? '+' : ''}${accord}` : String(Math.round(part * 100));
    },
  };
}

/** La vitesse d'un LFO rapide : la course du registre, dite dans les hertz qu'on entend, comme RATE ; undefined : ce n'en
 * est pas une. */
export function courseDUnLfo(id: IdReglage, r: Reglages): Course | undefined {
  const lfo = LFOS.find((l) => id === `${l}.vitesse`);
  if (lfo === undefined || valeurParmi(r, reglage(`${lfo}.rapide`)) === 0) return undefined;
  const vitesse = reglage(id);
  return {
    part: (v) => placeDuReglage(vitesse, v),
    valeur: (part) => valeurALaPlace(vitesse, part),
    dit: (part) => dire(vitesse, valeurALaPlace(vitesse, part) * RAPIDE),
  };
}

/** Le motif où ces cases ont cette valeur ; null : celle du son. */
export function peindre(v: Vue, x: Peint, cs: readonly number[], valeur: number | null): Motif {
  const { cible } = x;
  if (cible === null) return mettre(v, cs, x.id, valeur ?? reglage(x.id).defaut);
  const la = new Set(cs.map((c) => ecrit(v, c)));
  return v.motif.map((e, w) => {
    if (!la.has(w) || e.p.verrous[cible] === (valeur ?? undefined)) return e;
    const reste = Object.fromEntries(Object.entries(e.p.verrous).filter(([c]) => c !== cible));
    return { ...e, p: { ...e.p, verrous: valeur === null ? reste : { ...reste, [cible]: valeur } } };
  });
}
