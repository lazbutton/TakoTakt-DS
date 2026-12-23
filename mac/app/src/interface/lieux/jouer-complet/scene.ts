// Ce que Jouer complet fait en plus des gestes de Jouer (lieux/jouer/gestes.ts) : garder dans une scène ce qui joue, et
// les calculs du déroulé et de la scène choisie. Aucune vue ici : un essai les appelle sans fenêtre.
import { auMorceau, differences, valeurDe, type Nomme, type Operation, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { mesuresDe } from '../../etat/live.svelte';
import { adresseDansLaScene, COLONNES, dureesProposees, type Colonne } from '../jouer/colonnes';

/**
 * Joue-t-elle en ce moment ? Pour une piste, ce que dit le moteur (scène, coupures, écoute seule) ; pour un fût, ce
 * que dit le moteur du fût seul, la batterie mise à part : la scène a une case pour elle et une pour chacun de ses fûts.
 */
export const joueEnCeMoment = (c: Colonne, pistes: readonly boolean[], futs: readonly boolean[]): boolean =>
  c.fut === null ? (pistes[c.piste] ?? true) : (futs[c.fut] ?? true);

/** Écrit dans la scène ce qui joue à cet instant : ses treize cases, en une annulation. */
export function garderIci(rang: number): void {
  // Sans lecture, ou tant que le moteur ne l'a pas dit, rien ne joue « à cet instant ».
  if (!atelier.joue || atelier.magasin.jouent === null) return;
  // « Qui jouent », pas « entendues » : un retour écouté seul éteindrait toutes les pistes de la scène.
  const { quiJouent, futsEntendus } = atelier;
  const operations: Operation[] = COLONNES.map((c) => ({
    op: 'regler',
    adresse: adresseDansLaScene(c, rang),
    valeur: joueEnCeMoment(c, quiJouent, futsEntendus) ? 1 : 0,
  }));
  atelier.faire({ op: 'ensemble', nom: 'garder', operations });
}

/** Une scène du déroulé : où elle commence, ce qu'elle dure, en mesures, et ce que disent ses cinq pistes. */
export interface Bloc {
  readonly rang: number;
  readonly debut: number;
  readonly mesures: number;
}

export function blocs(p: Projet, ordre: readonly number[]): Bloc[] {
  let debut = 0;
  return ordre.map((rang) => {
    const b = { rang, debut, mesures: mesuresDe(p, rang) };
    debut += b.mesures;
    return b;
  });
}

/** L'ordre des rangs, « de » retiré puis remis à « vers ». */
export function ordreApres(n: number, de: number, vers: number): number[] {
  const ordre = Array.from({ length: n }, (_, k) => k).filter((k) => k !== de);
  ordre.splice(vers, 0, de);
  return ordre;
}

/**
 * Où tombe la scène « de » qu'on a glissée de « deplacement » mesures (à droite : positif). Elle passe une voisine quand
 * son bord, de ce côté, en dépasse le milieu : sans la bouger elle reste où elle est, quelles que soient leurs durées.
 */
export function destination(mesures: readonly number[], de: number, deplacement: number): number {
  const debut = (k: number): number => mesures.slice(0, k).reduce((a, b) => a + b, 0);
  const milieu = (k: number): number => debut(k) + (mesures[k] ?? 0) / 2;
  const [gauche, droite] = [debut(de) + deplacement, debut(de) + (mesures[de] ?? 0) + deplacement];
  let vers = de;
  for (let k = de + 1; k < mesures.length; k++) if (milieu(k) < droite) vers = k;
  for (let k = de - 1; k >= 0; k--) if (milieu(k) > gauche) vers = k;
  return vers;
}

/** La durée d'à côté dans la liste proposée (par quatre mesures) ; null : on est au bout. */
export function dureeVoisine(mesures: number, sens: 1 | -1): number | null {
  const liste = dureesProposees(mesures);
  return liste[liste.indexOf(mesures) + sens] ?? null;
}

/** La scène qu'on a désignée : son rang, et les scènes du morceau telles qu'elles étaient à cet instant. */
export interface Choix {
  readonly rang: number;
  readonly scenes: readonly Nomme[];
}

const pareilles = (a: unknown, b: unknown): boolean => differences(a, b).length === 0;

/** Les mêmes scènes, rangées autrement ou non. */
function memesScenes(a: readonly Nomme[], b: readonly Nomme[]): boolean {
  const restent = [...b];
  return (
    a.length === b.length &&
    a.every((x) => {
      const i = restent.findIndex((y) => pareilles(x, y));
      if (i >= 0) restent.splice(i, 1);
      return i >= 0;
    })
  );
}

/**
 * La scène que la carte montre : celle qu'on a choisie, sinon celle qui suit, sinon celle qui joue. Une scène choisie se
 * suit quand elle change de rang : à son objet, qu'un déplacement garde ; après une annulation, qui refait les objets,
 * à ce qu'elle porte, si les scènes n'ont fait que changer de place. Sinon, c'est le rang qui reste.
 */
export function rangDuChoix(p: Projet, choix: Choix | null, parDefaut: number): number {
  const n = valeurDe(p, auMorceau('morceau.nb_scenes'));
  const borne = (k: number): number => Math.min(Math.max(k, 0), n - 1);
  if (choix === null) return borne(parDefaut);
  const scenes = p.morceau.scenes;
  const avant = choix.scenes[choix.rang];
  if (scenes === choix.scenes || scenes[choix.rang] === avant || avant === undefined) return borne(choix.rang);
  const ailleurs = scenes.indexOf(avant);
  if (ailleurs >= 0) return borne(ailleurs);
  if (pareilles(scenes[choix.rang], avant) || !memesScenes(choix.scenes, scenes)) return borne(choix.rang);
  return borne(scenes.findIndex((s) => pareilles(s, avant)));
}
