// Le morceau du tour (S829) : le style House, une basse qui répond à la grosse caisse, et deux sections à lancer, dont
// la seconde tait la batterie. Il est prêté à la place du morceau ouvert, et ne s'enregistre jamais.
import {
  appliquer,
  BATTERIE,
  dupliquerLaSection,
  faireTaire,
  poserLeMotif,
  STYLES,
  type Operation,
  type Projet,
} from '../../../modele';
import { projetDuStyle } from '../../feuilles/depart/styles';
import { TOUR } from '../../textes/compose-tour';

export async function lExemple(lieu: 'compo' | 'compose'): Promise<Projet> {
  const style = STYLES.find((s) => s.id === 'house');
  if (style === undefined) throw new Error('le style du tour n’est plus là');
  let p = await projetDuStyle(style);
  const faire = (o: Operation | null): void => {
    if (o !== null) p = appliquer(p, o).projet;
  };
  // La basse est à la deuxième place : on la choisit, elle a sa grille, son son et ses molettes.
  const basse = p.places[1] ?? 0;
  faire(poserLeMotif(p, basse, 0, 0));
  faire({ op: 'nommer', cible: { quoi: 'projet' }, nom: TOUR.morceau });
  faire(dupliquerLaSection(p, 0));
  for (const [rang, nom] of TOUR.sections.entries()) faire({ op: 'nommer', cible: { quoi: 'scene', rang }, nom });
  faire(faireTaire(p, 1, BATTERIE));
  return { ...p, ecran: { piste: basse, 'bureau.lieu': lieu } };
}
