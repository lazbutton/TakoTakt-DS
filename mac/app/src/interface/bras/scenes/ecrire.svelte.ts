// Ce que SCENES écrit au morceau : ce que dit une case, ce qu'on garde de ce qui joue, une scène de plus ou de moins, sa
// longueur. Une annulation chacun. La feuille « scene » (feuilles/scene/) montre celle qu'on écrit.
import { NOMBRES } from '../../../gen/registre';
import {
  auMorceau,
  NOMME_VIDE,
  variationDeScene,
  variationJouee,
  type Nomme,
  type Operation,
  type Reglages,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { annoncer } from '../../etabli/annonces/annoncer';
import { estCoupee } from '../../modes/zones/pistes/gestes';
import { aGarder, caseDeScene, joueDans, peutGarder } from '../../modes/zones/scenes/gestes';
import { nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { SCENES as T } from '../../textes/bras-scenes';
import { bras } from '../etat.svelte';
import { jouee } from '../pas/jouee';
import { ditDe, enCours, laScene, type Dit } from './jeu.svelte';

/** Le nombre de mesures qu'un toucher donne, après chacun de ceux-ci ; après un autre : huit. */
const CYCLES: Readonly<Record<number, number>> = { 4: 8, 8: 16, 16: 32, 32: 4 };

class Ecrite {
  private rang = $state(0);
  private demandee = $state.raw<{ readonly scene: number; readonly h: number } | null>(null);
  /** Les quatre lettres (0 : A à D, 1 : E à H…) qu'on a demandées pour tous les bras ; null : chacun montre les siennes. */
  get page(): number | null {
    return this.demandee?.scene === this.scene ? this.demandee.h : null;
  }
  set page(h: number) {
    this.demandee = { scene: this.scene, h };
  }
  /** La scène que montre la feuille. */
  get scene(): number {
    return Math.min(this.rang, nombreDeScenes() - 1);
  }
  set scene(k: number) {
    this.rang = Math.min(Math.max(k, 0), nombreDeScenes() - 1);
  }
}
export const ecrite = new Ecrite();

export function ouvrir(scene: number, tranche?: number): void {
  ecrite.scene = scene;
  if (tranche !== undefined) bras.choisir(tranche);
  if (bras.feuille !== 'scene') bras.ouvrir('scene');
}

const ensemble = (nom: string, operations: readonly Operation[]): void => {
  if (operations.length > 0) atelier.faire({ op: 'ensemble', nom, operations: [...operations] });
};

/** Écrit ce que dit cette case : une lettre, de 0 à 15, ou que ce bras s'y tait. */
export function ecrireLaCase(scene: number, tranche: number, quoi: Dit): void {
  const [joue, variation] = [caseDeScene(scene, tranche), variationDeScene(tranche)];
  if (joue === null || variation === null || ditDe(scene, tranche) === quoi) return;
  // Une case lancée à la main l'emporterait sur ce qu'on écrit dans la scène qu'on entend.
  const tenue =
    atelier.joue && scene === laScene() && !estCoupee(tranche) && enCours(tranche) !== ditDe(scene, tranche);
  ensemble('case', [
    { op: 'regler', adresse: joue, valeur: quoi === 'rien' ? 0 : 1 },
    ...(quoi === 'rien'
      ? []
      : [{ op: 'regler', adresse: auMorceau(variation, scene), valeur: quoi + 1 } satisfies Operation]),
  ]);
  if (tenue) atelier.lancerLaCase(tranche, null);
}

/** Les lettres que joue chaque bras, quand la scène en dit une autre. */
const lesLettres = (scene: number): Operation[] =>
  atelier.places.flatMap((t): Operation[] => {
    const id = variationDeScene(t);
    const l = jouee(t);
    if (id === null || atelier.quiJouent[t] !== true || variationJouee(atelier.projet, t, scene) === l) return [];
    return [{ op: 'regler', adresse: auMorceau(id, scene), valeur: l + 1 }];
  });
/** Ce qui joue est-il autre chose que ce que dit cette scène ? */
export const aRetenir = (scene: number): boolean =>
  peutGarder() &&
  (lesLettres(scene).length > 0 || atelier.places.some((t) => (atelier.quiJouent[t] ?? true) !== joueDans(scene, t)));
/** Écrit dans cette scène ce qu'on entend : qui joue, et quelle lettre. */
export function garder(scene: number): void {
  if (peutGarder()) ensemble('garder', [...aGarder(scene), ...lesLettres(scene)]);
}

export const plein = (): boolean => nombreDeScenes() >= NOMBRES.scenes;
const laSienne = (rang: number): Nomme => atelier.projet.morceau.scenes[rang] ?? NOMME_VIDE;

/** Une scène de plus, au bout : celle où l'on est, telle qu'on l'entend. */
export function ajouter(): void {
  if (plein()) return;
  const [ici, n] = [laScene(), nombreDeScenes()];
  // Ce qu'on garderait dans celle d'où elle vient s'écrit dans la nouvelle.
  const dit: Record<string, number> = {};
  if (peutGarder())
    for (const o of [...aGarder(ici), ...lesLettres(ici)])
      if (o.op === 'regler' && o.valeur !== null) dit[o.adresse.id] = o.valeur;
  const { reglages } = laSienne(ici);
  atelier.faire({
    op: 'inserer_scene',
    rang: n,
    scene: { nom: T.scene(n + 1), reglages: { ...reglages, ...dit } as Reglages },
  });
  atelier.partirDe(n);
}
/** La même, juste après ; la feuille la suit. */
export function copier(scene: number): void {
  if (plein()) return;
  atelier.faire({ op: 'inserer_scene', rang: scene + 1, scene: laSienne(scene) });
  ecrite.scene = scene + 1;
}
export const sOte = (): boolean => nombreDeScenes() > 1;
export function oter(scene: number): void {
  if (!sOte()) return;
  atelier.faire({ op: 'retirer_scene', rang: scene });
  bras.fermer();
  void annoncer('annonce-balai', { quoi: T.uneScene });
}

/** Sa longueur : un toucher donne 4, 8, 16, 32 mesures ; glisser la règle d'une en une. */
export const mesures = (scene: number): number => atelier.valeur(auMorceau('scene.cycle', scene));
export const allonger = (scene: number): void =>
  atelier.regler(auMorceau('scene.cycle', scene), CYCLES[mesures(scene)] ?? 8);
/** Emmène cette scène à cette place ; la feuille la suit, la lecture aussi. */
export function deplacer(de: number, vers: number, geste?: number): void {
  const la = Math.min(Math.max(vers, 0), nombreDeScenes() - 1);
  if (la === de) return;
  atelier.faire({ op: 'deplacer_scene', de, vers: la }, geste);
  ecrite.scene = la;
}
