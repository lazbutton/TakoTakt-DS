// Ce qu'on entend d'une section quand un geste de la carte la déplace, la coupe ou change la durée d'une autre : où en sont ses
// motifs et ses accords quand elle commence. Sans écran.
//
// Un morceau d'avant compte tout depuis son début ; quand les sections repartent (morceau.repart), depuis chacune
// (../../../../modele/suites.ts). Le même geste peut donc s'entendre d'une façon et pas de l'autre : « justement » prend celle où
// rien ne bouge. Il peut n'y en avoir aucune : il dit alors quelles sections changent, et l'écran le dit.
import { reglage, type IdReglage } from '../../../../gen/registre';
import {
  appliquer,
  aUnKit,
  auMorceau,
  BATTERIE,
  caseDuBras,
  enTour,
  impulsionsDUnPas,
  impulsionsDuBras,
  IMPULSIONS,
  lesPistes,
  lesSections,
  longueurDuFut,
  longueurDuMotif,
  suiteDeLaScene,
  tempsDeLaSuite,
  tourDe,
  valeurDe,
  valeurParmi,
  type Operation,
  type Pas,
  type Projet,
} from '../../../../modele';
import { CONDITIONS, conditionsDe, toursDe } from '../../../../modele/conditions';

/** D'où vient une section d'après : celle d'avant, et la mesure où elle y commence. */
export interface DOu {
  readonly section: number;
  readonly de: number;
}
/** Un geste, et les sections (leur rang d'après) qui ne jouent plus ce qu'elles jouaient. */
export interface Juste {
  readonly operation: Operation;
  readonly changent: readonly number[];
}

/** Une boucle qu'on entend dans une section : ce que dure son tour, en impulsions, et les conditions de ses pas. « accords » :
 * c'est sa suite. */
interface Boucle {
  readonly accords?: boolean;
  readonly tour: number;
  readonly conditions: readonly number[];
}
const [PAS, FRAPPE, SUIT] = [reglage('pas.actif'), reglage('frappe.actif'), reglage('motif.suit')];
const sert = (x: Pas, quoi: typeof PAS): boolean =>
  valeurParmi(x.reglages, quoi) !== 0 || Object.keys(x.verrous).length > 0;

/** Les boucles qu'on entend dans cette section. Un bras qui s'y tait, un fût où rien n'est écrit n'y comptent pas. */
function boucles(p: Projet, section: number): readonly Boucle[] {
  const l: Boucle[] = [];
  let suivent = false;
  for (const { tranche, piste } of lesPistes(p)) {
    const la = caseDuBras(p, section, tranche);
    if (la?.joue !== true) continue;
    const pas = impulsionsDUnPas(piste);
    const kit = aUnKit(p, tranche);
    const rangees = kit
      ? piste.futs.flatMap((f, k) =>
          tranche === BATTERIE && valeurDe(p, auMorceau(`scene.fut${k + 1}` as IdReglage, section)) === 0
            ? []
            : [{ ecrits: f.frappes, n: longueurDuFut(piste, k), tour: tourDe(piste, k) }],
        )
      : [{ ecrits: piste.pas, n: longueurDuMotif(piste), tour: tourDe(piste) }];
    let entend = false;
    for (const { ecrits, n, tour } of rangees) {
      if (!enTour(ecrits, la.depart, tour).slice(0, n).some((x) => sert(x, kit ? FRAPPE : PAS))) continue; // prettier-ignore
      entend = true;
      const conditions = conditionsDe(ecrits, kit ? 'frappe.condition' : 'pas.condition', la.depart, n, tour);
      l.push({ tour: n * pas, conditions });
    }
    // Une boucle imprimée dure aussi longtemps que tout ce qu'elle écoute.
    if (piste.imprime !== undefined) l.push({ tour: impulsionsDuBras(p, tranche), conditions: [] });
    suivent ||= entend && !kit && valeurParmi(piste.motif, SUIT) !== 0;
  }
  const accords = tempsDeLaSuite(p, suiteDeLaScene(p, section)) * IMPULSIONS.noire;
  if (suivent && accords > 0) l.push({ accords: true, tour: accords, conditions: [] });
  return l;
}

const repartent = (p: Projet): boolean => valeurDe(p, auMorceau('morceau.repart')) !== 0;
/** Les sections de « q » qui ne jouent pas ce que jouait « p » là d'où elles viennent. */
export function quiChangent(p: Projet, q: Projet, dOu: readonly DOu[]): readonly number[] {
  const [avant, apres] = [lesSections(p), lesSections(q)];
  const coupees = new Set(dOu.filter((x) => x.de > 0).map((x) => x.section));
  return dOu.flatMap(({ section, de }, rang) => {
    const suite = suiteDeLaScene(p, section) !== 0;
    /** De combien elle n'est plus au même endroit de ses boucles : des motifs, et de ses accords. */
    const ecart = (accords: boolean): number => {
      const ou = (x: Projet, debut: number): number => (repartent(x) || (accords && suite) ? 0 : debut);
      return (ou(p, avant[section]?.debut ?? 0) + de - ou(q, apres[rang]?.debut ?? 0)) * IMPULSIONS.mesure;
    };
    const juste = boucles(p, section).every(({ accords = false, tour, conditions }) => {
      if (ecart(accords) % tour !== 0) return false;
      // Les tours d'un pas à condition se comptent depuis le départ de la section : la coupe les fait recommencer.
      return conditions.every((c) => {
        if (c === CONDITIONS.dernier) return !coupees.has(section);
        if (de === 0) return true;
        if (c === CONDITIONS.premier || c === CONDITIONS.pasPremier) return false;
        return (de * IMPULSIONS.mesure) % (tour * toursDe(c)) === 0;
      });
    });
    return juste ? [] : [rang];
  });
}

/** Ce geste, et avec lui la façon de compter où tout ce qui reste s'entend comme avant ; dans le même « défaire ». « neuve » : il
 * crée une section ; chacune repart alors de son premier pas dès que rien n'en change. Un autre geste ne touche à la façon de
 * compter que s'il le faut. « depuis » : le morceau qu'on entendait, quand le geste dure. */
export function justement(
  p: Projet,
  nom: string,
  operations: readonly Operation[],
  dOu: readonly DOu[],
  { neuve = false, depuis = p }: { readonly neuve?: boolean; readonly depuis?: Projet } = {},
): Juste {
  const avec = (l: readonly Operation[]): Juste => {
    const [une] = l;
    const operation: Operation = l.length === 1 && une !== undefined ? une : { op: 'ensemble', nom, operations: l };
    return { operation, changent: quiChangent(depuis, appliquer(p, operation).projet, dOu) };
  };
  const telle = avec(operations);
  if (repartent(p) || (!neuve && telle.changent.length === 0)) return telle;
  const repart = avec([{ op: 'regler', adresse: auMorceau('morceau.repart'), valeur: 1 }, ...operations]);
  return repart.changent.length === 0 ? repart : telle;
}
