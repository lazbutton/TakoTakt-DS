// L'arc en petit, dans le plan des pages : l'accord qu'on règle, parmi les siens.
import { oreille, type Projet } from '../../../../../modele';
import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
import { dessiner } from '../../../ecrans/arc';
import { PAR_PAGE, rangChoisi } from './accords';

export function vignetteDeLArc(p: Projet): (toile: Fine) => void {
  const premier = Math.floor(rangChoisi() / PAR_PAGE) * PAR_PAGE;
  const vus = oreille.lesAccords(p).slice(premier, premier + PAR_PAGE);
  const etat = { accords: vus.map((a) => a.nom), tensions: vus.map((a) => a.tension), choisi: rangChoisi() - premier };
  return (toile) => void dessiner(toile, { ...etat, joue: -1 });
}
