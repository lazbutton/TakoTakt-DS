// La bande citron d'une cellule : ce que balaient les fils d'une piste qui visent ce réglage de cet
// emplacement, et où il en est quand on le sait (../modulation/sources.ts). Les lois du fil sont celles de l'écran Modulation
// (ecrans/modulation/lois.ts). Ni le lissage ni le « via » d'une source qui bouge n'y sont comptés.
import { reglage, versNorme, type IdReglage } from '../../../gen/registre';
import { lireCible, type Fil, type Son } from '../../../modele';
import type { Modulation } from '../../composants';
import type { Modulations } from '../../etat/regards.svelte';
import { deuxSignes, doser, mener, type Apport } from '../modulation/lois';
import { forceDuVia, lireFil, placeMenee } from '../modulation/sources';

export function balayage(
  son: Son | undefined,
  emplacement: number,
  id: IdReglage,
  base: number,
  modulations: Modulations | null = null,
): Modulation | undefined {
  if (son === undefined) return undefined;
  const r = reglage(id);
  if (!r.seModule) return undefined;
  const fils = son.fils.filter((f): f is Fil => {
    const cible = f === null ? null : lireCible(f.cible);
    return cible?.id === id && cible.rang === emplacement;
  });
  if (fils.length === 0) return undefined;
  const bas: Apport[] = [];
  const haut: Apport[] = [];
  for (const f of fils) {
    const x = lireFil(f.reglages);
    // Une macro en « via » se lit dans le projet ; les autres vias bougent en jouant.
    const force = forceDuVia(x.via, son) ?? 1;
    const apport = (valeur: number): Apport => ({
      dose: doser(x, f.source, valeur) * force,
      minimum: x.minimum,
      maximum: x.maximum,
    });
    const [de, a] = [apport(deuxSignes(f.source) ? -1 : 0), apport(1)];
    bas.push(de.dose <= a.dose ? de : a);
    haut.push(de.dose <= a.dose ? a : de);
  }
  const place = (apports: readonly Apport[]): number => versNorme(r, mener(r, base, apports));
  const [de, a] = [place(bas), place(haut)];
  if (a - de < 0.005) return undefined;
  return { de, a, ici: placeMenee(r, base, fils, { modulations, son }) };
}
