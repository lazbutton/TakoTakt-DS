// Les dessins du haut qui montrent une mesure : ceux du Pupitre (../../pupitre/pages.ts), à qui l'on donne la variation
// qu'on regarde comme si la piste n'en avait pas d'autre. Leur tête de lecture ne passe que si c'est elle qu'on entend.
import { sampleDeLaPiste, type Projet } from '../../../modele';
import { avecLaPiste, enMesure } from '../../ecrans/pas/phrase';
import { atelier } from '../../etat/atelier.svelte';
import type { Direct, Page as PageDuPupitre } from '../../pupitre/pages';
import { rangDeLaNote } from '../fichiers/decoupe';
import { ici } from './ici.svelte';
import { luA } from './jouee';

const PAS = 16;
/** À l'arrêt, et quand la boucle est ailleurs : la tête attend là, passé le dernier temps. */
const AILLEURS = 14;

/** Le morceau dont cette piste ne joue que cette variation. */
export function laMesure(p: Projet, tranche: number, variation: number): Projet {
  const piste = p.pistes[tranche];
  return piste === undefined ? p : avecLaPiste(p, tranche, enMesure(piste, variation));
}
/** Où passe la lecture dans la variation qu'on montre, de 0 à 16 ; null : elle est ailleurs, ou à l'arrêt. */
export function tete(tranche: number, pas: number): number | null {
  const p = atelier.projet;
  const piste = p.pistes[tranche];
  if (!atelier.joue || piste === undefined) return null;
  const lu = luA(p, tranche, piste, pas) - PAS * ici.variationDe(tranche);
  return lu >= 0 && lu < PAS ? lu : null;
}
/** L'état des oiseaux ; d'un son découpé, ils disent la tranche au lieu de sa note. */
export function enTranches(p: Projet, page: PageDuPupitre, d: Direct): ReturnType<PageDuPupitre['etat']> {
  const e = page.etat(p, d);
  const rang = page.ecran === 'oiseaux' ? rangDeLaNote(sampleDeLaPiste(p, page.tranche), e.v[1] ?? -1) : null;
  return rang === null ? e : { ...e, ecrits: [undefined, String(rang)] };
}
/** Cette page du Pupitre, sur la mesure qu'on montre. */
export function surLaMesure(page: PageDuPupitre): PageDuPupitre {
  const { tranche } = page;
  const vue = (p: Projet): Projet => laMesure(p, tranche, ici.variationDe(tranche));
  return {
    ...page,
    cle: `${page.cle} ${ici.variationDe(tranche)}`,
    etat: (p, d) => enTranches(vue(p), page, d),
    pas: (_, d: Direct) => tete(tranche, d.pas) ?? AILLEURS,
  };
}
