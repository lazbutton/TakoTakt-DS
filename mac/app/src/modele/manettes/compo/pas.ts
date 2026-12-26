// Les deux mains : ce qu'une touche ou une molette du MiniLab fait des pas que l'APC tient. Un doigt sur un pad tient
// son pas ; SELECT tenu, ce sont les pas choisis.
import { deNorme, reglage, versNorme } from '../../../gen/registre';
import { ecrireCible } from '../../projet';
import { tourner } from '../prises';
import type { Touche } from '../types';
import { demander, enApc, mener, neuf, rester } from './etat';
import type { Action, CaseVisee, Etat, Image, Mene, Suite, Tenu } from './types';
import {
  DROITE,
  huitDe,
  HUIT_DU_FUT,
  macroDe,
  pisteChoisie,
  pisteDe,
  rangDuPas,
  viser,
  type PisteALaPlace,
} from './vues';

const PAS = 64;

type PasTenu = Extract<Tenu, { quoi: 'pas' }>;

/** Les pas de cette piste qu'un doigt tient, chacun une fois : un accord tient sur plusieurs rangées. */
export function pasTenus(e: Etat, p: PisteALaPlace): readonly PasTenu[] {
  const vus = new Map<number, PasTenu>();
  for (const t of Object.values(e.apc.tenus)) {
    if (t.quoi !== 'pas' || t.tranche !== p.tranche) continue;
    const rang = rangDuPas(p.sorte, t);
    if (!vus.has(rang)) vus.set(rang, t);
  }
  return [...vus.values()];
}

export const tient = (e: Etat, bouton: number): boolean => e.apc.droite.some((d) => d.bouton === bouton);
/** Les boutons de droite tenus ont servi : les lâcher ne vaudra pas un appui seul. */
export const servirLesBoutons = (e: Etat): Etat =>
  e.apc.droite.every((d) => d.servi) ? e : enApc(e, { droite: e.apc.droite.map((d) => ({ ...d, servi: true })) });

/** Les pas sous la main, et le geste qui les change : une seule annulation pour tous. « qui » : la commande continue
 * qui les mène ; sans elle, un appui. null : aucun. Ils ont alors servi, les lâcher ne les retirera pas. */
function sousLaMain(
  e: Etat,
  i: Image,
  p: PisteALaPlace,
  qui?: string,
): { readonly etat: Etat; readonly pas: readonly CaseVisee[] } | null {
  const tenus = pasTenus(e, p);
  if (tenus.length > 0) {
    const geste = Math.max(...tenus.map((t) => t.geste));
    const servis = Object.entries(e.apc.tenus).map(([cle, t]): [string, Tenu] => [
      cle,
      t.quoi === 'pas' && t.tranche === p.tranche ? { ...t, servi: true, geste } : t,
    ]);
    return { etat: enApc(e, { tenus: Object.fromEntries(servis) }), pas: tenus };
  }
  if (!tient(e, DROITE.choisir) || i.choisis.length === 0 || p.place !== i.choisie) return null;
  const etat = servirLesBoutons(qui === undefined ? neuf(e) : mener(e, qui));
  return { etat, pas: i.choisis };
}
/** Le geste de ces pas : celui du doigt qui les tient, sinon le dernier commencé. */
const gesteDe = (e: Etat, p: PisteALaPlace): number => pasTenus(e, p)[0]?.geste ?? e.geste;

/** « Tenir un pas, jouer une note : le pas prend la note, et sa force. » D'un kit, le moteur ne dit que le fût : sa note
 * arrive par accorder. */
export function toucher(e: Etat, i: Image, t: Touche): Suite {
  const p = pisteDe(i, t.piste);
  if (p === null || t.velocite === 0) return rester(e);
  const l = sousLaMain(e, i, p);
  if (l === null) return rester(e);
  if (p.sorte === 'batterie') return rester(l.etat);
  const geste = gesteDe(l.etat, p);
  return demander(
    l.etat,
    ...l.pas.map(({ pas, rangee }): Action => {
      const { note, velocite } = t;
      return { faire: 'poser_note', ...viser(p), pas, rangee, note, velocite, geste };
    }),
  );
}

/** « Un pad et une touche : la note de la frappe. » Un verrou de son accord, en demi-tons autour de la touche qui joue le
 * fût à sa hauteur. */
export function accorder(e: Etat, i: Image, note: number): Suite {
  const p = pisteChoisie(i);
  const l = p === null || i.kit === null ? null : sousLaMain(e, i, p);
  if (p === null || l === null) return rester(e);
  const geste = gesteDe(l.etat, p);
  const regle = reglage(HUIT_DU_FUT[0]);
  const rangs = [...new Set(l.pas.map((c) => rangDuPas(p.sorte, c)))];
  return demander(
    l.etat,
    ...rangs.map((rang): Action => {
      const fut = Math.floor(rang / PAS);
      const valeur = Math.min(Math.max(note - (i.kit?.futs[fut]?.racine ?? 60), regle.min), regle.max);
      return { faire: 'verrouiller', ...viser(p), rang, cible: ecrireCible(regle.id, fut), valeur, geste };
    }),
  );
}

/** Ce que verrouille une molette sur ce pas : une des huit de son fût pour un kit, sinon une macro. */
function verrouDe(i: Image, k: number, rang: number): { readonly cible: string; readonly mene: Mene } | null {
  const mene = i.kit === null ? macroDe(i, k) : huitDe(i, Math.floor(rang / PAS), k);
  return mene === null ? null : { cible: ecrireCible(mene.adresse.id, mene.adresse.rang), mene };
}

/** « Tenir un pas, tourner une molette : le réglage ne vaut que pour ce pas. » null : aucun pas sous la main, c'est la
 * macro, ou la molette du fût, qui tourne. */
export function verrouiller(
  e: Etat,
  i: Image,
  p: PisteALaPlace,
  macro: number,
  avant: number | null,
  a: number,
): Suite | null {
  const l = sousLaMain(e, i, p, `verrou ${p.tranche} ${macro}`);
  if (l === null) return null;
  const geste = gesteDe(l.etat, p);
  // Deux voix d'un accord choisies sont le même pas : un verrou, pas deux.
  const rangs = [...new Set(l.pas.map((c) => rangDuPas(p.sorte, c)))];
  const actions = rangs.flatMap((rang): readonly Action[] => {
    const verrou = verrouDe(i, macro, rang);
    if (verrou === null) return [];
    const { cible, mene } = verrou;
    const regle = reglage(mene.adresse.id);
    const v = versNorme(regle, i.grille?.verrous[rang]?.[cible] ?? mene.valeur);
    const w = tourner(avant, a, v);
    return w === v ? [] : [{ faire: 'verrouiller', ...viser(p), rang, cible, valeur: deNorme(regle, w), geste }];
  });
  return actions.length === 0 ? rester(e) : demander(l.etat, ...actions);
}
