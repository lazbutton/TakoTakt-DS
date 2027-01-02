// Une boucle, sans écran : ses huit cases, et la tranche que joue chacune. Des fonctions pures, qui rendent des opérations
// du modèle.
//
// Une boucle attrapée est un kit : un fût par tranche, une frappe par fût (modele/boucle.ts). STEPS la montre dans l'autre
// sens : huit cases qui se suivent, et dans chacune la tranche qu'elle joue. Une case garde tout ce qui est frappé
// pendant son temps, même décalé (REC, la grille du Mac) ; déplacée, elle l'emmène entier.
import { NOMBRES, reglage, TRANCHE_MORCEAU } from '../../../gen/registre';
import {
  dureeEnSecondes,
  appliquer,
  estUneBoucle,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  SORTES,
  valeurDe,
  valeurParmi,
  variationDeScene,
  type Adresse,
  type Boucle,
  type Echantillon,
  type Operation,
  type Pas,
  type Projet,
  PAS_PAR_MOITIE,
  rangDeFrappe,
} from '../../../modele';

export const CASES = NOMBRES.futs;

/** Une frappe d'une case : son fût, c'est-à-dire sa tranche, et sa place depuis le début de la case, en pas. */
export interface Frappe {
  readonly fut: number;
  readonly a: number;
  readonly pas: Pas;
}
export type Contenu = readonly Frappe[];
/** Où sont les cases : leur premier pas parmi les 64, et l'écart de l'une à l'autre. */
export interface Ou {
  readonly debut: number;
  readonly ecart: number;
}

const tempoDe = (p: Projet): number => valeurDe(p, { tranche: 255, rang: 0, id: 'morceau.tempo' });
const dureeDe = (e: Echantillon | undefined): number => (e === undefined ? 0 : dureeEnSecondes(e));
/** L'écart de deux cases : une noire pour une boucle de deux mesures, une croche pour une seule, une blanche pour quatre, une
 * mesure pour huit. Le morceau ne le dit pas, et sa longueur peut avoir changé : c'est la durée d'une tranche qui le dit. */
export function ecartDe(p: Projet, tranche: number): 2 | 4 | 8 | 16 {
  const noires = (dureeDe(p.pistes[tranche]?.futs[0]?.echantillon) * tempoDe(p)) / 60;
  return noires > 0 && noires < 0.72 ? 2 : noires > 2.83 ? 16 : noires > 1.42 ? 8 : 4;
}
/** Les huit cases qu'on montre avec cette lettre : A et B font une boucle de deux mesures, C et D une autre ; les quatre, une
 * de quatre mesures ; de A à H, une de huit. */
export const ouEst = (p: Projet, tranche: number, lettre: number): Ou => {
  const ecart = ecartDe(p, tranche);
  return { debut: ecart >= 8 ? 0 : (ecart === 4 ? lettre - (lettre % 2) : lettre) * 16, ecart };
};

/** Ses tranches ne durent pas ce que dure une case : le tempo du morceau a changé depuis. */
export function horsTempo(p: Projet, tranche: number): boolean {
  const e = p.pistes[tranche]?.futs[0]?.echantillon;
  if (e === undefined) return false;
  const [dure, devrait] = [dureeDe(e) - 0.001, (ecartDe(p, tranche) * 15) / tempoDe(p)];
  return Math.abs(dure / devrait - 1) > 0.004;
}

const joue = (x: Pas): boolean => valeurParmi(x.reglages, reglage('frappe.actif')) !== 0;
/** Ce que joue chacune des huit cases, dans l'ordre où on l'entend. */
export function lesCases(p: Projet, tranche: number, { debut, ecart }: Ou): readonly Contenu[] {
  const futs = p.pistes[tranche]?.futs ?? [];
  return Array.from({ length: CASES }, (_, j) =>
    Array.from({ length: ecart }, (_, a) =>
      futs.flatMap((f, fut): Frappe[] => {
        const pas = f.frappes[debut + j * ecart + a];
        return pas !== undefined && joue(pas) ? [{ fut, a, pas }] : [];
      }),
    ).flat(),
  );
}
/** Pose ces huit cases à la place de celles qu'il y a ; null : ce sont les mêmes. */
export function ranger(p: Projet, tranche: number, ou: Ou, cases: readonly Contenu[]): Operation | null {
  const la = lesCases(p, tranche, ou);
  if (cases.every((c, j) => memes(c, la[j] ?? []))) return null;
  const { debut, ecart } = ou;
  const operations = Array.from({ length: CASES }, (_, fut) => {
    const pas = Array.from({ length: CASES * ecart }, () => PAS_VIDE);
    for (const [j, c] of cases.entries()) for (const x of c) if (x.fut === fut) pas[j * ecart + x.a] = x.pas;
    return poserLaLigne(tranche, fut, debut, pas);
  }).flat();
  return { op: 'ensemble', nom: 'tranches', operations };
}
/** Les pas d'un fût : ses soixante-quatre premiers et les suivants ne se touchent pas (rangDeFrappe). */
function poserLaLigne(tranche: number, fut: number, debut: number, pas: readonly Pas[]): readonly Operation[] {
  const l: Operation[] = [];
  for (let i = 0; i < pas.length; i += PAS_PAR_MOITIE)
    l.push({ op: 'poser_pas', tranche, rang: rangDeFrappe(fut, debut + i), pas: pas.slice(i, i + PAS_PAR_MOITIE) });
  return l;
}
const memes = (a: Contenu, b: Contenu): boolean =>
  a.length === b.length &&
  a.every((x, i) => {
    const y = b[i];
    return y !== undefined && x.fut === y.fut && x.a === y.a && x.pas === y.pas;
  });

