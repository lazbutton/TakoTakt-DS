// Les ondes des kits, calculées d'avance : ouvrir les kits les trouve prêtes. Une à la fois, et seulement quand le moteur
// n'en a aucune autre à rendre : la loupe ou un glissé n'attendent jamais plus que celle qui est en route.
import type { Ondes } from '../../../../etat/ondes.svelte';
import { colonnesDe, formeDuSon } from '../petite';
import type { CaseDeKit } from './kits';

/** Après l'arrivée d'un kit, le temps que l'écran se pose ; puis d'une onde à l'autre, en ms. */
const APRES = 700;
const ENTRE = 16;

/** Prépare ces cases (un fût par rang, comme les rend « lignesDesKits »), à la largeur où elles se dessineront. Rend de quoi
 * s'arrêter. « pret » : le moteur est là. */
export function preparerLesOndes(
  ondes: Pick<Ondes, 'de' | 'occupees'>,
  lignes: readonly (readonly CaseDeKit[])[],
  largeur: number,
  pret: () => boolean,
): () => void {
  const reste = lignes.flatMap((cases) =>
    // L'onde d'un sample gardé se lit dans ses octets, pas dans le moteur.
    cases.flatMap((c, fut) => (c.echantillon ? [] : [{ fut, reglages: formeDuSon(c.reglages) }])),
  );
  let minuterie: ReturnType<typeof setTimeout>;
  const suivante = (): void => {
    if (pret() && !ondes.occupees) {
      const c = reste.shift();
      if (c === undefined) return;
      ondes.de(c.fut, c.reglages, { colonnes: colonnesDe(largeur) });
    }
    minuterie = setTimeout(suivante, ENTRE);
  };
  minuterie = setTimeout(suivante, APRES);
  return () => clearTimeout(minuterie);
}
