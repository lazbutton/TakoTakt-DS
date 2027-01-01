// KNOBS, sans écran : une molette que tournent tous les bras à la fois. Nos sons portent les mêmes huit (modele/huit.ts) ;
// chacun part de sa valeur à lui, et avance du même pas.
//
//   lesPrises(p, k, bras, scene)   où cette molette mène chacun de ces bras, et d'où il part
//   auBout(prises, d)              ce que le chemin « d » peut faire : il s'arrête quand plus aucun bras n'a où aller
//   ecrire(p, prises, d)           l'opération qui les y met tous ; null : ils y sont
//   rendre(p, depart)              celle qui rend à tous ce qu'ils avaient dans ce morceau-là
//
// Un bras arrivé au bout attend les autres, et garde son écart : il compte alors au-delà de sa course (« v » sort de 0 à
// 100), et n'en revient que quand les autres l'ont rejoint.
import {
  appliquer,
  aUnKit,
  ecrireCible,
  HUIT_D_UN_INSTRUMENT,
  lesHuit,
  macroVide,
  valeurDe,
  type NomDesHuit,
  type Operation,
  type Projet,
} from '../../../modele';
import { laRegle, poserLesMacros, sansMacro } from '../../../modele/macros';

const VALEUR = 'macro.valeur';
const [BAS, HAUT] = [0, 100];

/** Les huit, dans l'ordre de SOUND. */
export const MOLETTES = HUIT_D_UN_INSTRUMENT;
/** Ce que mène cette molette sur un kit ; null : rien, il n'a ni résonance ni vibrato. */
function surUnKit(nom: NomDesHuit): NomDesHuit | null {
  if (nom === 'Cutoff') return 'Tone';
  return lesHuit(true).includes(nom) ? nom : null;
}

/** La place de cette molette parmi celles du bras ; null : il ne l'a pas, ou elle n'y mène rien. */
export function rangChez(p: Projet, k: number, tranche: number): number | null {
  const son = p.pistes[tranche]?.son;
  const kit = aUnKit(p, tranche);
  const ici = MOLETTES[k];
  const nom = ici === undefined || !kit ? ici : surUnKit(ici);
  if (son === undefined || nom === undefined || nom === null) return null;
  const rang = lesHuit(kit).indexOf(nom);
  // Un son d'avant les macros les reçoit au premier geste : ce sont celles d'office.
  if (sansMacro(son)) return rang;
  // Réassignée sur le Mac, elle porte un autre nom : elle ne mène plus ce que dit celle-ci.
  const sien = son.macros[rang]?.nom ?? '';
  return macroVide(son, rang) || (sien !== '' && sien !== nom) ? null : rang;
}

/** La scène qui retient cette molette de ce bras : c'est elle qu'on entend, donc elle qu'on tourne. null : le bras. */
const retenue = (p: Projet, scene: number, tranche: number, rang: number): number | undefined =>
  (p.morceau.scenes[scene]?.sons?.[tranche] as Readonly<Record<string, number>> | undefined)?.[
    ecrireCible(VALEUR, rang)
  ];
function duBras(p: Projet, tranche: number, rang: number): number {
  const son = p.pistes[tranche]?.son;
  return son !== undefined && sansMacro(son)
    ? (laRegle(p, tranche)[rang]?.repos ?? BAS)
    : valeurDe(p, { tranche, rang, id: VALEUR });
}

export interface Prise {
  readonly tranche: number;
  readonly rang: number;
  /** Celle qui retient la molette ; null : aucune, c'est le bras qu'on tourne. */
  readonly scene: number | null;
  /** D'où il part ; au-delà de la course, s'il y attend les autres. */
  readonly v: number;
}
export const cleDe = ({ tranche, rang, scene }: Omit<Prise, 'v'>): string => `${tranche} ${rang} ${scene ?? ''}`;
export const dansLaCourse = (v: number): number => Math.min(Math.max(v, BAS), HAUT);
/** Des dixièmes qui s'ajoutent laissent des miettes : 33,3 − 10 + 10 doit rendre 33,3. */
const net = (v: number): number => Math.round(v * 1000) / 1000;

