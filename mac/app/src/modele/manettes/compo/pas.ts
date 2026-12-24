// Les deux mains : ce qu'une touche ou une molette du MiniLab fait des pas que l'APC tient. Un doigt sur un pad tient
// son pas ; SELECT tenu, ce sont les pas choisis.
import { deNorme, reglage, versNorme } from '../../../gen/registre';
import { ecrireCible } from '../../projet';
import { tourner } from '../prises';
import type { Touche } from '../types';
import { demander, enApc, mener, neuf, rester } from './etat';
import type { Action, CaseVisee, Etat, Image, Suite, Tenu } from './types';
import { DROITE, macroDe, pisteDe, rangDuPas, viser, type PisteALaPlace } from './vues';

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

/** « Tenir un pas, jouer une note : le pas prend la note, et sa force. » */
export function toucher(e: Etat, i: Image, t: Touche): Suite {
  const p = pisteDe(i, t.piste);
  if (p === null || t.velocite === 0) return rester(e);
  const l = sousLaMain(e, i, p);
  if (l === null) return rester(e);
  const geste = gesteDe(l.etat, p);
  return demander(
    l.etat,
    ...l.pas.map(({ pas, rangee }): Action => {
      const { note, velocite } = t;
      return { faire: 'poser_note', ...viser(p), pas, rangee, note, velocite, geste };
    }),
  );
}

/** « Tenir un pas, tourner une molette : le réglage ne vaut que pour ce pas. » null : aucun pas sous la main, c'est la
 * macro qui tourne. */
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
  const regle = reglage('macro.valeur');
  const cible = ecrireCible(regle.id, macro);
  const geste = gesteDe(l.etat, p);
  // Deux voix d'un accord choisies sont le même pas : un verrou, pas deux.
  const rangs = [...new Set(l.pas.map((c) => rangDuPas(p.sorte, c)))];
  const actions = rangs.flatMap((rang): readonly Action[] => {
    const v = versNorme(regle, i.grille?.verrous[rang]?.[cible] ?? macroDe(i, macro)?.valeur ?? regle.defaut);
    const w = tourner(avant, a, v);
    return w === v ? [] : [{ faire: 'verrouiller', ...viser(p), rang, cible, valeur: deNorme(regle, w), geste }];
  });
  return actions.length === 0 ? rester(e) : demander(l.etat, ...actions);
}