/**
 * Les mêmes huit tranches, d'un autre son : plus vite, plus lent, parti plus tard, au tempo d'aujourd'hui. Tout le reste tient :
 * l'ordre des cases, la hauteur et le sens de chacune, le volume, les effets. Si elle ne dure plus autant de mesures, ses cases
 * s'écartent ou se resserrent avec elle.
 */
export function refaireLesTranches(p: Projet, tranche: number, b: Boucle): Operation | null {
  const piste = p.pistes[tranche];
  if (piste === undefined || !estUneBoucle(p, tranche)) return null;
  const operations: Operation[] = [];
  if (b.fichier !== undefined) operations.push({ op: 'poser_son', tranche, son: { ...piste.son, ...b.fichier } });
  for (const [fut, f] of piste.futs.entries()) {
    const nom = f.echantillon?.nom ?? '';
    const echantillon: Echantillon = { nom, frequence: b.frequence, canaux: b.canaux, octets: b.tranches[fut] ?? '' };
    const reglages = { ...f.reglages, 'fut_echantillon.gain': b.gain };
    operations.push({ op: 'poser_fut', tranche, fut, reglages, son: f.son ?? null, echantillon });
  }
  const [avant, apres] = [ecartDe(p, tranche), 2 * b.mesures];
  if (avant !== apres) operations.push(...reposer(p, tranche, avant, apres));
  return { op: 'ensemble', nom: 'tranches', operations };
}
/** Ses frappes, d'un écart à l'autre : chaque groupe de huit cases garde son rang ; ce qui ne tient plus dans les 64 premiers pas (A à D ;
 * les 128, pour une boucle de huit mesures) s'en va. */
function reposer(p: Projet, tranche: number, avant: number, apres: number): readonly Operation[] {
  const tout = Math.max(avant, apres) * CASES > PAS_PAR_MOITIE ? 2 * PAS_PAR_MOITIE : PAS_PAR_MOITIE;
  const [groupes, places] = [tout / (CASES * avant), tout / (CASES * apres)];
  const pas = Array.from({ length: CASES * tout }, () => PAS_VIDE);
  for (let g = 0; g < Math.min(groupes, places); g++)
    for (const [j, c] of lesCases(p, tranche, { debut: g * CASES * avant, ecart: avant as Ou['ecart'] }).entries())
      for (const x of c) pas[rangDeFrappe(x.fut, (g * CASES + j) * apres + Math.floor((x.a * apres) / avant))] = x.pas;
  // Une lettre dit où la boucle commence : la sienne suit son groupe.
  const lettre = (v: number): number => {
    const g = Math.floor((v * 2) / avant);
    return g < places ? (g * apres) / 2 : 0;
  };
  const mener = (adresse: Adresse, valeur: number): readonly Operation[] =>
    valeurDe(p, adresse) === valeur ? [] : [{ op: 'regler', adresse, valeur }];
  const depart: Adresse = { tranche, rang: 0, id: 'motif.depart' };
  const id = variationDeScene(tranche);
  return [
    { op: 'poser_pas', tranche, rang: 0, pas },
    ...mener({ tranche, rang: 0, id: 'motif.longueur' }, CASES * apres),
    ...mener(depart, lettre(valeurDe(p, depart))),
    ...(id === null
      ? []
      : p.morceau.scenes.flatMap((_, scene) => {
          const a: Adresse = { tranche: TRANCHE_MORCEAU, rang: scene, id };
          const v = valeurDe(p, a);
          return v === 0 ? [] : mener(a, lettre(v - 1) + 1);
        })),
  ];
}

