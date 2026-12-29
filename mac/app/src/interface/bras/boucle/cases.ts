// Les réglages d'une boucle : ceux de la case choisie (quelle tranche, sa hauteur, son sens), et ceux de toutes les tranches
// à la fois. Et le ruban qu'ils montrent en haut : la boucle entière, la tranche choisie entre deux coups de ciseaux.
//
// La hauteur et le sens sont à la tranche, pas à la case : une tranche jouée deux fois sonne pareil les deux fois.
import { reglage, type IdReglage } from '../../../gen/registre';
import { valeurDe, valeurParmi, type Operation, type Projet } from '../../../modele';
import { ondes, type Onde } from '../../etat/ondes.svelte';
import { atelier } from '../../etat/atelier.svelte';
import type { Page as PageDuPupitre } from '../../pupitre/pages';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { ici } from '../pas/ici.svelte';
import { luA } from '../pas/jouee';
import { sansCadre } from '../sound/epure';
import { ensemble, montrer, placeDuReglage, regler, valeurALaPlace, type Dessin, type Montre } from '../sound/montre';
import { CASES, ecartDe, lesCases, ouEst, ranger, tirer, type Ou } from './loi';

/** La case choisie, de 0 à 7 : celle du pas choisi. */
export const laCase = (p: Projet, tranche: number): number => {
  const ou = ouEst(p, tranche, ici.variationDe(tranche));
  return Math.min(Math.max(Math.floor((ici.ecrit - ou.debut) / ou.ecart), 0), CASES - 1);
};
/** Choisit cette case : le pas choisi devient celui de sa première frappe. */
export function choisir(
  tranche: number,
  j: number,
  ou: Ou = ouEst(atelier.projet, tranche, ici.variationDe(tranche)),
): void {
  // prettier-ignore
  const k = ou.debut + j * ou.ecart + (lesCases(atelier.projet, tranche, ou)[j]?.[0]?.a ?? 0);
  ici.montrer(Math.floor(k / 16), tranche);
  ici.pas = k % 16;
}

// --- L'onde ---------------------------------------------------------------------------------------------------

/** Les colonnes d'une tranche dans la bande ; le ruban en prend sept, une sur deux. */
export const COLONNES = 14;
/** Ce que dure une tranche au tempo du morceau, en ms. */
const dureeDUneCase = (p: Projet, tranche: number): number =>
  (60_000 / valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' })) * (ecartDe(p, tranche) / 4);
/** La crête de chaque colonne de cette tranche, de 0 à 1 de la pleine échelle ; null : le moteur ne l'a pas encore dite. */
export function creteDe(p: Projet, tranche: number, fut: number): readonly number[] | null {
  const reglages = p.pistes[tranche]?.futs[fut]?.reglages;
  if (reglages === undefined) return null;
  const o = ondes.de(fut, reglages, {
    tranche,
    colonnes: COLONNES,
    ms: dureeDUneCase(p, tranche),
    place: `boucle ${tranche} ${fut}`,
  });
  return o === null ? null : cretes(o);
}
const lues = new WeakMap<Int8Array, readonly number[]>();
function cretes(o: Onde): readonly number[] {
  let l = lues.get(o.points);
  if (l === undefined) {
    l = Array.from({ length: o.colonnes }, (_, i) => Math.max(Math.abs(o.points[2 * i] ?? 0), Math.abs(o.points[2 * i + 1] ?? 0)) / 127 * o.crete); // prettier-ignore
    lues.set(o.points, l);
  }
  return l;
}
/** Les huit, ramenées à la plus forte : une tranche faible se voit faible. */
export function laForme(p: Projet, tranche: number): readonly (readonly number[])[] {
  const l = Array.from({ length: CASES }, (_, f) => creteDe(p, tranche, f) ?? []);
  const fort = Math.max(0.01, ...l.flat());
  return l.map((c) => Array.from({ length: COLONNES }, (_, i) => (c[i] ?? 0) / fort));
}

/** La force de la case choisie, en centièmes : c'est la hauteur de l'onde sur le ruban. */
function niveau(p: Projet, tranche: number): number {
  const tete = lesCases(p, tranche, ouEst(p, tranche, ici.variationDe(tranche)))[laCase(p, tranche)]?.[0];
  return tete === undefined ? 100 : Math.round(valeurParmi(tete.pas.reglages, reglage('frappe.velocite')) / 1.27);
}
/** Le ruban : la tranche que joue la case choisie, ou celle qu'on dit. Ses molettes : START, END, WAY, LEVEL ; −1, aucune. */
export function leRuban(tranche: number, molette: number, laquelle?: number): Dessin {
  const page: PageDuPupitre = {
    ecran: 'ciseaux',
    molette,
    tranche,
    cle: `ruban ${tranche}`,
    etat(p) {
      const fut = laquelle ?? ici.fut;
      const forme = laForme(p, tranche).flatMap((c) => Array.from({ length: 7 }, (_, i) => Math.max(c[2 * i] ?? 0, c[2 * i + 1] ?? 0, 0.03))); // prettier-ignore
      return {
        v: [
          Math.round((fut * 100) / CASES),
          Math.round(((fut + 1) * 100) / CASES),
          valeurDe(p, { tranche, rang: fut, id: 'fut_echantillon.sens' }),
          laquelle === undefined ? niveau(p, tranche) : 100,
        ],
        forme,
        lecture: -1,
      };
    },
  };
  return { page, dessin: sansCadre('ciseaux') };
}
/** La tranche qu'on entend et où elle en est, à ce pas du morceau ; null : aucune. */
export function quiPasse(
  p: Projet,
  tranche: number,
  pas: number,
): { readonly fut: number; readonly part: number } | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const lu = luA(p, tranche, piste, pas);
  const ou = ouEst(p, tranche, Math.floor(lu / 16));
  const x = (lu - ou.debut) / ou.ecart;
  const tete = lesCases(p, tranche, ou)[Math.floor(x)]?.[0];
  return tete === undefined ? null : { fut: tete.fut, part: x - Math.floor(x) };
}

