// Le morceau d'un style : ses pistes et leurs sons (modele/departs.ts), et sa boucle de batterie, qui est une « Idée »
// de la grille, une mesure. Rien ne se compose ici.
import { appliquer, BATTERIE, type Projet, type Style } from '../../../modele';
import { projetNeufDe } from '../../etat/departs';
import { GrilleDePiste } from '../../modes/zones/grille/lois/grille';
import { idee } from '../../modes/zones/grille/lois/idees';

/** Pose sa boucle sur la batterie de ce morceau, dont le motif fait une mesure. */
export const avecSaBoucle = (p: Projet, s: Style): Projet =>
  appliquer(p, idee(new GrilleDePiste(p, BATTERIE), s.idee)).projet;

export const projetDuStyle = async (s: Style): Promise<Projet> => avecSaBoucle(await projetNeufDe(s), s);
