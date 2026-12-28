// Ce qu'on écrit dans COMPO, sans écran : la phrase que joue un bras, ce qu'elle porte à chaque pas, et ce que devient son
// motif quand on pose, ôte, allonge, pousse, copie, colle ou double. Des fonctions pures : un motif d'avant, celui d'après.
//
// Une phrase se lit depuis la variation qui joue (modele/variations.ts) : son pas k est celui que joue le moteur au pas k de
// la boucle. Un motif, lui, est les soixante-quatre pas écrits. « ecrit(v, k) » mène de l'un à l'autre.
//
// Quatre sortes, un seul code :
//   note      une mélodie, une basse qui joue ses notes : une ligne par note de la gamme
//   degre     une basse qui suit l'accord : une ligne par degré
//   accord    les accords, l'arpège : une seule rangée, la hauteur est la force
//   tranche   une boucle attrapée (modele/boucle.ts) : une rangée, chaque pas y joue une de ses huit tranches
//
// Un geste repart toujours du motif d'où il est parti, jamais de ce qu'il vient d'écrire : une note poussée par-dessus une
// autre la rend intacte si l'on revient.
import { borner, NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  estUneBoucle,
  estUnKit,
  longueurDuMotif,
  mesuresDeLaBoucle,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  pasEcrit,
  valeurParmi,
  VARIATIONS_PAR_PISTE,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
} from '../../../modele';
import { FORCES } from '../../ecrans/morceau/force';
import { echelon, gammeDe, noteDeLEchelon, type Gamme } from '../../ecrans/morceau/gamme';
import { Partition } from '../../ecrans/pas/partition';

export type Sorte = 'note' | 'degre' | 'accord' | 'tranche';

/** Un pas écrit, et dans une boucle la tranche qu'il joue (0 à 7) ; ailleurs, 0. */
export interface Ecrit {
  readonly p: Pas;
  readonly fut: number;
}
/** Les soixante-quatre pas d'un bras, dans l'ordre où ils sont écrits. */
export type Motif = readonly Ecrit[];
const RIEN: Ecrit = { p: PAS_VIDE, fut: 0 };

export interface Vue {
  readonly tranche: number;
  readonly sorte: Sorte;
  /** La variation d'où part la phrase, et ce qu'on en montre : des mesures entières. */
  readonly depart: number;
  readonly n: number;
  /** Ce que la boucle en lit : le reste est écrit, et ne joue pas. */
  readonly lus: number;
  readonly motif: Motif;
  readonly gamme: Gamme;
  /** Ce qui s'ajoute à la note écrite pour faire celle qu'on entend. */
  readonly plus: number;
  /** Ce que dure une tranche d'une boucle, en pas. */
  readonly tenue: number;
}
/** Ce qui joue à un pas de la phrase. */
export interface Note {
  readonly k: number;
  /** En pas, coupée au bout de la phrase. */
  readonly duree: number;
  readonly velocite: number;
  readonly chance: number;
  readonly roulement: number;
  readonly verrou: boolean;
  /** Celle qu'on entend (« note »), le degré (« degre »), la tranche ; 0 pour un accord. */
  readonly hauteur: number;
}

const IDS = {
  pas: { actif: 'pas.actif', velocite: 'pas.velocite', chance: 'pas.chance', roulement: 'pas.roulement', decalage: 'pas.decalage' }, // prettier-ignore
  frappe: { actif: 'frappe.actif', velocite: 'frappe.velocite', chance: 'frappe.chance', roulement: 'frappe.roulement', decalage: 'frappe.decalage' }, // prettier-ignore
} as const satisfies Record<string, Record<string, IdReglage>>;
export const idsDe = (s: Sorte): (typeof IDS)['pas' | 'frappe'] => (s === 'tranche' ? IDS.frappe : IDS.pas);

export const lire = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
const avec = (e: Ecrit, v: Readonly<Partial<Record<IdReglage, number>>>): Ecrit => ({
  ...e,
  p: { ...e.p, reglages: { ...e.p.reglages, ...v } },
});