/** « vrais » : où en est vraiment chacun, par sa clé, quand il a passé le bout ; oublié dès que sa valeur a bougé sans nous. */
export function lesPrises(
  p: Projet,
  k: number,
  bras: readonly number[],
  scene: number,
  vrais: Readonly<Record<string, number>> = {},
): readonly Prise[] {
  return bras.flatMap((tranche): Prise[] => {
    const rang = rangChez(p, k, tranche);
    if (rang === null) return [];
    const tenue = retenue(p, scene, tranche, rang);
    const ou = { tranche, rang, scene: tenue === undefined ? null : scene };
    const lue = tenue ?? duBras(p, tranche, rang);
    const vrai = vrais[cleDe(ou)];
    return [{ ...ou, v: vrai !== undefined && dansLaCourse(vrai) === lue ? vrai : lue }];
  });
}
export const ouVa = (q: Prise, d: number): number => (d === 0 ? q.v : net(q.v + d));
export function auBout(prises: readonly Prise[], d: number): number {
  if (prises.length === 0) return 0;
  const l = prises.map((q) => q.v);
  return Math.min(Math.max(d, Math.min(BAS - Math.max(...l), 0)), Math.max(HAUT - Math.min(...l), 0));
}

const ensemble = (operations: readonly Operation[]): Operation | null =>
  operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom: 'knobs', operations };
/** Mène cette molette de ce bras là, dans sa scène ou chez lui ; rien : elle y est. */
function mettre(p: Projet, { tranche, rang, scene }: Omit<Prise, 'v'>, valeur: number): Operation[] {
  if (scene !== null)
    return retenue(p, scene, tranche, rang) === valeur
      ? []
      : [{ op: 'retenir', scene, tranche, cible: ecrireCible(VALEUR, rang), valeur }];
  const adresse = { tranche, rang, id: VALEUR } as const;
  return valeurDe(p, adresse) === valeur ? [] : [{ op: 'regler', adresse, valeur }];
}
export const ecrire = (p: Projet, prises: readonly Prise[], d: number): Operation | null =>
  ensemble(prises.flatMap((q) => mettre(p, q, dansLaCourse(ouVa(q, d)))));

/** Ce qu'il faut à ces bras avant qu'on les tourne : leurs macros, à ceux qui n'en ont pas. null : rien. */
export const preparer = (p: Projet, k: number, bras: readonly number[]): Operation | null =>
  ensemble(bras.flatMap((t) => (rangChez(p, k, t) === null ? [] : (poserLesMacros(p, t) ?? []))));

/** Ce que tourne un doigt dans ce morceau-là : les molettes que ces bras n'ont pas encore, puis où il les mène. Revenu au
 * départ, rien : elles ne se posent pas pour lui. */
export function tourner(
  p: Projet,
  k: number,
  bras: readonly number[],
  prises: readonly Prise[],
  d: number,
): Operation | null {
  // prettier-ignore
  const avant = preparer(p, k, bras);
  const o = ecrire(avant === null ? p : appliquer(p, avant).projet, prises, d);
  return o === null || avant === null ? o : ensemble([avant, o]);
}

/** Les huit de tous les bras comme dans « depart », chez eux et dans les scènes qui les retiennent ; « k » : une seule.
 * null : rien n'en a bougé. */
export function rendre(p: Projet, depart: Projet, k: number | null = null): Operation | null {
  const qui = p.places.filter((t) => depart.places.includes(t) && aUnKit(p, t) === aUnKit(depart, t));
  const rangs = (k === null ? [...MOLETTES.keys()] : [k]).flatMap((m) =>
    qui.flatMap((tranche) => {
      const rang = rangChez(p, m, tranche);
      return rang === null || rangChez(depart, m, tranche) === null ? [] : [{ tranche, rang }];
    }),
  );
  return ensemble(
    rangs.flatMap(({ tranche, rang }) => {
      // Pas encore posées, ses macros sont au repos.
      const son = p.pistes[tranche]?.son;
      const chezLui =
        son === undefined || sansMacro(son)
          ? []
          : mettre(p, { tranche, rang, scene: null }, duBras(depart, tranche, rang));
      const scenes = p.morceau.scenes.flatMap((_, scene) => {
        const avant = retenue(depart, scene, tranche, rang);
        return avant === undefined || retenue(p, scene, tranche, rang) === undefined
          ? []
          : mettre(p, { tranche, rang, scene }, avant);
      });
      return [...chezLui, ...scenes];
    }),
  );
}

/** De combien cette molette a bougé depuis « depart » : autant pour tous, sauf ceux qu'on a visés seuls ; le plus loin. */
export function bouge(prises: readonly Prise[], depart: Projet): number {
  const pas = prises.map((q) => {
    const avant = q.scene === null ? undefined : retenue(depart, q.scene, q.tranche, q.rang);
    return q.v - (avant ?? duBras(depart, q.tranche, q.rang));
  });
  return Math.round(pas.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0));
}
