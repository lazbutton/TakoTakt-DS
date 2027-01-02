// Un motif qu'on lit depuis sa variation, sans écran. Les pads, eux, comptent les pas depuis le premier : on leur donne le
// morceau tourné, où la variation qui joue est au début, et ce qu'ils y écrivent retourne à sa place. Toutes les lois des
// pads (etat/manettes/grille-de-compo.ts) servent ainsi telles quelles.
//
// Dans une boucle, une seule tranche joue à chaque pas : celle qu'on pose fait taire les autres.
import { reglage, NOMBRES } from '../../../gen/registre';
import {
  rangDeFrappe,
  appliquer,
  estUneBoucle,
  PAS_VIDE,
  pasEcrit,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
  PAS_PAR_MOITIE,
  PAS_PAR_VARIATION,
  tourDe,
} from '../../../modele';

/** Le pas écrit qui vient à la place « k » d'une rangée tournée : la boucle d'abord, puis, si elle tient dans une moitié,
 * l'autre moitié telle quelle. Une permutation des cent vingt-huit pas : on en revient sans rien perdre. */
const enPlace = (variation: number, k: number, tour: number): number => {
  if (k < tour) return pasEcrit(variation, k, tour);
  return variation * PAS_PAR_VARIATION < PAS_PAR_MOITIE ? k : k - PAS_PAR_MOITIE;
};
const permuter = (pas: readonly Pas[], variation: number, tour: number): readonly Pas[] =>
  pas.map((x, k) => pas[enPlace(variation, k, tour)] ?? x);
const rendus = (pas: readonly Pas[], variation: number, tour: number): readonly Pas[] => {
  const l = [...pas];
  for (const [k, x] of pas.entries()) l[enPlace(variation, k, tour)] = x;
  return l;
};
/** Chaque rangée de la piste passée par « f », avec la longueur dans laquelle elle tourne (celle de « de »). */
function tournerLaPiste(piste: Piste, variation: number, f = permuter, de = piste): Piste {
  if (variation === 0) return piste;
  return {
    ...piste,
    pas: f(piste.pas, variation, tourDe(de)),
    futs: piste.futs.map((u, i) => ({ ...u, frappes: f(u.frappes, variation, tourDe(de, i)) })),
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
/** Le rang d'un pas des pads (fût × 64 + pas, sur les soixante-quatre que montrent les pads) dans la piste ; passé quatre mesures,
 * sa phrase tourne dans les huit lettres. */
export function rangEcrit(variation: number, rang: number, kit: boolean, piste?: Piste): number {
  const fut = Math.floor(rang / PAS_PAR_MOITIE);
  const ecrit = (k: number, f?: number): number =>
    pasEcrit(variation, k, piste === undefined ? PAS_PAR_MOITIE : tourDe(piste, f));
  return kit ? rangDeFrappe(fut, ecrit(rang % PAS_PAR_MOITIE, fut)) : ecrit(rang);
}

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
  const retour = tournerLaPiste(apres, variation, rendus, avant);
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
  const garde = Array.from({ length: NOMBRES.pas }, (_, k) => posee(k));
  return {
    ...apres,
    futs: apres.futs.map((f, i) => ({
      ...f,
      frappes: f.frappes.map((x, k) => ((garde[k] ?? -1) >= 0 && garde[k] !== i && joue(x) ? PAS_VIDE : x)),
    })),
  };
}
