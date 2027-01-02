// L'arc en petit, dans le plan des pages : l'accord qu'on règle, parmi les siens.
import { oreille, type Projet } from '../../../../../modele';
import type { Fine } from '../../../../pupitre/ecrans/toile-hd.js';
import { dessiner } from '../../../ecrans/arc';
import { ouSuite } from '../../../../etat/suite.svelte';
import { PAR_PAGE, placeChoisie } from './accords';

export function vignetteDeLArc(p: Projet): (toile: Fine) => void {
  const premier = Math.floor(placeChoisie() / PAR_PAGE) * PAR_PAGE;
  const vus = oreille.lesAccords(p, ouSuite().suite).slice(premier, premier + PAR_PAGE);
  const etat = {
    accords: vus.map((a) => a.nom),
    tensions: vus.map((a) => a.tension),
    choisi: placeChoisie() - premier,
  };
  return (toile) => void dessiner(toile, { ...etat, joue: -1 });
}
