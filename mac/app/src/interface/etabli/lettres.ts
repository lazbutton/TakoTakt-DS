// Les lettres des dessins du Pupitre, avec leurs types : ../pupitre/ecrans/lettres.js les a toutes, son fichier de types
// n'en nomme que deux, et rien ne se change dans ce dossier. On les prend ici.
import * as brutes from '../pupitre/ecrans/lettres.js';
import type { Fine } from '../pupitre/ecrans/toile-hd.js';

type Ecrire = (toile: Fine, x: number, y: number, s: string | number, gris?: number, espace?: number) => void;
type EcrireFin = (toile: Fine, x: number, y: number, s: string | number, rayon?: number, gris?: number) => void;
interface Lettres {
  /** La largeur d'un mot en petites capitales, en points. Elles font cinq points de haut. */
  readonly largeurPetit: (s: string, espace?: number) => number;
  readonly petit: Ecrire;
  readonly petitADroite: Ecrire;
  readonly petitAuCentre: Ecrire;
  /** La largeur d'un mot en grandes lettres de ce rayon. Elles font quatre rayons de haut, plus un point. */
  readonly largeurFin: (s: string, rayon: number) => number;
  readonly fin: EcrireFin;
  readonly finADroite: EcrireFin;
  readonly finAuCentre: EcrireFin;
}
const lettres = brutes as unknown as Lettres;

export const { largeurPetit, petit, petitADroite, petitAuCentre, largeurFin, fin, finADroite, finAuCentre } = lettres;
export { bref, court } from '../pupitre/ecrans/lettres.js';