/** null : un kit (S611), ou pas de bras. */
export function voir(p: Projet, tranche: number, depart: number): Vue | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const boucle = estUneBoucle(p, tranche);
  if (estUnKit(tranche, piste) && !boucle) return null;
  const lus = longueurDuMotif(piste);
  const part = new Partition(p.morceau, piste, tranche);
  return {
    tranche,
    sorte: boucle ? 'tranche' : part.hauteur,
    depart,
    n: Math.ceil(lus / PAS_PAR_VARIATION) * PAS_PAR_VARIATION,
    lus,
    motif: boucle ? motifDUneBoucle(piste) : piste.pas.map((x) => ({ p: x, fut: 0 })),
    gamme: gammeDe(p),
    plus: part.plus,
    tenue: boucle ? (mesuresDeLaBoucle(p, tranche) * PAS_PAR_VARIATION) / NOMBRES.futs : 1,
  };
}
/** À chaque pas, la première de ses tranches qui y joue : elles se coupent l'une l'autre, une seule s'entend. */
const motifDUneBoucle = (piste: Piste): Motif =>
  Array.from({ length: NOMBRES.pas }, (_, w) => {
    const fut = piste.futs.findIndex((f) => lire(f.frappes[w] ?? PAS_VIDE, 'frappe.actif') !== 0);
    return fut < 0 ? RIEN : { p: piste.futs[fut]?.frappes[w] ?? PAS_VIDE, fut };
  });

export const ecrit = (v: Vue, k: number): number => pasEcrit(v.depart, k);
export const auPas = (v: Vue, k: number): Ecrit => v.motif[ecrit(v, k)] ?? RIEN;
export const joue = (v: Vue, e: Ecrit): boolean => lire(e.p, idsDe(v.sorte).actif) !== 0;
/** Le rang de ce pas pour une adresse. */
export const rangDe = (v: Vue, k: number): number =>
  (v.sorte === 'tranche' ? auPas(v, k).fut * NOMBRES.pas : 0) + ecrit(v, k);

export function notes(v: Vue): readonly Note[] {
  const ids = idsDe(v.sorte);
  const l: Note[] = [];
  for (let k = v.n - 1; k >= 0; k--) {
    const e = auPas(v, k);
    if (!joue(v, e)) continue;
    // Une tranche s'arrête à la suivante ; une note, elle, dit sa durée.
    const duree = v.sorte === 'tranche' ? Math.min(v.tenue, (l.at(-1)?.k ?? v.n) - k) : lire(e.p, 'pas.duree');
    l.push({
      k,
      duree: Math.min(Math.max(duree, 1), v.n - k),
      velocite: lire(e.p, ids.velocite),
      chance: lire(e.p, ids.chance),
      roulement: lire(e.p, ids.roulement),
      verrou: Object.keys(e.p.verrous).length > 0,
      hauteur: hauteurDe(v, e),
    });
  }
  return l.reverse();
}
function hauteurDe(v: Vue, e: Ecrit): number {
  if (v.sorte === 'note') return borneNote(lire(e.p, 'pas.note') + v.plus);
  if (v.sorte === 'degre') return lire(e.p, 'pas.degre');
  return v.sorte === 'tranche' ? e.fut : 0;
}
const borneNote = (n: number): number => Math.min(Math.max(n, 0), 127);

// --- Les lignes ---------------------------------------------------------------------------------------------------

/** Les degrés d'une basse, du plus aigu au plus grave : l'octave, la septième, la quinte, la tierce, la fondamentale, la
 * quinte d'en dessous. Le rang de « pas.degre ». */
export const DEGRES = [4, 3, 2, 1, 0, 5] as const;

/** La ligne d'une hauteur, comptée du haut ; « haut » : l'échelon de la première. Hors de la gamme, une fraction. */
export function ligneDe(v: Vue, haut: number, hauteur: number): number {
  if (v.sorte === 'note') return haut - echelon(v.gamme, hauteur);
  return v.sorte === 'degre' ? DEGRES.indexOf(hauteur as (typeof DEGRES)[number]) : 0;
}
/** Ce que joue cette ligne : la note qu'on entend, ou le degré. */
export function hauteurDeLaLigne(v: Vue, haut: number, l: number): number {
  if (v.sorte === 'note') return borneNote(noteDeLEchelon(v.gamme, haut - l));
  return v.sorte === 'degre' ? (DEGRES[l] ?? 0) : 0;
}
export const estLaTonique = (v: Vue, haut: number, l: number): boolean =>
  v.sorte === 'note' ? (((haut - l) % 7) + 7) % 7 === 0 : DEGRES[l] === 0;

