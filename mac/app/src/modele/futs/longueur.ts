// La longueur de chaque fût d'un kit : la sienne (fut_jeu.longueur), ou celle du motif quand elle vaut 0. C'est ici que
// tout ce qui lit une frappe la demande : l'écran, une prise, l'export, les contrôleurs. Le moteur fait pareil
// (Sequenceur::pas_de).
import { NOMBRES, reglage } from '../../gen/registre';
import { valeurParmi, type Piste } from '../projet';

export const longueurDuMotif = (p: Piste): number => valeurParmi(p.motif, reglage('motif.longueur'));

/** Celle qu'il a à lui ; 0 : il suit le motif. */
export const longueurAPart = (p: Piste, f: number): number =>
  valeurParmi(p.futs[f]?.reglages ?? {}, reglage('fut_jeu.longueur'));

/** Au bout de combien de pas ce fût recommence. */
export const longueurDuFut = (p: Piste, f: number): number => longueurAPart(p, f) || longueurDuMotif(p);

/** Les huit, dans l'ordre. */
export const longueursDesFuts = (p: Piste): number[] =>
  Array.from({ length: NOMBRES.futs }, (_, f) => longueurDuFut(p, f));

/** Le dernier pas qui se lit dans ce motif : le bout de sa boucle, ou celui du plus long de ses fûts. */
export const boutDuMotif = (p: Piste): number =>
  p.futs.length === 0 ? longueurDuMotif(p) : Math.max(longueurDuMotif(p), ...longueursDesFuts(p));
