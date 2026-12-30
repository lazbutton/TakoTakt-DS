// PARTS : ce qu'on fait des parties du morceau, qui sont ses scènes. Sans écran : Parts.svelte dessine le gué et dit
// quelle pierre on touche. Ce qui change le morceau passe par les gestes des scènes du Mac
// (modes/zones/scenes/gestes.ts) et par l'oreille, et ne vaut qu'une annulation.
import { appliquer, auMorceau, oreille, valeurDe, type Projet } from '../../../../../modele';
import { nouveauGeste } from '../../../../composants/gestes';
import { atelier } from '../../../../etat/atelier.svelte';
import { live } from '../../../../etat/live.svelte';
import { joueDans, lancer, mettre, renoncer } from '../../../../modes/zones/scenes/gestes';
import { doublerLaScene, nombreDeScenes, retirerLaScene } from '../../../../modes/zones/scenes/matrice/gestes';
import { nomsDesScenes } from '../../../../pupitre/morceau';
import type { Partie } from '../../../ecrans/gue';
import { SCENES_A_L_ECRAN } from '../../../../etendue';

/** Tirer une pile : combien de points de l'écran pour un centième d'énergie. */
const PAR_POINT = 1.3;
/** Le nombre de mesures qu'un toucher donne, après chacun de ceux-ci. */
const CYCLES: Readonly<Record<number, number>> = { 4: 8, 8: 16, 16: 32, 32: 4 };

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** L'énergie d'une partie : la part des pistes qu'elle fait jouer, de 0 à 100. */
const energieDe = (p: Projet, scene: number): number =>
  (100 * oreille.quiJoueDans(p, scene).length) / Math.max(p.places.length, 1);

/** Les pierres : une par scène. */
export const lesParties = (p: Projet): readonly Partie[] =>
  nomsDesScenes(p).map((nom, scene) => ({
    nom,
    mesures: valeurDe(p, auMorceau('scene.cycle', scene)),
    energie: energieDe(p, scene),
  }));

/** Celle que l'app poserait au bout ; null : le morceau finit là, ou il a ses huit scènes. */
export function laProposee(p: Projet): Partie | null {
  const x = oreille.partieSuivante(p);
  return x === null || x.rang >= SCENES_A_L_ECRAN
    ? null
    : { nom: x.mot, mesures: x.mesures, energie: (100 * x.pistes.length) / Math.max(p.places.length, 1) };
}

/** Où elle est : la scène qu'on entend ; à l'arrêt, celle d'où le morceau repartira. */
export const ici = (): number => live.moment.scene;
export const plein = (): boolean => nombreDeScenes() >= SCENES_A_L_ECRAN;

/** Toucher une pierre : elle y va, à la mesure en lecture, tout de suite à l'arrêt ; touchée de nouveau, elle n'y va
 * plus. La sienne : lire, ou arrêter ; si elle allait partir, elle reste. */
export function toucher(scene: number): void {
  const { joue, demandee } = atelier;
  if (scene !== ici()) {
    if (joue) lancer(scene);
    else atelier.partirDe(scene);
  } else if (joue && demandee !== null && demandee !== scene) renoncer();
  else atelier.basculerLecture();
}

/** Pose la pierre que l'app propose ; à l'arrêt, elle y saute. */
export function poser(): void {
  const x = oreille.partieSuivante(atelier.projet);
  if (x === null || x.rang >= SCENES_A_L_ECRAN) return;
  atelier.faire(x.operation);
  atelier.partirDe(x.rang);
}

/** La partie, recopiée juste après ; à l'arrêt, elle y saute. */
export function copier(): void {
  if (plein()) return;
  const scene = ici();
  doublerLaScene(scene);
  atelier.partirDe(scene + 1);
}
export function retirer(): void {
  const scene = ici();
  if (nombreDeScenes() < 2) return;
  retirerLaScene(scene);
  atelier.partirDe(Math.min(scene, nombreDeScenes() - 1));
}

/** Le nombre de mesures d'après : 4, 8, 16, 32. */
export function allonger(scene: number): void {
  const a = auMorceau('scene.cycle', scene);
  atelier.regler(a, CYCLES[atelier.valeur(a)] ?? 8);
}

/**
 * Tire une pile : une piste de plus ou de moins, dans l'ordre que dit l'oreille. Tout se compte depuis le morceau d'avant
 * le geste : redescendre rend les pistes qu'on avait. « ty » : de combien le doigt a bougé, en points, vers le bas.
 */
export function empiler(scene: number): (ty: number) => void {
  const avant = atelier.projet;
  const geste = nouveauGeste();
  const n = Math.max(avant.places.length, 1);
  const depart = energieDe(avant, scene);
  return (ty) => {
    const combien = Math.max(Math.round((borne(depart - ty / PAR_POINT, 0, 100) * n) / 100), 1);
    const o = oreille.empiler(avant, scene, combien);
    const voulues = new Set(oreille.quiJoueDans(o === null ? avant : appliquer(avant, o).projet, scene));
    for (const tranche of avant.places)
      if (joueDans(scene, tranche) !== voulues.has(tranche)) mettre(scene, tranche, voulues.has(tranche), geste);
  };
}
