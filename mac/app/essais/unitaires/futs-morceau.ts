// Le morceau des planches de la batterie, pour un essai sous Node : ses sons lus sur le disque (mac/sons/). Un .atelier
// s'en écrit par ecrireProjet(morceauDesFuts()).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { morceauDesFuts as fait, SONS_DES_FUTS, type SonsDesFuts } from '../../src/interface/galerie/futs/morceau';
import { lireFichierSon, type Projet } from '../../src/modele';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');

/** « Tekno 170 » : le kit Béton, ses huit motifs, ses six scènes. */
export function morceauDesFuts(): Projet {
  const sons = Object.fromEntries(
    SONS_DES_FUTS.map((id) => [id, lireFichierSon(readFileSync(join(SONS, `${id}.json`)))]),
  ) as SonsDesFuts;
  return fait(sons);
}
