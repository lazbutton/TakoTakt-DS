// Ce qu'on fait des notes prises, et de la phrase entière : à la souris (ligne.ts) comme au clavier. Une annulation chacun.
import { atelier } from '../../etat/atelier.svelte';
import { nouveauGeste } from '../../composants/gestes';
import { annoncer } from '../../etabli/annonces/annoncer';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { allongerLeBras, appliquer, ceQuiSEfface, differences, estUneBoucle, PAS_PAR_VARIATION, type Operation, type Projet } from '../../../modele'; // prettier-ignore
import { avis } from '../compose/editeur/avis.svelte';
import { quiChangent } from '../compose/editeur/ecrire';
import { entendre } from './entendre';
import { ecriture } from './etat.svelte';
import {
  coller as collerDans,
  copier as copierDe,
  ecartDeDoublage,
  enPas,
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
  type Presse,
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
/** Les mêmes, juste après : au temps, à la mesure, selon ce qu'on a pris. La phrase s'allonge s'il n'y a plus de place :
 * une idée, elle, ne tient qu'une mesure. */
export function doubler(): void {
  if (enAttente.la) return;
  const { vue: v, sel } = ecriture;
  const x = v === null ? null : copierDe(v, sel);
  if (v === null || x === null) return;
  const ou = x.de + ecartDeDoublage(x.long);
  if (v.section !== null) return doublerDansLaSection(v.section, v, x, ou);
  let ici = v;
  while (ou + x.long > ici.n && ici.n < 64) ici = faireMesures(ici, (2 * ici.n) / PAS_PAR_VARIATION).v;
  if (ou >= ici.n) return;
  const { motif, cs } = collerDans(ici, x, ou);
  changerLaPhrase(v, ici, motif);
  ecriture.prendre(cs, true);
}
function doublerDansLaSection(section: number, v: Vue, x: Presse, ou: number): void {
  const numero = nouveauGeste();
  let { n } = v;
  while (ou + x.long > n && n < 64) n *= 2;
  if (n !== v.n && !faireTantDePas(section, v.tranche, n, numero)) return;
  const ici = ecriture.vue;
  if (ici === null || ou >= ici.n) return;
  const { motif, cs } = collerDans(ici, x, ou);
  ecriture.ecrire(ici, motif, numero);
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
  if (enAttente.la) return;
  const v = ecriture.vue;
  if (v === null || v.lus === m * PAS_PAR_VARIATION) return;
  if (v.section !== null) return void faireTantDePas(v.section, v.tranche, m * PAS_PAR_VARIATION, nouveauGeste());
  const { v: apres, motif } = faireMesures(v, m);
  changerLaPhrase(v, apres, motif);
}
/** Sa longueur au pas près, tant qu'on tire : elle seule change, rien ne s'écrit ni ne s'efface. */
export function longueur(pas: number, numero: number): void {
  const a = { tranche: atelier.piste, rang: 0, id: 'motif.longueur' } as const;
  const vers = enPas(pas);
  const { section } = ecriture;
  if (section !== null) {
    if (!enAttente.la) faireTantDePas(section, atelier.piste, vers, numero);
    return;
  }
  if (!enAttente.la && atelier.valeur(a) !== vers) atelier.regler(a, vers, numero);
}

/** Dans COMPOSE, la longueur est au bras : elle change dans toutes ses sections, qui gardent chacune leur phrase. Ses motifs
 * s'écartent pour qu'aucun ne lise la lettre d'un autre ; sans la place, rien ne bouge, et l'écran le dit. Le geste repart à
 * chaque mouvement du morceau où il a commencé : tirer loin puis revenir ne laisse rien de rangé autrement. */
let allonge: { readonly numero: number; readonly avant: Projet; readonly apres: Projet } | null = null;
function faireTantDePas(section: number, tranche: number, pas: number, numero: number): boolean {
  const ici = atelier.projet;
  const avant = allonge?.numero === numero && allonge.apres === ici ? allonge.avant : ici;
  const o = versTantDePas(avant, tranche, pas);
  if (o === null) {
    avis.refuse(section, tranche, numero, pas);
    return false;
  }
  const la = appliquer(avant, o).projet;
  const noeuds = differences(la, ici);
  if (noeuds.length > 0) atelier.faire({ op: 'remettre', noeuds }, numero);
  allonge = { numero, avant, apres: atelier.projet };
  if (differences(la, avant).length === 0) avis.oublier(numero);
  else
    avis.allonge(
      section,
      tranche,
      numero,
      pas,
      quiChangent(avant, la, tranche, section),
      ceQuiSEfface(avant, la, tranche, section),
    );
  return true;
}
/** Une boucle attrapée garde ses tranches où elles sont : on en lit plus ou moins. */
const versTantDePas = (p: Projet, tranche: number, pas: number): Operation | null =>
  estUneBoucle(p, tranche)
    ? { op: 'regler', adresse: { tranche, rang: 0, id: 'motif.longueur' }, valeur: pas }
    : allongerLeBras(p, tranche, pas);
export function vider(mot: string): void {
  const v = ecriture.vue;
  if (v === null || ecriture.notes.length === 0) return;
  ecriture.ecrire(v, oter(v, toutesLesCases(v)), nouveauGeste());
  ecriture.lacher();
  void annoncer('annonce-balai', { quoi: mot });
}
