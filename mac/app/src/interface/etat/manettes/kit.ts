// Le kit que montrent et que mènent les contrôleurs (S330) : ce que les rôles en lisent (KitMontre), et ce que font leurs
// actions sur un fût. Les rôles sont dans modele/manettes/compo/ ; ce qui vaut pour toute piste, dans
// de-compo.svelte.ts.
import { NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  auMorceau,
  BATTERIE,
  longueurDuFut,
  PAS_VIDE,
  reglageDuNiveau,
  valeurParmi,
  type Adresse,
  type Operation,
  type Reglages,
} from '../../../modele';
import { HUIT_DU_FUT, type FutMontre, type KitMontre, type Mene } from '../../../modele/manettes/compo';
import { kitDe, passerEnCouches, telQuel, valeurMontree } from '../../ecrans/batterie/fut';
import { versCela } from '../../ecrans/pas/motifs';
import type { GrilleDeCompo } from '../../modes/zones/grille/grille';
import { FUTS } from '../../textes/futs';
import { FUTS_PANNEAU } from '../../textes/futs-panneau';
import { atelier } from '../atelier.svelte';
import { futs } from '../futs.svelte';
import { NB_KITS, sonMontre } from './sons-des-futs';
import { PAS_A_L_ECRAN } from '../../etendue';

/** Ce que dure la lueur d'un fût frappé d'un pad (ms) : un fût se frappe, il ne se relâche pas. */
export const ECLAIR = 120;
const DO_DU_MILIEU = 60;
/** Le la du diapason : sa note, sa fréquence. */
const LA = { note: 69, hz: 440 } as const;

/** « scene.fut1 » à « scene.fut8 ». */
const dansLaScene = (scene: number, f: number): Adresse => auMorceau(`scene.fut${(f + 1) as 1}`, scene);

/** Fait entendre un fût, une fois. */
export function frapperUneFois(tranche: number, f: number, velocite = 100): void {
  atelier.jeu.frapper(tranche, f, velocite);
  setTimeout(() => atelier.jeu.lever(f), ECLAIR);
}

/** La touche qui joue ce fût à sa hauteur, au plus près du do du milieu : une touche est alors la note qu'elle dit, et un
 * kick suit la basse. Un fût sans corps n'a pas de hauteur : le do. */
export function racineDe(f: number, r: Reglages): number {
  if (valeurParmi(r, reglage('fut_corps.actif')) === 0 || valeurParmi(r, reglage('fut_corps.niveau')) === 0)
    return DO_DU_MILIEU;
  const note = LA.note + 12 * Math.log2(valeurMontree(f, r, 'fut_corps.accord') / LA.hz);
  return note - 12 * Math.round((note - DO_DU_MILIEU) / 12);
}

function futMontre(tranche: number, f: number): FutMontre {
  const p = atelier.essai ?? atelier.projet;
  const piste = kitDe(p, tranche);
  const son = sonMontre(p, tranche, f);
  const r = piste.futs[f]?.reglages ?? {};
  const mene = (id: IdReglage): Mene => {
    const adresse = { tranche, rang: f, id };
    return { adresse, valeur: atelier.valeur(adresse) };
  };
  return {
    nom: FUTS.nom(f),
    son: son.nom,
    coupe: mene('fut_jeu.muet').valeur !== 0,
    seul: mene('fut_jeu.solo').valeur !== 0,
    longueur: longueurDuFut(piste, f),
    huit: HUIT_DU_FUT.map((id) => mene(id).valeur),
    menes: {
      volumes: mene(reglageDuNiveau(r)),
      panos: mene('fut_couleur.pano'),
      echo: mene('fut_couleur.echo'),
      reverbe: mene('fut_couleur.reverbe'),
    },
    kit: son.rang,
    racine: racineDe(f, r),
  };
}

/** Le kit de cette piste ; null : elle n'en est pas un. */
export function kitMontre(tranche: number, onglet: KitMontre['onglet']): KitMontre | null {
  const place = atelier.placeDe(tranche);
  if (place === null || !atelier.estUnKit(tranche)) return null;
  return {
    place,
    tranche,
    volume: atelier.valeur({ tranche, rang: 0, id: 'tranche.volume' }),
    choisi: futs.choisi,
    onglet,
    futs: Array.from({ length: NOMBRES.futs }, (_, f) => futMontre(tranche, f)),
    kits: NB_KITS,
    enScenes: tranche === BATTERIE,
  };
}

/** Si chaque fût de la batterie joue dans cette scène. */
export const futsDeLaScene = (scene: number): boolean[] =>
  Array.from({ length: NOMBRES.futs }, (_, f) => atelier.valeur(dansLaScene(scene, f)) !== 0);
export const mettreLeFut = (scene: number, f: number, joue: boolean, geste: number): void =>
  atelier.regler(dansLaScene(scene, f), joue ? 1 : 0, geste);

/** Vide un fût : ses frappes, et ce qu'elles portent, sur ses « n » premiers pas. */
export const viderLeFut = (g: GrilleDeCompo, f: number, n: number): Operation | null =>
  versCela(
    g.tranche,
    g.pas,
    g.pas.map((p, rang) => (Math.floor(rang / PAS_A_L_ECRAN) === f && rang % PAS_A_L_ECRAN < n ? PAS_VIDE : p)),
  );

/** Une des huit d'un fût, ou son verrou. Un son de la DS joué tel quel les ignore : la première qu'on tourne le passe en
 * couches, dans la même annulation. */
export function avecSesCouches(tranche: number, f: number, o: Operation): Operation {
  const r = kitDe(atelier.projet, tranche).futs[f]?.reglages ?? {};
  if (!telQuel(r)) return o;
  atelier.annoncer(FUTS_PANNEAU.enCouches);
  return { op: 'ensemble', nom: 'couches', operations: [passerEnCouches(tranche, f, r), o] };
}