/** La première ligne d'où l'on voit toutes ces notes, au plus près de « avant » ; trop étendues : le plus possible, par le
 * haut. Rien à montrer : la tonique du milieu du clavier est au tiers du bas. La règle de l'iPhone (../../bras/grille/loi.ts),
 * pour autant de lignes qu'on veut. */
export function cadrer(gamme: Gamme, hauteurs: readonly number[], avant: number | null, lignes: number): number {
  if (hauteurs.length === 0)
    return borneHaut(gamme, avant ?? echelon(gamme, 60 + gamme.tonique) + Math.ceil((lignes * 2) / 3), lignes);
  const e = hauteurs.map((n) => echelon(gamme, n));
  const [bas, cime] = [Math.floor(Math.min(...e)), Math.ceil(Math.max(...e))];
  // Une ligne d'air de chaque côté, quand elle y tient.
  const air = cime - bas + 3 <= lignes ? 1 : 0;
  const [mini, maxi] = [cime + air, bas - air + lignes - 1];
  if (maxi < mini) return borneHaut(gamme, mini, lignes);
  return borneHaut(
    gamme,
    avant === null ? Math.ceil((mini + maxi) / 2) : Math.min(Math.max(avant, mini), maxi),
    lignes,
  );
}
export function borneHaut(gamme: Gamme, haut: number, lignes: number): number {
  const [creux, sommet] = [Math.ceil(echelon(gamme, 0)), Math.floor(echelon(gamme, 127))];
  return Math.min(Math.max(Math.round(haut), creux + lignes - 1), sommet);
}

/** Celle qui est à ce pas, sa durée comprise ; « l » : sur cette ligne seulement, en fraction (0,5 : son milieu). */
export function sous(v: Vue, k: number, haut = 0, l: number | null = null): Note | null {
  const col = Math.floor(k);
  // Une note qui commence cache la fin de celle d'avant.
  const ici = (x: Note): boolean => col >= x.k && col < x.k + x.duree;
  const surElle = (x: Note): boolean => l === null || Math.abs(ligneDe(v, haut, x.hauteur) + 0.5 - l) <= 0.5;
  return notes(v).findLast((x) => ici(x) && surElle(x)) ?? null;
}
/** Celles que touche ce rectangle : de « k0 » à « k1 » compris, et d'une ligne à l'autre ; null : toutes. */
export const dedans = (
  v: Vue,
  haut: number,
  [k0, k1]: readonly [number, number],
  lignes: readonly [number, number] | null,
): readonly number[] =>
  notes(v)
    .filter((x) => x.k <= k1 && x.k + x.duree > k0)
    .filter((x) => {
      const l = Math.round(ligneDe(v, haut, x.hauteur));
      return lignes === null || (l >= lignes[0] && l <= lignes[1]);
    })
    .map((x) => x.k);

// --- Ce que devient le motif -------------------------------------------------------------------------------------

const changer = (v: Vue, motif: Motif, ks: readonly number[], f: (e: Ecrit, k: number) => Ecrit): Motif => {
  const quoi = new Map(ks.map((k) => [ecrit(v, k), k]));
  return motif.map((e, w) => {
    const k = quoi.get(w);
    return k === undefined ? e : f(e, k);
  });
};

