// Un motif qu'on lit depuis sa variation, sans écran. Les pads, eux, comptent les pas depuis le premier : on leur donne le
// morceau tourné, où la variation qui joue est au début, et ce qu'ils y écrivent retourne à sa place. Toutes les lois des
// pads (etat/manettes/grille-de-compo.ts) servent ainsi telles quelles.
//
// Dans une boucle, une seule tranche joue à chaque pas : celle qu'on pose fait taire les autres.
import { reglage } from '../../../gen/registre';
import {
  rangDeFrappe,
  appliquer,
  enTour,
  estUneBoucle,
  PAS_VIDE,
  pasEcrit,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
} from '../../../modele';
import { LETTRES_A_L_ECRAN, PAS_A_L_ECRAN } from '../../etendue';

const P = PAS_A_L_ECRAN;

function tournerLaPiste(piste: Piste, variation: number): Piste {
  if (variation === 0) return piste;
  return {
    ...piste,
    pas: enTour(piste.pas, variation),
    futs: piste.futs.map((f) => ({ ...f, frappes: enTour(f.frappes, variation) })),
  };
}
const avecLaPiste = (p: Projet, tranche: number, piste: Piste): Projet => ({
  ...p,
  pistes: p.pistes.map((x, t) => (t === tranche ? piste : x)),
});

/** Le morceau, où cette piste commence par cette variation. */
export function tourner(p: Projet, tranche: number, variation: number): Projet {
  const piste = p.pistes[tranche];
  return piste === undefined || variation === 0 ? p : avecLaPiste(p, tranche, tournerLaPiste(piste, variation));
}
/** Le rang d'un pas des pads (fût × 64 + pas) dans la piste. */
export const rangEcrit = (variation: number, rang: number): number =>
  Math.floor(rang / P) * P + pasEcrit(variation, rang % P);

/** Ce que « o », faite sur le morceau tourné, change aux pas du morceau « ecrit » ; null : rien. */
export function rendre(
  ecrit: Projet,
  tourne: Projet,
  tranche: number,
  variation: number,
  o: Operation,
): Operation | null {
  const avant = ecrit.pistes[tranche];
  const apres = appliquer(tourne, o).projet.pistes[tranche];
  if (avant === undefined || apres === undefined) return null;
  const retour = tournerLaPiste(apres, (LETTRES_A_L_ECRAN - (variation % LETTRES_A_L_ECRAN)) % LETTRES_A_L_ECRAN);
  const pose = (rang: number, x: Pas): Operation => ({ op: 'poser_pas', tranche, rang, pas: [x] });
  const l = [
    ...retour.pas.flatMap((x, k) => (x === avant.pas[k] ? [] : [pose(k, x)])),
    ...(estUneBoucle(ecrit, tranche) ? uneSeule(avant, retour) : retour).futs.flatMap((f, i) =>
      f.frappes.flatMap((x, k) => (x === avant.futs[i]?.frappes[k] ? [] : [pose(rangDeFrappe(i, k), x)])),
    ),
  ];
  return l.length <= 1 ? (l[0] ?? null) : { op: 'ensemble', nom: 'pas', operations: l };
}

const joue = (x: Pas | undefined): boolean => x !== undefined && valeurParmi(x.reglages, reglage('frappe.actif')) !== 0;
/** À chaque pas où une tranche vient d'être posée, les autres se taisent. */
function uneSeule(avant: Piste, apres: Piste): Piste {
  const posee = (k: number): number =>
    apres.futs.findIndex((f, i) => joue(f.frappes[k]) && f.frappes[k] !== avant.futs[i]?.frappes[k]);
  const garde = Array.from({ length: P }, (_, k) => posee(k));
  return {
    ...apres,
    futs: apres.futs.map((f, i) => ({
      ...f,
      frappes: f.frappes.map((x, k) => ((garde[k] ?? -1) >= 0 && garde[k] !== i && joue(x) ? PAS_VIDE : x)),
    })),
  };
}
