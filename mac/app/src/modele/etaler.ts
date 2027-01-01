// SPREAD (S724) : tant de coups étalés au mieux sur tant de pas, l'euclidien. Il n'en reste que des pas ordinaires, dans la
// variation qu'on donne. Le rythme de « sur » pas se répète jusqu'au bout de la mesure : 3 sur 8 la remplit deux fois.
import type { Operation } from './operations';
import { PAS_VIDE, rangDeFrappe, type Pas, type Projet } from './projet';
import { tenueDe } from './tenue';
import { PAS_PAR_VARIATION, pasEcrit } from './variations';

/** Où tombent les coups : (3, 8) donne x..x..x. */
export const rythme = (coups: number, sur: number): readonly boolean[] =>
  Array.from({ length: sur }, (_, i) => (i * coups) % sur < coups);

/** Les seize pas de cette variation : ceux d'un instrument, ou les frappes de ce fût. */
function laMesure(p: Projet, tranche: number, variation: number, fut: number | undefined): readonly Pas[] {
  const piste = p.pistes[tranche];
  const rangee = fut === undefined ? piste?.pas : piste?.futs[fut]?.frappes;
  return Array.from({ length: PAS_PAR_VARIATION }, (_, j) => rangee?.[pasEcrit(variation, j)] ?? PAS_VIDE);
}
const actif = (x: Pas, fut: number | undefined): boolean =>
  (x.reglages[fut === undefined ? 'pas.actif' : 'frappe.actif'] ?? 0) !== 0;

/** Combien de coups la mesure porte déjà. */
export const coupsDe = (p: Projet, tranche: number, variation: number, fut?: number): number =>
  laMesure(p, tranche, variation, fut).filter((x) => actif(x, fut)).length;

/** La dernière note qu'écrit la piste, pour une mesure qui n'en a pas : sa hauteur, rien d'autre. */
function derniereNote(p: Projet, tranche: number): Pas {
  const joue = [...(p.pistes[tranche]?.pas ?? [])].reverse().find((x) => actif(x, undefined));
  const hauteur = Object.fromEntries(
    Object.entries(joue?.reglages ?? {}).filter(([id]) => id === 'pas.note' || id === 'pas.degre'),
  );
  return { ...PAS_VIDE, reglages: { ...hauteur, 'pas.actif': 1 } };
}

/** Les coups de la mesure, repris dans leur ordre, posés là où tombe le rythme : la mélodie et les réglages à eux suivent,
 * et ce qui ne tombe nulle part s'en va. */
export function etaler(
  p: Projet,
  tranche: number,
  variation: number,
  coups: number,
  sur: number,
  fut?: number,
): Operation {
  const mesure = laMesure(p, tranche, variation, fut);
  const deja = mesure.filter((x) => actif(x, fut));
  const modeles =
    deja.length > 0
      ? deja
      : [fut === undefined ? derniereNote(p, tranche) : { ...PAS_VIDE, reglages: { 'frappe.actif': 1 } }];
  const r = rythme(Math.min(Math.max(coups, 0), sur), sur);
  const tombe = Array.from({ length: PAS_PAR_VARIATION }, (_, j) => r[j % sur] === true);
  let n = 0;
  const pas = tombe.map((oui, j): Pas => {
    if (!oui) return PAS_VIDE;
    const modele = modeles[n++ % modeles.length] ?? PAS_VIDE;
    // Une note ne passe pas sur le coup d'après.
    const suivant = tombe.indexOf(true, j + 1);
    const place = (suivant < 0 ? PAS_PAR_VARIATION : suivant) - j;
    if (tenueDe(modele.reglages) <= place) return modele;
    // Coupée, elle tient tout son dernier pas.
    const reste = Object.fromEntries(Object.entries(modele.reglages).filter(([id]) => id !== 'pas.part'));
    return { ...modele, reglages: { ...reste, 'pas.duree': place } };
  });
  const debut = pasEcrit(variation, 0);
  const rang = fut === undefined ? debut : rangDeFrappe(fut, debut);
  return { op: 'ensemble', nom: 'spread', operations: [{ op: 'poser_pas', tranche, rang, pas }] };
}
