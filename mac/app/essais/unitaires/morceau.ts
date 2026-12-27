// Le morceau des maquettes de la nouvelle interface, pour un essai sous Node : ses cinq sons d'usine lus sur le
// disque (mac/sons/), là où la galerie les prend de Vite. Un .atelier s'en écrit par ecrireProjet(morceau()).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { morceauDesMaquettes, SONS_DU_MORCEAU, type SonsDuMorceau } from '../../src/interface/galerie/grille/morceau';
import { lireFichierSon, type Projet } from '../../src/modele';

const SONS = join(import.meta.dirname, '..', '..', '..', 'sons');

/** « Démo », 124 à la noire, en B majeur : quatre mesures, cinq pistes, six scènes. */
export function morceau(): Projet {
  const sons = Object.fromEntries(
    SONS_DU_MORCEAU.map((id) => [id, lireFichierSon(readFileSync(join(SONS, `${id}.json`)))]),
  ) as SonsDuMorceau;
  return morceauDesMaquettes(sons);
}
