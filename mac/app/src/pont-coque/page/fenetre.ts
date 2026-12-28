// TakoTakt Atelier : la fenêtre du Mac dans la page d'une coque (mac/build/app/coque/fenetre.html), telle qu'elle était
// avant l'établi. Les essais du pont s'ouvrent sur elle (essais/app/coque-essai.ts) : elle a tous les écrans de l'app,
// et dit donc tout ce qu'un pont doit savoir faire. Aucune coque ne la montre.
import { demarrer } from './demarrer';

await demarrer(() => import('../../interface/entree'));
