// Ce que les dessins de la fenêtre à deux modes montrent. Branché et utilisé, un appareil montre ses lumières telles
// qu'elles sont parties (manettes.montrees) ; sinon celles qu'il prendrait, calculées par les mêmes règles
// (modele/manettes/compo/) de ce que l'app montre (manettes.compo.image). Tout ici se lit depuis un $derived : les états
// de l'app sont suivis.
import { reglage, versNorme } from '../../../../gen/registre';
import {
  brancher,
  EFFETS_DOSES,
  ETAT_NEUF,
  faderDe,
  lumieres,
  moletteDe,
  SORTES,
  type Etat,
  type Image,
  type Lumiere,
  type NomAppareil,
  type PisteMontree,
} from '../../../../modele/manettes/compo';
import { atelier } from '../../../etat/atelier.svelte';
import { manettes } from '../../../etat/manettes.svelte';
import { COMPO_MANETTES } from '../../../textes/compo-manettes-pages';

/** Les deux appareils branchés, rien de tenu. */
export const LES_DEUX: Etat = brancher(brancher(ETAT_NEUF, 'apc').etat, 'minilab').etat;

/** Ce que retiennent les rôles d'un appareil dont l'app se sert ; pour un autre, un appareil qu'on vient de brancher. */
export function etatMontre(): Etat {
  const e = manettes.compo.etat;
  return { ...e, apc: e.apc.branche ? e.apc : LES_DEUX.apc, minilab: e.minilab.branche ? e.minilab : LES_DEUX.minilab };
}

/** Les lumières de cet appareil : celles qu'il montre, ou celles qu'il montrerait. */
export function lumieresDe(a: NomAppareil, image: Image): readonly Lumiere[] {
  const vraies = manettes.montrees[a];
  return vraies.length > 0 ? vraies : lumieres(etatMontre(), image, manettes.reglages)[a];
}

/** La piste choisie ; null : aucune. */
export const pisteChoisie = (image: Image): PisteMontree | null =>
  image.choisie === null ? null : (image.places[image.choisie - 1] ?? null);

/** Les deux lignes de l'écran du MiniLab : la piste et son son, ou la piste de plus qu'on demande. */
export function ecranDe(image: Image): readonly [string, string] {
  if (image.nouvelle !== null) {
    const { place, sorte } = image.nouvelle;
    return [COMPO_MANETTES.minilab.nouvellePiste(place), SORTES.find((s) => s.id === sorte)?.nom ?? ''];
  }
  const fut = image.kit?.onglet === 'fut' ? image.kit.futs[image.kit.choisi] : undefined;
  if (fut !== undefined) return [fut.nom, fut.son];
  const p = pisteChoisie(image);
  return [p?.nom ?? '', p?.son ?? ''];
}

/** La place des neuf faders de l'APC, de 0 à 1 : où ils sont, sinon ce qu'ils règlent (en bas : une place libre). */
export function fadersApc(image: Image): number[] {
  const etat = etatMontre();
  return Array.from({ length: 9 }, (_, k) => {
    const place = etat.apc.faders[k]?.place;
    if (place !== null && place !== undefined) return place;
    const mene = faderDe(etat, image, k);
    return mene === null ? 0 : versNorme(reglage(mene.adresse.id), mene.valeur);
  });
}

/** La place des quatre faders du MiniLab : où ils sont, sinon la dose qu'ils mènent. */
export function fadersMinilab(image: Image): number[] {
  const etat = etatMontre();
  return EFFETS_DOSES.map((_, k) => etat.minilab.faders[k]?.place ?? image.doses[k] ?? 0);
}

/** Ce que règlent les huit molettes, de 0 à 1 : les macros de la piste choisie, ou les huit de son fût. */
export const molettes = (image: Image): number[] =>
  image.macros.map((_, k) => {
    const mene = moletteDe(image, k);
    return mene === null ? 0 : versNorme(reglage(mene.adresse.id), mene.valeur);
  });

/** Les pads de l'APC qu'un doigt tient, par leur numéro. */
export function padsTenus(): number[] {
  return Object.keys(manettes.compo.etat.apc.tenus).flatMap((cle) => {
    const m = /^pad (\d+)$/.exec(cle);
    return m === null ? [] : [Number(m[1])];
  });
}

/** Les touches enfoncées du dessin, en demi-tons depuis la première (0 à 24) : les notes que tient une main, à l'écran
 * ou sur un clavier MIDI. L'octave est au plus près de celle de la planche, qui part de la note 48. */
export function touches(): number[] {
  return [...new Set([...atelier.jeu.notes, ...manettes.touches])].map((note) => {
    const d = note - 48;
    return d >= 0 && d <= 24 ? d : ((d % 24) + 24) % 24;
  });
}
