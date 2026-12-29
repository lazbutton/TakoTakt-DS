// Ce qu'on fait d'une scène et d'une case, à l'écran comme depuis un contrôleur (S113). Aucune vue ici : un essai, ou
// un pad, les appelle. Une scène se dit par son rang (0 à 7), une piste par sa tranche (0 à 4, puis 8 à 10) ; ce qui
// n'existe pas (une scène au-delà de la dernière, une tranche sans piste) ne fait rien. Ce qui change le projet
// s'annule d'un coup ; lancer une scène ne change pas le projet.
import { FUTS } from '../../../../gen/registre';
import { auMorceau, BATTERIE, reglageDeScene, type Adresse, type Operation } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { nombreDeScenes } from './matrice/gestes';
import type { Colonne } from './matrice/colonnes';

const existe = (scene: number): boolean => Number.isInteger(scene) && scene >= 0 && scene < nombreDeScenes();

/** Le réglage de la scène qui fait jouer cette piste ; null : pas de scène ou pas de piste à cet endroit. */
export function caseDeScene(scene: number, tranche: number): Adresse | null {
  const id = existe(scene) && atelier.placeDe(tranche) !== null ? reglageDeScene(tranche) : null;
  return id === null ? null : auMorceau(id, scene);
}

/** La piste joue-t-elle dans cette scène ? Faux aussi quand il n'y a rien à cet endroit. */
export function joueDans(scene: number, tranche: number): boolean {
  const a = caseDeScene(scene, tranche);
  return a !== null && atelier.valeur(a) !== 0;
}

/** Dit si la piste joue dans la scène. « geste » : le numéro d'un geste qui en fait plusieurs, une annulation. */
export function mettre(scene: number, tranche: number, joue: boolean, geste?: number): void {
  const a = caseDeScene(scene, tranche);
  if (a !== null) atelier.regler(a, joue ? 1 : 0, geste);
}

/** La case d'une piste dans une scène : jouer, ou non. La scène qui joue le fait entendre tout de suite. */
export const basculer = (scene: number, tranche: number, geste?: number): void =>
  mettre(scene, tranche, !joueDans(scene, tranche), geste);

/** Lance la scène (ou annule celle qui attend, en la relançant) ; à l'arrêt, le morceau part d'elle. */
export function lancer(scene: number): void {
  if (existe(scene)) atelier.lancerScene(scene);
}

/** Renonce à la scène lancée qui attend son départ, s'il y en a une. Rien ne l'appelle de lui-même : quitter le Live
 * laisse partir la scène qui attend. */
export function renoncer(): void {
  const attendue = atelier.demandee;
  if (attendue !== null) atelier.lancerScene(attendue);
}

/** Peut-on garder ? Sans lecture, ou tant que le moteur ne l'a pas dit, rien ne joue « à cet instant ». */
export const peutGarder = (): boolean => atelier.joue && atelier.magasin.jouent !== null;

/**
 * Écrit dans la scène ce qui joue à cet instant, piste par piste (les huit) : ce qui « joue » (scène, coupures,
 * écoute seule comprises), pas ce qu'on entend (un retour écouté seul éteindrait tout). La batterie garde aussi ses
 * huit fûts, à part de sa piste ; un kit de plus, non : une scène ne dit rien des siens (contrats/PROJET.md). Une place libre garde ce que la scène disait. Une annulation.
 */
export function garder(scene: number): void {
  const operations = aGarder(scene);
  if (operations.length > 0) atelier.faire({ op: 'ensemble', nom: 'garder', operations });
}
/** Les opérations de « garder », pour qui y ajoute les siennes : l'iPhone debout écrit aussi les lettres (S530). */
export function aGarder(scene: number): Operation[] {
  if (!existe(scene) || !peutGarder()) return [];
  const { quiJouent, futsEntendus } = atelier;
  const operations: Operation[] = [];
  const ecrire = (adresse: Adresse, joue: boolean): void => {
    operations.push({ op: 'regler', adresse, valeur: joue ? 1 : 0 });
  };
  for (const tranche of atelier.places) {
    const a = caseDeScene(scene, tranche);
    if (a !== null) ecrire(a, quiJouent[tranche] ?? true);
    if (tranche !== BATTERIE) continue;
    FUTS.forEach((_, f) => {
      // Le registre nomme « scene.fut1 » à « scene.fut8 » ; reglageDeScene ne dit que les pistes.
      ecrire(auMorceau(`scene.fut${(f + 1) as 1}`, scene), futsEntendus[f] ?? true);
    });
  }
  return operations;
}

/** Les pistes du projet, dans l'ordre des places, comme des colonnes de la matrice de Jouer. */
export function colonnesDesPlaces(): Colonne[] {
  const colonnes: Colonne[] = [];
  for (const tranche of atelier.places) {
    const scene = reglageDeScene(tranche);
    if (scene === null) continue;
    colonnes.push({
      rang: colonnes.length,
      nom: atelier.nomDe(tranche),
      piste: tranche,
      fut: null,
      teinte: atelier.teinteDe(tranche) ?? 'rose',
      scene,
    });
  }
  return colonnes;
}
