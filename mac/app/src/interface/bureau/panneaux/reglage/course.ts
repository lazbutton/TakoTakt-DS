// La course d'un réglage qui bouge tout seul (S807) : d'où à où ses fils le mènent, et où il en est. Les lois sont celles du
// moteur (../../../ecrans/modulation/lois.ts). Une macro ne fait rien bouger : elle déplace le tout d'autant. Ce que valent
// l'enveloppe, la note ou la force, le moteur ne le dit pas : elles comptent dans la course, pas dans le point.
import { reglage, versNorme } from '../../../../gen/registre';
import { ecrireCible, lireCible, valeurDe, type Adresse, type Fil, type Projet } from '../../../../modele';
import type { Modulations } from '../../../etat/regards.svelte';
import { deuxSignes, doser, mener, type Apport } from '../../../ecrans/modulation/lois';
import { forceDuVia, lireFil, valeurDeSource, type OuEnSont } from '../../../ecrans/modulation/sources';
import { cibleDe } from '../../sound/liens';

export interface Course {
  /** De 0 à 1, sur sa jauge. */
  readonly de: number;
  readonly a: number;
  /** Où il en est ; null : rien de ce que dit le moteur ne le mène en ce moment. */
  readonly ici: number | null;
  /** Où il serait si rien ne bougeait : sa valeur, et ce que les macros y ajoutent. */
  readonly fixe: number;
}
const FIXE = /^macro/;
const borne = (x: number): number => Math.min(Math.max(x, 0), 1);

/** Les fils de cette tranche qui mènent ce réglage. */
function filsVers(p: Projet, a: Adresse): readonly Fil[] {
  const fils = p.pistes[a.tranche]?.son.fils ?? [];
  if (fils.every((f) => f === null)) return [];
  const cible = cibleDe(p, a);
  if (cible === null) return [];
  return fils.filter((f): f is Fil => {
    if (f === null) return false;
    const c = lireCible(f.cible);
    return ecrireCible(c.id, c.rang) === cible;
  });
}
/** Ce bras a-t-il quelque chose qui bouge tout seul, et que le moteur sache dire ? */
export const bougeToutSeul = (p: Projet, tranche: number): boolean =>
  p.pistes[tranche]?.son.fils.some((f) => f !== null && /^(lfo|suiveur)/.test(f.source)) ?? false;

/** null : rien ne le fait bouger. « dites » : ce que dit le moteur ; null : il ne dit rien, ou rien ne joue. */
export function courseDe(p: Projet, a: Adresse, dites: Modulations | null): Course | null {
  const fils = filsVers(p, a);
  if (fils.every((f) => FIXE.test(f.source))) return null;
  const r = reglage(a.id);
  const base = valeurDe(p, a);
  const ou: OuEnSont = { modulations: dites, son: p.pistes[a.tranche]?.son };
  const place = (apports: readonly Apport[]): number => borne(versNorme(r, mener(r, base, apports)));
  const [bas, haut, ici, fixes]: [Apport[], Apport[], Apport[], Apport[]] = [[], [], [], []];
  let connu = false;
  for (const f of fils) {
    const x = lireFil(f.reglages);
    const fixe = FIXE.test(f.source);
    const force = forceDuVia(x.via, ou.son);
    const de = (v: number): Apport => ({
      dose: doser(x, f.source, v) * (force ?? 1),
      minimum: x.minimum,
      maximum: x.maximum,
    });
    const la = valeurDeSource(f.source, ou);
    if (fixe) for (const l of [bas, haut, ici, fixes]) l.push(de(la ?? 0));
    else {
      const bouts = [de(deuxSignes(f.source) ? -1 : 0), de(1)].sort((u, v) => u.dose - v.dose);
      bas.push(bouts[0] as Apport);
      haut.push(bouts[1] as Apport);
      if (la === undefined || la === null || force === undefined) continue;
      ici.push(de(la));
      connu = true;
    }
  }
  return { de: place(bas), a: place(haut), ici: connu ? place(ici) : null, fixe: place(fixes) };
}
