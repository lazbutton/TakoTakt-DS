// Faire entendre un accord : la piste des accords le joue comme si on le jouait au clavier, puis le relâche. Rien ne passe
// par le projet ni par son historique ; et un accord écouté pendant la lecture n'est pas joué pour de bon : ses notes
// sont écartées de celles que ● garderait (etat/prises.svelte.ts).
import { lesPistes, sorteDe, type Projet, type Reglages, type Sorte } from '../../../../../modele';
import { notesDe } from '../../../../etat/accords';
import { atelier } from '../../../../etat/atelier.svelte';
import { magasin } from '../../../../etat/magasin.svelte';

/** Les sortes de piste qui disent un accord, la meilleure d'abord. */
const POUR_UN_ACCORD: readonly Sorte[] = ['accords', 'arpege', 'melodie', 'basse'];

/** La tranche qui le fait entendre : la piste des accords du projet, où qu'elle soit ; sans elle, l'instrument qui
 * s'en approche le plus ; null : il n'y a que la batterie, ou rien. */
function pisteDesAccords(p: Projet): number | null {
  const pistes = lesPistes(p);
  for (const sorte of POUR_UN_ACCORD) {
    const trouvee = pistes.find((x) => sorteDe(p, x.tranche) === sorte);
    if (trouvee !== undefined) return trouvee.tranche;
  }
  return null;
}

const VELOCITE = 100;
/** Ce qu'il dure, en ms : assez pour l'entendre s'installer. */
const DUREE = 900;

let tenues: readonly number[] = [];
let minuterie: ReturnType<typeof setTimeout> | undefined;
// Un moteur neuf ne tient plus rien.
magasin.auChangement(() => (tenues = []));

function lacher(): void {
  clearTimeout(minuterie);
  for (const note of tenues) atelier.jeu.relacher(note);
  tenues = [];
}

/** Joue cet accord, à la place de celui qu'on écoutait. */
export function ecouter(accord: Reglages): void {
  if (!magasin.pret) return;
  lacher();
  const tranche = pisteDesAccords(atelier.projet);
  if (tranche === null) return;
  tenues = notesDe(accord);
  for (const note of tenues) {
    atelier.prises.ecarter(tranche, note);
    atelier.jeu.jouer(tranche, note, VELOCITE);
  }
  minuterie = setTimeout(lacher, DUREE);
}
