// Faire entendre un accord : la piste Accords le joue comme si on le jouait au clavier, puis le relâche. Rien ne passe
// par le projet ni par son historique ; et un accord écouté pendant la lecture n'est pas joué pour de bon : ses notes
// sont écartées de celles que ● garderait (etat/prises.svelte.ts).
import type { Reglages } from '../../../modele';
import { notesDe } from '../../etat/accords';
import { atelier } from '../../etat/atelier.svelte';
import { magasin } from '../../etat/magasin.svelte';

/** La piste Accords. */
const PISTE = 0;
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
  tenues = notesDe(accord);
  for (const note of tenues) {
    atelier.prises.ecarter(PISTE, note);
    atelier.jeu.jouer(PISTE, note, VELOCITE);
  }
  minuterie = setTimeout(lacher, DUREE);
}
