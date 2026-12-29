// Ce qu'on fait des notes prises, et de la phrase entière : à la souris (ligne.ts) comme au clavier. Une annulation chacun.
import { atelier } from '../../etat/atelier.svelte';
import { nouveauGeste } from '../../composants/gestes';
import { annoncer } from '../../etabli/annonces/annoncer';
import type { Operation } from '../../../modele';
import { PAS_PAR_VARIATION } from '../../../modele';
import { idee } from '../harmonie/idee.svelte';
import { entendre } from './entendre';
import { ecriture } from './etat.svelte';
import {
  coller as collerDans,
  copier as copierDe,
  ecartDeDoublage,
  enUne,
  faireMesures,
  idsDe,
  oter,
  pousseeDe,
  pousser as pousserDans,
  regler,
  toutesLesCases,
  versCela,
  type Motif,
  type Vue,
} from './loi';

export function toutPrendre(): void {
  const l = ecriture.notes.map((x) => x.c);
  ecriture.prendre(l, true);
}
export function copier(): void {
  const { vue: v, sel } = ecriture;
  if (v !== null) ecriture.copie(copierDe(v, sel));
}
export function effacer(): void {
  const { vue: v, sel } = ecriture;
  if (v !== null && sel.length > 0) ecriture.ecrire(v, oter(v, sel), nouveauGeste());
  ecriture.lacher();
}
export function couper(): void {
  if (ecriture.sel.length === 0) return;
  copier();
  effacer();
}
export const seColle = (): boolean => ecriture.presse !== null && ecriture.presse.sorte === ecriture.vue?.sorte;
export function coller(): void {
  const { vue: v, presse } = ecriture;
  if (v === null || presse === null || !seColle()) return;
  const { motif, cs } = collerDans(v, presse, ecriture.cible);
  ecriture.ecrire(v, motif, nouveauGeste());
  ecriture.prendre(cs, true);
}
/** Les mêmes, juste après : au temps, à la mesure, selon ce qu'on a pris. La phrase s'allonge s'il n'y a plus de place. */
export function doubler(): void {
  const { vue: v, sel } = ecriture;
  const x = v === null ? null : copierDe(v, sel);
  // Une idée ne tient qu'une mesure, et rien d'elle ne s'écrit avant KEEP : on n'allonge pas la phrase par-dessus.
  if (v === null || x === null || idee.tient) return;
  const ou = x.de + ecartDeDoublage(x.long);
  let ici = v;
  while (ou + x.long > ici.n && ici.n < 64) ici = faireMesures(ici, (2 * ici.n) / PAS_PAR_VARIATION).v;
  if (ou >= ici.n) return;
  const { motif, cs } = collerDans(ici, x, ou);
  changerLaPhrase(v, ici, motif);
  ecriture.prendre(cs, true);
}
/** Les notes prises avancent de « dk » pas et montent de « dl » lignes. Sur une bande, monter les rend plus fortes. */
export function pousser(dk: number, dl: number, numero: number): void {
  const { vue: v, sel } = ecriture;
  if (v === null || sel.length === 0) return;
  if (dl !== 0 && (v.sorte === 'accord' || v.sorte === 'tranche')) {
    ecriture.ecrire(v, regler(v, sel, idsDe(v.sorte).velocite, 4 * dl), numero);
    return;
  }
  const motif = pousserDans(v, sel, dk, dl);
  if (motif === null) return;
  ecriture.ecrire(v, motif, numero);
  const la = sel.map((c) => pousseeDe(v, c, dk, dl));
  ecriture.prendre(la, true);
  const [premiere] = la;
  if (premiere !== undefined) entendre({ ...v, motif }, premiere);
}

// --- La phrase ---------------------------------------------------------------------------------------------------

function changerLaPhrase(avant: Vue, apres: Vue, motif: Motif): void {
  const longueur: Operation = {
    op: 'regler',
    adresse: { tranche: avant.tranche, rang: 0, id: 'motif.longueur' },
    valeur: apres.lus,
  };
  const l = [...(apres.lus === avant.lus ? [] : [longueur]), ...versCela(avant, avant.motif, motif)];
  const o = enUne('mesures', l);
  if (o !== null) atelier.faire(o, nouveauGeste());
}
export function mesures(m: number): void {
  const v = ecriture.vue;
  if (v === null || idee.tient || v.lus === m * PAS_PAR_VARIATION) return;
  const { v: apres, motif } = faireMesures(v, m);
  changerLaPhrase(v, apres, motif);
}
export function vider(mot: string): void {
  const v = ecriture.vue;
  if (v === null || ecriture.notes.length === 0) return;
  ecriture.ecrire(v, oter(v, toutesLesCases(v)), nouveauGeste());
  ecriture.lacher();
  void annoncer('annonce-balai', { quoi: mot });
}