// --- Les cases ------------------------------------------------------------------------------------------------

/** SLICE, PITCH, WAY : ceux de la case choisie. */
export function casesDeLaBoucle(p: Projet, tranche: number): readonly Montre[] {
  const { fut } = ici;
  const ou = ouEst(p, tranche, ici.variationDe(tranche));
  const j = laCase(p, tranche);
  const cases = lesCases(p, tranche, ou);
  const vide = cases[j]?.length === 0;
  const adresse = { tranche, rang: fut, id: 'fut_huit.accord' } as const;
  const laquelle: Montre = {
    id: 'tranche',
    nom: T.cases.tranche,
    adresse,
    choix: CASES,
    place: fut,
    centre: 0,
    dit: vide ? '-' : String(fut + 1),
    vain: vide,
    dessin: leRuban(tranche, 0),
    projet: p,
    ecrire(vers, depart) {
      // La case telle qu'elle était quand le doigt s'est posé : passer sur une tranche n'en ôte rien.
      const avant = cases.map((c, i) => (i === j ? (lesCases(depart?.projet ?? p, tranche, ou)[j] ?? c) : c));
      return ranger(p, tranche, ou, tirer(avant, j, Math.min(Math.max(Math.round(vers), 0), CASES - 1)));
    },
  };
  const sens = montrer(p, { ...adresse, id: 'fut_echantillon.sens' }, { nom: T.cases.sens, dessin: leRuban(tranche, 2) }); // prettier-ignore
  return [
    laquelle,
    { ...montrer(p, adresse, { nom: T.cases.hauteur, dessin: leRuban(tranche, -1), vain: vide }), id: 'fut_huit.accord' }, // prettier-ignore
    { ...sens, id: 'fut_echantillon.sens', dit: T.sens[sens.place] ?? sens.dit, vain: vide },
  ];
}

/** Un réglage de toutes les tranches à la fois. Il part de ce que dit la première, et les autres gardent leur écart. */
function deToutes(p: Projet, tranche: number, id: 'fut_huit.accord' | 'fut_echantillon.sens', nom: string): Montre {
  const la = montrer(
    p,
    { tranche, rang: 0, id },
    { nom, dessin: leRuban(tranche, id === 'fut_huit.accord' ? -1 : 2, 0) },
  );
  const r = reglage(id);
  return {
    ...la,
    id: `${id}@toutes`,
    ecrire(vers, depart): Operation | null {
      const avant = depart?.projet ?? p;
      const une = (q: Projet, rang: number): number => valeurDe(q, { tranche, rang, id: id as IdReglage });
      const ecart = vers === depart?.place ? 0 : valeurALaPlace(r, vers) - une(avant, 0);
      const operations = Array.from({ length: CASES }, (_, f): readonly Operation[] => {
        // Le sens n'a que deux valeurs : toutes prennent la même.
        const v = id === 'fut_echantillon.sens' && ecart !== 0 ? une(avant, 0) + ecart : une(avant, f) + ecart;
        const w = Math.min(Math.max(v, r.min), r.max);
        return w === une(p, f) ? [] : [regler({ tranche, rang: f, id }, w)];
      }).flat();
      return ensemble(operations);
    },
    place: placeDuReglage(r, valeurDe(p, { tranche, rang: 0, id })),
  };
}
/** VOLUME, PAN, PITCH, WAY : la boucle entière. */
export function casesDeToute(p: Projet, tranche: number): readonly Montre[] {
  const sens = deToutes(p, tranche, 'fut_echantillon.sens', T.cases.sens);
  return [
    montrer(p, { tranche, rang: 0, id: 'tranche.volume' }, { nom: T.cases.volume }),
    montrer(p, { tranche, rang: 0, id: 'tranche.pano' }, { nom: T.cases.pano }),
    deToutes(p, tranche, 'fut_huit.accord', T.cases.hauteur),
    { ...sens, dit: T.sens[sens.place] ?? sens.dit },
  ];
}
