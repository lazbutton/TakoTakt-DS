// Ce que fait un doigt sur une case (../sound/case.ts) dont le réglage n'est pas d'un groupe de SOUND : la toucher la choisit,
// un choix déjà pris passe au suivant ; on glisse pour la régler.
import type { Actes } from '../doigts';
import { bras } from '../etat.svelte';
import { CHOIX_PAR_TRAVERSEE, PAR_TRAVERSEE } from '../sound/course';
import type { Montre } from '../sound/montre';
import { avancer, mener, type Meneur } from './mener';

/** Le chemin d'un doigt pour toute la course d'un nombre, et pour un choix de plus, en unités : comme dans SOUND. */
const [COURSE, CRAN] = [90, 14];
export const actesDUneCase = (par: Meneur, m: Montre): Actes => ({
  nom: `réglage ${m.id}`,
  faire: () => (bras.croix === m.id ? avancer(par, m.id) : void (bras.croix = m.id)),
  glisser(d, _, g) {
    if (bras.croix !== m.id) bras.croix = m.id;
    mener(par, g.numero, m.id, d * (m.choix === null ? 1 / COURSE / PAR_TRAVERSEE : 1 / CRAN / CHOIX_PAR_TRAVERSEE));
  },
});
