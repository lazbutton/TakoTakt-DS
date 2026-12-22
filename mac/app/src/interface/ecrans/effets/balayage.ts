// La bande citron d'une cellule : ce que balaient les fils d'une piste qui visent ce réglage de cet
// emplacement, et où il en est quand on le sait. Les lois du fil sont celles de l'écran Modulation
// (ecrans/modulation/lois.ts). Ni le lissage ni le « via » d'une source qui bouge n'y sont comptés.
import { reglage, versNorme, type IdReglage } from '../../../gen/registre';
import { lireCible, valeurParmi, type Son } from '../../../modele';
import type { Modulation } from '../../composants';
import { deuxSignes, doser, mener, type Apport, type ReglagesFil } from '../modulation/lois';

export function balayage(
  son: Son | undefined,
  emplacement: number,
  id: IdReglage,
  base: number,
): Modulation | undefined {
  if (son === undefined) return undefined;
  const r = reglage(id);
  if (!r.seModule) return undefined;
  const bas: Apport[] = [];
  const haut: Apport[] = [];
  const ici: Apport[] = [];
  let connu = true;
  for (const f of son.fils) {
    if (f === null) continue;
    const cible = lireCible(f.cible);
    if (cible.id !== id || cible.rang !== emplacement) continue;
    const lire = (court: string): number => valeurParmi(f.reglages, reglage(`fil.${court}` as IdReglage));
    const fil: ReglagesFil = {
      quantite: lire('quantite'),
      courbe: lire('courbe'),
      sens: lire('sens'),
      decalage: lire('decalage'),
    };
    const [minimum, maximum] = [lire('minimum'), lire('maximum')];
    const macroDe = (rang: number): number =>
      valeurParmi(son.macros[rang]?.reglages ?? {}, reglage('macro.valeur')) / 100;
    // Une macro en « via » se lit dans le projet ; les autres vias bougent en jouant.
    const via = Math.round(lire('via'));
    const force = via >= 1 && via <= 8 ? macroDe(via - 1) : 1;
    const apport = (valeur: number): Apport => ({ dose: doser(fil, f.source, valeur) * force, minimum, maximum });
    const [de, a] = [apport(deuxSignes(f.source) ? -1 : 0), apport(1)];
    bas.push(de.dose <= a.dose ? de : a);
    haut.push(de.dose <= a.dose ? a : de);
    const macro = /^macro([1-8])$/.exec(f.source);
    if (macro === null) connu = false;
    else ici.push(apport(macroDe(Number(macro[1]) - 1)));
  }
  if (bas.length === 0) return undefined;
  const place = (apports: readonly Apport[]): number => versNorme(r, mener(r, base, apports));
  const [de, a] = [place(bas), place(haut)];
  if (a - de < 0.005) return undefined;
  return { de, a, ici: connu ? place(ici) : undefined };
}