/** Pose à ce pas : cette hauteur, cette force. Un pas sans note qui porte des verrous les garde. */
export function poser(v: Vue, k: number, hauteur: number, velocite: number = FORCES.fort): Motif {
  const ids = idsDe(v.sorte);
  const h = v.sorte === 'note' ? { 'pas.note': hauteur - v.plus } : v.sorte === 'degre' ? { 'pas.degre': hauteur } : {};
  return changer(v, v.motif, [k], (e) => ({
    p: { ...e.p, reglages: { [ids.actif]: 1, [ids.velocite]: velocite, ...h } },
    fut: v.sorte === 'tranche' ? hauteur : 0,
  }));
}
/** Une note s'en va avec tout ce qu'elle portait. */
export const oter = (v: Vue, ks: readonly number[]): Motif => changer(v, v.motif, ks, () => RIEN);

/** Elles durent « d » pas de plus, sans passer le bout de la phrase. */
export const allonger = (v: Vue, ks: readonly number[], d: number): Motif =>
  v.sorte === 'tranche' || d === 0
    ? v.motif
    : changer(v, v.motif, ks, (e, k) => {
        const l = lire(e.p, 'pas.duree');
        return avec(e, { 'pas.duree': Math.max(1, Math.min(l + d, Math.max(v.n - k, l))) });
      });

/** Ces réglages avancent de « d », chacun depuis sa valeur à lui. */
export const regler = (v: Vue, ks: readonly number[], id: IdReglage, d: number): Motif =>
  changer(v, v.motif, ks, (e) => avec(e, { [id]: borner(reglage(id), lire(e.p, id) + d) }));
export const mettre = (v: Vue, ks: readonly number[], id: IdReglage, valeur: number): Motif =>
  changer(v, v.motif, ks, (e) => avec(e, { [id]: borner(reglage(id), valeur) }));
export const changerDeTranche = (v: Vue, ks: readonly number[], fut: number): Motif =>
  changer(v, v.motif, ks, (e) => ({ ...e, fut }));

/** Cette hauteur, « dl » lignes plus haut ; null : elle n'existe pas. Hors de la gamme, elle y rentre. */
function monter(v: Vue, hauteur: number, dl: number): number | null {
  if (dl === 0) return hauteur;
  if (v.sorte === 'degre') return DEGRES[DEGRES.indexOf(hauteur as (typeof DEGRES)[number]) - dl] ?? null;
  if (v.sorte !== 'note') return hauteur;
  const e = echelon(v.gamme, hauteur);
  const n = noteDeLEchelon(v.gamme, (dl > 0 ? Math.floor(e) : Math.ceil(e)) + dl);
  return n < 0 || n > 127 || n - v.plus < 0 || n - v.plus > 127 ? null : n;
}
/** Toutes avancent de « dk » pas et montent de « dl » lignes ; elles couvrent ce qu'elles trouvent. null : l'une d'elles
 * sortirait de la phrase ou du clavier, et rien ne bouge. */
export function pousser(v: Vue, ks: readonly number[], dk: number, dl: number): Motif | null {
  if (ks.some((k) => k + dk < 0 || k + dk >= v.n)) return null;
  const portees: (readonly [number, Ecrit])[] = [];
  for (const k of ks) {
    const e = auPas(v, k);
    const h = monter(v, hauteurDe(v, e), dl);
    if (h === null) return null;
    const p = dl === 0 ? {} : v.sorte === 'note' ? { 'pas.note': h - v.plus } : v.sorte === 'degre' ? { 'pas.degre': h } : {}; // prettier-ignore
    portees.push([ecrit(v, k + dk), avec(e, p)]);
  }
  const la = new Map(portees);
  return oter(v, ks).map((e, w) => la.get(w) ?? e);
}

// --- Copier, coller, doubler ---------------------------------------------------------------------------------------

