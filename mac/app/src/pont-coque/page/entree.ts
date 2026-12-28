// TakoTakt Atelier : l'entrée de la page d'une coque (mac/build/app/coque/index.html) : l'établi, l'interface de
// l'iPhone et de l'iPad (interface/etabli/). La fenêtre du Mac reste à côté, pour les essais du pont : fenetre.html.
import { demarrer } from './demarrer';

await demarrer(() => import('../../interface/etabli/entree'));
