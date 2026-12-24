// Ce que les dessins montrent : ce que dit l'app en ce moment, et ce que chaque appareil s'allume. Branché, un
// appareil montre ses lumières telles qu'elles sont parties (manettes.montrees) ; sinon, celles qu'il prendrait,
// calculées par les mêmes règles (modele/manettes/) : la page reste vivante sans matériel. Tout ici se lit depuis un
// $derived : les états de l'app sont suivis.
import {
  brancher,
  EFFETS_DOSES,
  ETAT_NEUF,
  lumieres,
  pisteDuMinilab,
  type Etat,
  type Image,
  type Lumiere,
  type NomAppareil,
} from '../../../modele/manettes';
import { adresseDeFader, macroDe } from '../../../modele/manettes/vues';
import { reglage, versNorme, NOMBRES } from '../../../gen/registre';
import { atelier } from '../../etat/atelier.svelte';
import { lieux } from '../../etat/lieux.svelte';
import { live } from '../../etat/live.svelte';
import { manettes } from '../../etat/manettes.svelte';
import { pageDe } from '../../etat/manettes/pages';
import { nomDuSon } from '../../etat/vues';
import { composer } from '../../lieux/composer/composer.svelte';

const PISTES = Array.from({ length: NOMBRES.pistes_ds }, (_, t) => t);

/** Ce que l'app montre, comme le lisent les rôles. */
export function imageDeLApp(): Image {
  const { colonnes, longueur } = composer.grille;
  return {
    projet: atelier.projet,
    lieu: lieux.lieu === 'composer' || lieux.lieu === 'sculpter' ? 'composer' : 'jouer',
    colonne: atelier.piste,
    page: pageDe(0, lieux.mesure, colonnes, longueur),
    banque: live.banque,
    grilles: PISTES.map((t) => composer.grilleDe(atelier.projet, t)),
    sons: PISTES.map((t) => nomDuSon(atelier.essai ?? atelier.projet, t)),
    lit: atelier.joue,
    scene: live.moment.quoi === 'arret' ? null : live.moment.scene,
    demandee: atelier.demandee,
    aGarder: false,
    doses: EFFETS_DOSES.map((e) => live.doses[e]),
  };
}

/** Les deux appareils branchés, rien de tenu : de quoi calculer ce qu'ils montreraient. */
export const ETAT_DES_DEUX: Etat = brancher(brancher(ETAT_NEUF, 'apc').etat, 'minilab').etat;

/** L'état des appareils : le leur quand l'app s'en sert, sinon le modèle. */
export function etatDe(a: NomAppareil): Etat {
  return manettes.etat[a].branche ? manettes.etat : ETAT_DES_DEUX;
}

/** Les lumières de cet appareil : celles qu'il montre, ou celles qu'il montrerait. */
export function lumieresDe(a: NomAppareil, image: Image): readonly Lumiere[] {
  const vraies = manettes.montrees[a];
  return vraies.length > 0 ? vraies : lumieres(etatDe(a), image, manettes.reglages)[a];
}

/** La piste du MiniLab : ses molettes, son écran, et celle que joue le clavier. */
export function pisteDeSonEcran(image: Image): number {
  return pisteDuMinilab(etatDe('minilab'), image, manettes.reglages);
}

/** La place des neuf faders de l'APC, de 0 à 1 : où ils sont, sinon ce qu'ils règlent. */
export function fadersApc(image: Image): number[] {
  const etat = etatDe('apc');
  return Array.from({ length: 9 }, (_, k) => {
    const place = etat.apc.faders[k]?.place;
    if (place !== null && place !== undefined) return place;
    const adresse = adresseDeFader(k, image.banque, image.colonne);
    return versNorme(reglage(adresse.id), atelier.valeur(adresse));
  });
}

/** La place des quatre faders du MiniLab : où ils sont, sinon la dose qu'ils mènent. */
export function fadersMinilab(image: Image): number[] {
  const etat = etatDe('minilab');
  return EFFETS_DOSES.map((_, k) => etat.minilab.faders[k]?.place ?? image.doses[k] ?? 0);
}

/** La valeur des huit macros de la piste du MiniLab, de 0 à 1. */
export function macrosDe(piste: number): number[] {
  return Array.from({ length: 8 }, (_, k) => versNorme(reglage('macro.valeur'), macroDe(atelier.projet, piste, k)));
}

/** Les pads de l'APC qu'un doigt tient, par leur numéro. */
export function padsTenus(): number[] {
  return Object.keys(manettes.etat.apc.tenus).flatMap((cle) => {
    const m = /^pad (\d+)$/.exec(cle);
    return m === null ? [] : [Number(m[1])];
  });
}

/** Les notes que tient une main : celles d'un clavier MIDI, sur quelque piste qu'il joue, et celles de l'écran. */
export const touchesTenues = (): number[] => [...new Set([...atelier.jeu.notes, ...manettes.touches])];

/** La touche du MiniLab dessiné qui joue cette note, en demi-tons depuis la première (0 à 24) : son octave est au
 *  plus près de celle de la maquette, qui part de la note 48. */
export function toucheDe(note: number): number {
  const d = note - 48;
  return d >= 0 && d <= 24 ? d : ((d % 24) + 24) % 24;
}
