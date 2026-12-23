// Faire entendre un accord : la piste Accords le joue comme si on le jouait au clavier, puis le relâche. Rien ne passe
// par le projet ni par son historique.
//
// Le moteur redit toute note jouée à la main, et l'app garde celles de la lecture pour « Garder ce que je joue » (●).
// Un accord écouté n'en est pas une : ses notes sont retirées des prises dès qu'elles y arrivent, et les autres y
// retournent dans leur ordre. (Prises n'a pas de quoi en refuser une ; il est à etat/.)
import type { Reglages } from '../../../modele';
import type { MessageDuMoteur } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { notesDe } from '../../etat/accords';
import type { NotePrise } from '../../etat/capture';
import { magasin } from '../../etat/magasin.svelte';
import { sansLaDerniere } from './prises';

/** La piste Accords. */
const PISTE = 0;
const VELOCITE = 100;
/** Ce qu'il dure, en ms : assez pour l'entendre s'installer. */
const DUREE = 900;

let tenues: readonly number[] = [];
let minuterie: ReturnType<typeof setTimeout> | undefined;
/** Combien de fois chaque note est partie, et n'est pas encore revenue du moteur. */
const parties = new Map<number, number>();
let branche = false;

function lacher(): void {
  clearTimeout(minuterie);
  for (const note of tenues) atelier.jeu.relacher(note);
  tenues = [];
}

/** Joue cet accord, à la place de celui qu'on écoutait. */
export function ecouter(accord: Reglages): void {
  if (!magasin.pret) return;
  brancher();
  lacher();
  tenues = notesDe(accord);
  for (const note of tenues) {
    parties.set(note, (parties.get(note) ?? 0) + 1);
    atelier.jeu.jouer(PISTE, note, VELOCITE);
  }
  minuterie = setTimeout(lacher, DUREE);
}

function brancher(): void {
  if (branche) return;
  branche = true;
  magasin.auChangement(() => {
    parties.clear();
    tenues = [];
  });
  // À la première écoute, l'app écoute déjà le moteur : les prises ont la note quand on arrive.
  magasin.entendre(oublier);
}

function oublier(m: MessageDuMoteur): void {
  if (m.type !== 'note_jouee' || m.midi !== 0 || m.velocite === 0 || m.tranche !== PISTE) return;
  const reste = parties.get(m.note) ?? 0;
  if (reste === 0) return;
  parties.set(m.note, reste - 1);
  // À l'arrêt, rien n'est gardé.
  if (m.lecture === 0) return;
  const { prises } = atelier;
  const toutes: NotePrise[] = prises.nombres.flatMap((_, tranche) => prises.retirer(tranche));
  for (const x of sansLaDerniere(toutes, PISTE, m.note)) prises.prendre(x);
}