/** Ses tranches, tournées pour que chacune retombe à la mesure où on l'a entendue. « depart » : la mesure d'où se comptent les
 * motifs, le début du morceau ou celui de la section quand elles repartent. */
export function aSaPlace(b: Boucle, depart = 0): Boucle {
  const n = b.tranches.length;
  const mesure = (((b.mesure - depart) % b.mesures) + b.mesures) % b.mesures;
  const d = (mesure * n) / b.mesures;
  return d === 0 ? b : { ...b, tranches: [...b.tranches.slice(n - d), ...b.tranches.slice(0, n - d)] };
}
export const NEUVE: Pas = { reglages: { 'frappe.actif': 1, 'frappe.velocite': 127 }, verrous: {} };
const avec = (cases: readonly Contenu[], j: number, c: Contenu): readonly Contenu[] =>
  cases.map((x, i) => (i === j ? c : x));
/** Cette case joue cette tranche : la première frappe en change, avec sa force et ses chances ; vide, elle la prend. */
export const tirer = (cases: readonly Contenu[], j: number, fut: number): readonly Contenu[] => {
  const [tete, ...suite] = cases[j] ?? [];
  // Une seule frappe par fût et par pas : celle qui y serait déjà s'en va.
  const reste = suite.filter((x) => x.fut !== fut || x.a !== tete?.a);
  return avec(cases, j, [tete === undefined ? { fut, a: 0, pas: NEUVE } : { ...tete, fut }, ...reste]);
};
export const vider = (cases: readonly Contenu[], j: number): readonly Contenu[] => avec(cases, j, []);
/** La case « de » va en « vers », et celle qui y était prend sa place. */
export const echanger = (cases: readonly Contenu[], de: number, vers: number): readonly Contenu[] =>
  cases.map((c, i) => (i === de ? (cases[vers] ?? c) : i === vers ? (cases[de] ?? c) : c));
/** Les huit dans un autre ordre, qui n'est jamais celui d'avant : « al » rend de 0 à 1. */
export function melanger(cases: readonly Contenu[], al: () => number = Math.random): readonly Contenu[] {
  const l = [...cases];
  for (let i = l.length - 1; i > 0; i--) {
    const k = Math.min(Math.floor(al() * (i + 1)), i);
    [l[i], l[k]] = [l[k] ?? [], l[i] ?? []];
  }
  return l.every((c, i) => memes(c, cases[i] ?? [])) ? [...l.slice(1), ...l.slice(0, 1)] : l;
}

// --- Ce que devient un bras -------------------------------------------------------------------------------

/** Ce que ce bras garde du temps où il était un kit : une boucle, un vrai kit, rien. Un bras n'a qu'une place pour les
 * deux (modele/sortes.ts, « gardes ») : ce qui y est ne se remplace pas en changeant de type. */
export function gardeEnKit(p: Projet, tranche: number): 'boucle' | 'kit' | null {
  const piste = p.pistes[tranche];
  const garde = piste?.gardes?.batterie;
  if (piste === undefined || garde === undefined) return null;
  return estUneBoucle({ ...p, pistes: [{ ...piste, futs: garde.futs }] }, 0) ? 'boucle' : 'kit';
}

/** Les opérations qui font d'une boucle autre chose. Changer de type prête à un bras vide le rythme de celui qu'il quitte
 * (modele/sortes.ts) ; huit coupes régulières n'en sont pas un : là où il ne jouait rien, il ne joue toujours rien. */
export function sortirDeLaBoucle(
  p: Projet,
  tranche: number,
  o: Extract<Operation, { op: 'changer_sorte' }>,
): Operation {
  const place = p.places.indexOf(tranche);
  const q = appliquer(p, o).projet;
  const vers = q.places[place] ?? tranche;
  const gardes = p.pistes[tranche]?.gardes ?? {};
  const siens = SORTES.map((s) => gardes[s]?.pas ?? []).find((l) => l.length > 0) ?? [];
  const actif = (x: Pas | undefined): boolean => valeurParmi(x?.reglages ?? {}, reglage('pas.actif')) !== 0;
  const operations: Operation[] = [o];
  for (let debut = 0; debut < 2 * PAS_PAR_MOITIE; debut += PAS_PAR_VARIATION) {
    const lui = Array.from({ length: PAS_PAR_VARIATION }, (_, i) => siens[debut + i] ?? PAS_VIDE);
    const prete = q.pistes[vers]?.pas.slice(debut, debut + PAS_PAR_VARIATION).some(actif) ?? false;
    if (!lui.some(actif) && prete) operations.push({ op: 'poser_pas', tranche: vers, rang: debut, pas: lui });
  }
  return { op: 'ensemble', nom: 'changer_sorte', operations };
}