export interface Presse {
  readonly sorte: Sorte;
  /** Le pas de la première, et ce que toutes couvrent. */
  readonly de: number;
  readonly long: number;
  readonly pas: readonly { readonly ecart: number; readonly e: Ecrit }[];
}
export function copier(v: Vue, ks: readonly number[]): Presse | null {
  if (ks.length === 0) return null;
  const de = Math.min(...ks);
  return {
    sorte: v.sorte,
    de,
    long: Math.max(...ks) - de + 1,
    pas: ks.map((k) => ({ ecart: k - de, e: auPas(v, k) })),
  };
}
/** Colle au pas « ou » ; ce qui passerait le bout de la phrase n'y est pas. Rend aussi où sont les copies. */
export function coller(v: Vue, x: Presse, ou: number): { readonly motif: Motif; readonly ks: readonly number[] } {
  const la = new Map(x.pas.filter((q) => ou + q.ecart < v.n).map((q) => [ou + q.ecart, q.e]));
  const ks = [...la.keys()];
  return { motif: changer(v, v.motif, ks, (e, k) => la.get(k) ?? e), ks };
}
/** À combien de là va la copie : au temps, à la mesure, selon ce qu'on a pris. */
export const ecartDeDoublage = (long: number): number => [4, 8, 16, 32].find((x) => x >= long) ?? NOMBRES.pas;

// --- Les mesures ------------------------------------------------------------------------------------------------------

/** Ce pas joue, ou porte un réglage à lui. Un pas vide venu de la DS garde la note qu'il aurait : ce n'est pas écrit. */
const compte = (p: Pas, actif: IdReglage): boolean => lire(p, actif) !== 0 || Object.keys(p.verrous).length > 0;
/** Y a-t-il quelque chose d'écrit dans cette variation, de 0 à 3 ? */
export function estEcrite(piste: Piste, variation: number): boolean {
  const de = variation * PAS_PAR_VARIATION;
  const quelqueChose = (l: readonly Pas[], actif: IdReglage): boolean =>
    l.slice(de, de + PAS_PAR_VARIATION).some((p) => compte(p, actif));
  return piste.futs.length > 0
    ? piste.futs.some((f) => quelqueChose(f.frappes, 'frappe.actif'))
    : quelqueChose(piste.pas, 'pas.actif');
}
/** La même question pour une mesure de la phrase. */
const vide = (v: Vue, m: number): boolean =>
  !Array.from({ length: PAS_PAR_VARIATION }, (_, j) => auPas(v, m * PAS_PAR_VARIATION + j)).some(({ p }) =>
    compte(p, idsDe(v.sorte).actif),
  );
/** La phrase fait « m » mesures. Une mesure vide qu'elle gagne redit la phrase ; une mesure écrite se joue telle quelle.
 * Raccourcir n'efface rien. */
export function faireMesures(v: Vue, m: number): { readonly v: Vue; readonly motif: Motif } {
  const apres: Vue = { ...v, n: m * PAS_PAR_VARIATION, lus: m * PAS_PAR_VARIATION };
  const avant = v.n / PAS_PAR_VARIATION;
  let { motif } = v;
  for (let i = avant; i < m; i++) {
    if (!vide(apres, i)) continue;
    const ks = Array.from({ length: PAS_PAR_VARIATION }, (_, j) => i * PAS_PAR_VARIATION + j);
    motif = changer(apres, motif, ks, (_, k) => auPas(v, k % v.n));
  }
  return { v: { ...apres, motif }, motif };
}
export const MESURES = [1, 2, VARIATIONS_PAR_PISTE] as const;

// --- L'opération du modèle ---------------------------------------------------------------------------------------------

/** Ce qui mène le bras d'un motif à l'autre ; rien : ils sont pareils. */
export function versCela(v: Vue, avant: Motif, apres: Motif): Operation[] {
  const pose = (rang: number, p: Pas): Operation => ({ op: 'poser_pas', tranche: v.tranche, rang, pas: [p] });
  return apres.flatMap((e, w): Operation[] => {
    const a = avant[w] ?? RIEN;
    if (a.p === e.p && a.fut === e.fut) return [];
    if (v.sorte !== 'tranche') return [pose(w, e.p)];
    const [de, vers] = [a.fut * NOMBRES.pas + w, e.fut * NOMBRES.pas + w];
    if (e.p === PAS_VIDE) return [pose(de, PAS_VIDE)];
    // La tranche qu'il ne joue plus se tait.
    return de === vers || a.p === PAS_VIDE ? [pose(vers, e.p)] : [pose(de, PAS_VIDE), pose(vers, e.p)];
  });
}
export const enUne = (nom: string, operations: readonly Operation[]): Operation | null =>
  operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom, operations };
