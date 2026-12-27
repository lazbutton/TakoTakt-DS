// Le morceau des planches de Compo, pour un essai sous Node : ses cinq sons d'usine lus sur le disque (mac/sons/),
// là où la galerie les prend de Vite. Un .atelier s'en écrit par ecrireProjet(morceauCompo()).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { morceauCompo as fait, SONS_DU_MORCEAU, type SonsDuMorceau } from '../../src/interface/galerie/compo/morceau';
import { lireFichierSon, type Projet } from '../../src/modele';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');

/** « Démo », 124 à la noire, en B majeur : les cinq premières pistes des planches de mac/maquettes/compo/. */
export function morceauCompo(): Projet {
  const sons = Object.fromEntries(
    SONS_DU_MORCEAU.map((id) => [id, lireFichierSon(readFileSync(join(SONS, `${id}.json`)))]),
  ) as SonsDuMorceau;
  return fait(sons);
}
