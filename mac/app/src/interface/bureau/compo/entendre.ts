// Faire entendre un pas, à l'arrêt : ce qu'on pose, ce qu'on touche. En lecture, la boucle s'en charge. Cela ne compte pas
// pour ce qu'on joue à la main (atelier.prises).
import { reglage } from '../../../gen/registre';
import { valeurParmi } from '../../../modele';
import { Partition } from '../../ecrans/pas/partition';
import { enPhrase } from '../../ecrans/pas/phrase';
import { atelier } from '../../etat/atelier.svelte';
import { ouSuite } from '../../etat/suite.svelte';
import { auPas, futDe, idsDe, type Vue } from './loi';

/** En millisecondes. */
const DUREE = 260;
let taire: (() => void) | null = null;
let minuterie: ReturnType<typeof setTimeout> | undefined;

function finir(): void {
  clearTimeout(minuterie);
  taire?.();
  taire = null;
}
/** « toujours » : en lecture aussi. */
function jouer(tranche: number, notes: readonly number[], force: number, toujours = false): void {
  finir();
  if ((atelier.joue && !toujours) || !atelier.magasin.pret) return;
  const kit = atelier.estUnKit(tranche);
  for (const n of notes) {
    atelier.prises.ecarter(tranche, n);
    if (kit) atelier.jeu.frapper(tranche, n, force, false);
    else atelier.jeu.jouer(tranche, n, force);
  }
  taire = () => notes.forEach((n) => (kit ? atelier.jeu.lever(n) : atelier.jeu.relacher(n)));
  minuterie = setTimeout(finir, DUREE);
}
/** Cette case de la phrase, telle qu'elle est écrite maintenant. */
export function entendre(v: Vue, c: number): void {
  const p = atelier.projet;
  const piste = p.pistes[v.tranche];
  if (piste === undefined) return;
  const e = auPas(v, c);
  const force = valeurParmi(e.p.reglages, reglage(idsDe(v.sorte).velocite));
  if (v.sorte === 'tranche') return jouer(v.tranche, [e.fut], force);
  if (v.sorte === 'kit') return jouer(v.tranche, [futDe(c)], force);
  jouer(
    v.tranche,
    new Partition(p.morceau, enPhrase(piste, v.depart), v.tranche, { suite: ouSuite().suite }).notes(c).notes,
    force,
  );
}
export const entendreUneNote = (tranche: number, note: number): void => jouer(tranche, [note], 100);
/** Un fût, tel qu'il est : son nom touché. En lecture aussi, on veut savoir lequel c'est. */
export const entendreUnFut = (tranche: number, fut: number): void => jouer(tranche, [fut], 100, true);
