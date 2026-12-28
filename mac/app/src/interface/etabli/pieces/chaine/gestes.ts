// Ce qu'on fait d'une chaîne : choisir une place, y poser un effet, le changer, le déplacer, l'éteindre, l'ôter. Tout
// passe par atelier.faire et atelier.regler. Une chaîne se nomme par son écran (« lampions » pour celle de la piste) :
// c'est sous ce nom que l'état garde sa place choisie, et ses deux écrans la partagent.
import type { Effet } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { etabli } from '../../../etat/etabli.svelte';
import { CHAINE as T } from '../../../textes/etabli-effects';
import type { Molette } from '../../brique';
import type { Acte } from '../../places';
import { deplacer, doseDe, EFFETS, effetDe, estAllume, estUnPlugin, neuf, nomDe, partDe, PLACES, poser } from './loi';

/** Une chaîne : à quelle tranche elle est (une piste, 5 et 6 les retours, 7 le général), et le nom de son écran. */
export interface Chaine {
  readonly tranche: number;
  readonly id: string;
  /** Un effet vient d'être posé : de quoi le faire entendre à l'arrêt. */
  readonly pose?: () => void;
}
/** La feuille de cette chaîne : le « choix » de l'établi qui l'ouvre. */
export const feuilleDe = (c: Chaine): string => `effets:${c.id}`;

export const placeDe = (c: Chaine): number => Math.min(etabli.quelDe(c.id), PLACES - 1);
export const choisir = (c: Chaine, place: number): void =>
  etabli.regler(c.id, Math.min(Math.max(place, 0), PLACES - 1));
const ici = (c: Chaine): Effet | null => effetDe(atelier.projet, c.tranche, placeDe(c));

/** Pose cet effet à la place choisie, ou change celui qui y est ; rien : la vide. Un plugin ne se remplace pas ici. */
export function prendre(c: Chaine, sorte: string | null, geste?: number): void {
  const e = ici(c);
  if (estUnPlugin(e) || sorte === (e?.sorte ?? null)) return;
  atelier.faire(poser(c.tranche, placeDe(c), sorte === null ? null : neuf(c.tranche, sorte)), geste);
  if (sorte !== null) c.pose?.();
}

/** L'effet qui était là quand on a commencé à tourner : y revenir le rend tel qu'il était. */
let depart: { geste: number; effet: Effet | null } | null = null;
/** EFFECT, tournée : l'effet d'après, dans l'ordre de la feuille ; avant le premier, la place vide. */
function parcourir(c: Chaine, crans: number, geste: number): void {
  const e = ici(c);
  if (estUnPlugin(e)) return;
  if (depart?.geste !== geste) depart = { geste, effet: e };
  const rang = e === null ? 0 : EFFETS.indexOf(e.sorte) + 1;
  const vers = Math.min(Math.max(rang + crans, 0), EFFETS.length);
  if (vers === rang) return;
  const sorte = EFFETS[vers - 1];
  const effet = sorte === undefined ? null : depart.effet?.sorte === sorte ? depart.effet : neuf(c.tranche, sorte);
  atelier.faire(poser(c.tranche, placeDe(c), effet), geste);
  if (effet !== null) c.pose?.();
}
/** Emmène l'effet d'une place à une autre ; la place choisie le suit. */
export function emmener(c: Chaine, de: number, vers: number, geste: number): void {
  if (de !== vers) atelier.faire(deplacer(c.tranche, de, vers), geste);
  choisir(c, vers);
}

/** SLOT, EFFECT, AMOUNT et MIX de la guirlande. */
export function molettesDeLaChaine(c: Chaine): readonly Molette[] {
  const e = ici(c);
  const place = placeDe(c);
  const rien = e === null || estUnPlugin(e);
  const a = (id: ReturnType<typeof doseDe>): Molette => (id === null ? null : { tranche: c.tranche, rang: place, id });
  return [
    {
      choix: true,
      tourner: (crans) => choisir(c, placeDe(c) + crans),
      toucher: () => choisir(c, (placeDe(c) + 1) % PLACES),
    },
    estUnPlugin(e)
      ? null
      : {
          choix: true,
          tourner: (crans, geste) => parcourir(c, crans, geste),
          toucher: () => etabli.ouvrir(feuilleDe(c)),
        },
    rien ? null : a(doseDe(e.sorte)),
    rien ? null : a(partDe(e.sorte)),
  ];
}

/** À droite du nom de l'effet : ON (allumé quand il s'entend), CHANGE, REMOVE. Rien sur une place vide, ni sur un plugin. */
export function actesDeLEffet(c: Chaine): readonly Acte[] {
  const e = effetDe(atelier.essai ?? atelier.projet, c.tranche, placeDe(c));
  if (e === null || estUnPlugin(e)) return [];
  const nom = nomDe(e);
  const allume = estAllume(atelier.essai ?? atelier.projet, c.tranche, placeDe(c));
  return [
    {
      mot: T.allume,
      dire: T.allumeDit(nom),
      allume,
      faire: () => atelier.regler({ tranche: c.tranche, rang: placeDe(c), id: 'emplacement.actif' }, allume ? 0 : 1),
    },
    { mot: T.changer, faire: () => etabli.ouvrir(feuilleDe(c)) },
    { mot: T.retirer, dire: T.retirerDit(nom), faire: () => prendre(c, null) },
  ];
}
