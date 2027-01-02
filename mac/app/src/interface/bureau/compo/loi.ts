// Ce qu'on écrit dans COMPO, sans écran : la phrase que joue un bras, ce qu'elle porte à chaque pas, et ce que devient son
// motif quand on pose, ôte, allonge, pousse, copie, colle ou double. Des fonctions pures : un motif d'avant, celui d'après.
//
// Une phrase se lit depuis la variation qui joue (modele/variations.ts) : son pas k est celui que joue le moteur au pas k de
// la boucle. Un motif, lui, est les soixante-quatre pas écrits. « ecrit(v, k) » mène de l'un à l'autre.
//
// Une « case » nomme un pas à l'écran : pour un kit, 128 par fût (fût × 128 + pas) ; ailleurs, le pas lui-même.
//
// Cinq sortes, un seul code :
//   note      une mélodie, une basse qui joue ses notes : une ligne par note de la gamme
//   degre     une basse qui suit l'accord : une ligne par degré
//   accord    les accords, l'arpège : une seule rangée, la hauteur est la force
//   kit       huit fûts, une ligne chacun ; chaque fût tourne à sa longueur à lui (modele/futs/longueur.ts)
//   tranche   une boucle attrapée (modele/boucle.ts) : une rangée, chaque pas y joue une de ses huit tranches
//
// Un geste repart toujours du motif d'où il est parti, jamais de ce qu'il vient d'écrire : une note poussée par-dessus une
// autre la rend intacte si l'on revient.
import { ecartDe } from '../../bras/boucle/loi';
import { borner, NOMBRES, reglage, type IdReglage } from '../../../gen/registre';
import {
  deLaTenue,
  differences,
  estUneBoucle,
  boutDuMotif,
  estUnKit,
  longueurDuMotif,
  longueursDesFuts,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  pasEcrit,
  plusLoin,
  tenueDe,
  valeurParmi,
  type Operation,
  type Pas,
  type Piste,
  type Projet,
  rangDeFrappe,
  PAS_PAR_MOITIE,
} from '../../../modele';
import { FORCES } from '../../ecrans/morceau/force';
import { echelon, gammeDe, noteDeLEchelon, type Gamme } from '../../ecrans/morceau/gamme';
import { Partition } from '../../ecrans/pas/partition';

export type Sorte = 'note' | 'degre' | 'accord' | 'tranche' | 'kit';

/** Un pas écrit, et dans une boucle la tranche qu'il joue (0 à 7) ; ailleurs, 0. */
export interface Ecrit {
  readonly p: Pas;
  readonly fut: number;
}
/** Les cent vingt-huit pas d'un bras, dans l'ordre où ils sont écrits ; pour un kit, cent vingt-huit par fût, à la suite. */
export type Motif = readonly Ecrit[];
const RIEN: Ecrit = { p: PAS_VIDE, fut: 0 };

export interface Vue {
  readonly tranche: number;
  /** La section qu'on écrit (COMPOSE) ; null : la lettre qui joue, quelle que soit la section (COMPO). */
  readonly section: number | null;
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
  /** Elle montre une proposition qui attend KEEP (IDEA, SPREAD, VARY, le dé), et non ce qui est écrit. */
  readonly propose?: boolean;
  /** Ce que dure une tranche d'une boucle, en pas. */
  readonly tenue: number;
  /** Au bout de combien de pas recommence chaque fût d'un kit ; vide ailleurs. */
  readonly longueurs: readonly number[];
}
/** Ce qui joue à un pas de la phrase. */
export interface Note {
  /** Sa case. */
  readonly c: number;
  readonly k: number;
  /** Ce qu'elle tient, en pas, coupé au bout de la phrase ; sous un pas, une part : 0.4. */
  readonly duree: number;
  readonly velocite: number;
  readonly chance: number;
  readonly roulement: number;
  readonly verrou: boolean;
  /** Quand elle joue (pas.condition, frappe.condition) ; 0 : à chaque tour. */
  readonly condition: number;
  /** Celle qu'on entend (« note »), le degré (« degre »), la tranche, le fût ; 0 pour un accord. */
  readonly hauteur: number;
}

const IDS = {
  pas: { actif: 'pas.actif', velocite: 'pas.velocite', chance: 'pas.chance', roulement: 'pas.roulement', decalage: 'pas.decalage', condition: 'pas.condition' }, // prettier-ignore
  frappe: { actif: 'frappe.actif', velocite: 'frappe.velocite', chance: 'frappe.chance', roulement: 'frappe.roulement', decalage: 'frappe.decalage', condition: 'frappe.condition' }, // prettier-ignore
} as const satisfies Record<string, Record<string, IdReglage>>;
export const idsDe = (s: Sorte): (typeof IDS)['pas' | 'frappe'] =>
  s === 'tranche' || s === 'kit' ? IDS.frappe : IDS.pas;

export const lire = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
const avec = (e: Ecrit, v: Readonly<Partial<Record<IdReglage, number>>>): Ecrit => ({
  ...e,
  p: { ...e.p, reglages: { ...e.p.reglages, ...v } },
});

/** null : pas de bras. */
export function voir(p: Projet, tranche: number, depart: number, section: number | null = null): Vue | null {
  const piste = p.pistes[tranche];
  if (piste === undefined) return null;
  const boucle = estUneBoucle(p, tranche);
  const kit = !boucle && estUnKit(tranche, piste);
  const lus = longueurDuMotif(piste);
  const part = new Partition(p.morceau, piste, tranche);
  return {
    tranche,
    section,
    sorte: boucle ? 'tranche' : kit ? 'kit' : part.hauteur,
    depart,
    // Un fût plus long que le motif se montre jusqu'au bout.
    n: Math.ceil((kit ? boutDuMotif(piste) : lus) / PAS_PAR_VARIATION) * PAS_PAR_VARIATION,
    lus,
    motif: boucle
      ? motifDUneBoucle(piste)
      : (kit ? piste.futs.flatMap((f) => f.frappes) : piste.pas).map((x) => ({ p: x, fut: 0 })),
    gamme: gammeDe(p),
    plus: part.plus,
    tenue: boucle ? ecartDe(p, tranche) : 1,
    longueurs: kit ? longueursDesFuts(piste) : [],
  };
}
/** À chaque pas, la première de ses tranches qui y joue : elles se coupent l'une l'autre, une seule s'entend. */
const motifDUneBoucle = (piste: Piste): Motif =>
  Array.from({ length: NOMBRES.pas }, (_, w) => {
    const fut = piste.futs.findIndex((f) => lire(f.frappes[w] ?? PAS_VIDE, 'frappe.actif') !== 0);
    return fut < 0 ? RIEN : { p: piste.futs[fut]?.frappes[w] ?? PAS_VIDE, fut };
  });

/** Une rangée du motif tient ses cent vingt-huit pas. */
const P = NOMBRES.pas;
export const futDe = (c: number): number => Math.floor(c / P);
export const pasDe = (c: number): number => c % P;
export const caseDe = (fut: number, k: number): number => fut * P + k;
/** Combien de pas de cette rangée se lisent : au-delà, elle recommence. */
const lueDe = (v: Vue, fut: number): number => (v.sorte === 'kit' ? Math.min(v.longueurs[fut] ?? v.n, v.n) : v.n);
/** La case qu'on lit à ce pas d'un fût : passé sa longueur, une des premières. */
export const lue = (v: Vue, fut: number, k: number): number => caseDe(fut, k % Math.max(lueDe(v, fut), 1));

export const ecrit = (v: Vue, c: number): number =>
  caseDe(futDe(c), pasEcrit(v.depart, pasDe(c), tourDans(v, futDe(c))));
const tourDans = (v: Vue, fut: number): number =>
  Math.max(v.lus, v.longueurs[fut] ?? 0) > PAS_PAR_MOITIE ? NOMBRES.pas : PAS_PAR_MOITIE;
export const auPas = (v: Vue, c: number): Ecrit => v.motif[ecrit(v, c)] ?? RIEN;
/** Le fût dont la boucle porte ce pas : celui d'un coup, la tranche d'une boucle ; rien pour un instrument. */
export const futJoue = (v: Vue, c: number): number | undefined =>
  v.sorte === 'kit' ? futDe(c) : v.sorte === 'tranche' ? auPas(v, c).fut : undefined;
export const joue = (v: Vue, e: Ecrit): boolean => lire(e.p, idsDe(v.sorte).actif) !== 0;
/** Le rang de ce pas pour une adresse. */
export const rangDe = (v: Vue, c: number): number => {
  const e = ecrit(v, c);
  if (v.sorte === 'tranche') return rangDeFrappe(auPas(v, c).fut, pasDe(e));
  return v.sorte === 'kit' ? rangDeFrappe(futDe(e), pasDe(e)) : e;
};

export function notes(v: Vue): readonly Note[] {
  const ids = idsDe(v.sorte);
  const toutes: Note[] = [];
  for (let f = 0; f < (v.sorte === 'kit' ? NOMBRES.futs : 1); f++) {
    const l: Note[] = [];
    for (let k = lueDe(v, f) - 1; k >= 0; k--) {
      const c = caseDe(f, k);
      const e = auPas(v, c);
      if (!joue(v, e)) continue;
      // Une tranche s'arrête à la suivante ; une note, elle, dit sa durée ; un coup n'en a pas.
      const duree =
        v.sorte === 'kit'
          ? 1
          : v.sorte === 'tranche'
            ? Math.min(v.tenue, (l.at(-1)?.k ?? v.n) - k)
            : tenueDe(e.p.reglages);
      l.push({
        c,
        k,
        duree: Math.min(duree, v.n - k),
        velocite: lire(e.p, ids.velocite),
        chance: lire(e.p, ids.chance),
        roulement: lire(e.p, ids.roulement),
        verrou: Object.keys(e.p.verrous).length > 0,
        condition: lire(e.p, ids.condition),
        hauteur: v.sorte === 'kit' ? f : hauteurDe(v, e),
      });
    }
    toutes.push(...l.reverse());
  }
  return toutes;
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
  if (v.sorte === 'kit') return hauteur;
  return v.sorte === 'degre' ? DEGRES.indexOf(hauteur as (typeof DEGRES)[number]) : 0;
}
/** Ce que joue cette ligne : la note qu'on entend, le degré, le fût. */
export function hauteurDeLaLigne(v: Vue, haut: number, l: number): number {
  if (v.sorte === 'note') return borneNote(noteDeLEchelon(v.gamme, haut - l));
  if (v.sorte === 'kit') return l;
  return v.sorte === 'degre' ? (DEGRES[l] ?? 0) : 0;
}
export const estLaTonique = (v: Vue, haut: number, l: number): boolean =>
  v.sorte === 'note' ? (((haut - l) % 7) + 7) % 7 === 0 : v.sorte === 'degre' && DEGRES[l] === 0;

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
/** Les cases de celles que touche ce rectangle : de « k0 » à « k1 » compris, et d'une ligne à l'autre ; null : toutes. */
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
    .map((x) => x.c);

// --- Ce que devient le motif -------------------------------------------------------------------------------------

const changer = (v: Vue, motif: Motif, cs: readonly number[], f: (e: Ecrit, c: number) => Ecrit): Motif => {
  const quoi = new Map(cs.map((c) => [ecrit(v, c), c]));
  return motif.map((e, w) => {
    const c = quoi.get(w);
    return c === undefined ? e : f(e, c);
  });
};

/** Pose dans cette case : cette hauteur, cette force. Un pas sans note qui porte des verrous les garde. */
export function poser(v: Vue, c: number, hauteur: number, velocite: number = FORCES.fort): Motif {
  const ids = idsDe(v.sorte);
  const h = v.sorte === 'note' ? { 'pas.note': hauteur - v.plus } : v.sorte === 'degre' ? { 'pas.degre': hauteur } : {};
  return changer(v, v.motif, [c], (e) => ({
    p: { ...e.p, reglages: { [ids.actif]: 1, [ids.velocite]: velocite, ...h } },
    fut: v.sorte === 'tranche' ? hauteur : 0,
  }));
}
/** Une note s'en va avec tout ce qu'elle portait. */
export const oter = (v: Vue, cs: readonly number[]): Motif => changer(v, v.motif, cs, () => RIEN);

/** Chacune tient ce que dit « f » de ce qu'elle tenait, sans passer le bout de la phrase. */
const tenir = (v: Vue, cs: readonly number[], f: (t: number) => number): Motif =>
  v.sorte === 'tranche' || v.sorte === 'kit'
    ? v.motif
    : changer(v, v.motif, cs, (e, k) => {
        const t = tenueDe(e.p.reglages);
        const vers = Math.min(f(t), Math.max(v.n - k, t));
        return vers === t ? e : avec(e, deLaTenue(vers));
      });
/** LENGTH avance de « d » crans, chacune depuis la sienne : des pas, et sous un pas des dixièmes (modele/tenue.ts). */
export const cranter = (v: Vue, cs: readonly number[], d: number): Motif =>
  d === 0 ? v.motif : tenir(v, cs, (t) => plusLoin(t, d));
/** Elles tiennent toutes tant de pas ; sous un pas, des dixièmes. */
export const tenirCela = (v: Vue, cs: readonly number[], t: number): Motif =>
  tenir(v, cs, () => (t < 1 ? Math.max(Math.round(t * 10), 1) / 10 : Math.round(t)));
/** Leur bout va « d » colonnes plus loin : elles tiennent des pas entiers, un au moins. « exact » : ce que la souris a fait
 * du chemin ; ramené dans son premier pas, le bout s'y arrête au dixième. */
export const allonger = (v: Vue, cs: readonly number[], d: number, exact: number | null = null): Motif =>
  tenir(v, cs, (t) => {
    if (exact !== null && t + exact < 1) return Math.max(Math.round((t + exact) * 10), 1) / 10;
    return d === 0 ? t : Math.max(Math.ceil(t) + d, 1);
  });

/** Ces réglages avancent de « d », chacun depuis sa valeur à lui. */
export const regler = (v: Vue, cs: readonly number[], id: IdReglage, d: number): Motif =>
  changer(v, v.motif, cs, (e) => avec(e, { [id]: borner(reglage(id), lire(e.p, id) + d) }));
export const mettre = (v: Vue, cs: readonly number[], id: IdReglage, valeur: number): Motif =>
  changer(v, v.motif, cs, (e) => avec(e, { [id]: borner(reglage(id), valeur) }));
export const changerDeTranche = (v: Vue, cs: readonly number[], fut: number): Motif =>
  changer(v, v.motif, cs, (e) => ({ ...e, fut }));

/** Cette hauteur, « dl » lignes plus haut ; null : elle n'existe pas. Hors de la gamme, elle y rentre. */
function monter(v: Vue, hauteur: number, dl: number): number | null {
  if (dl === 0) return hauteur;
  if (v.sorte === 'degre') return DEGRES[DEGRES.indexOf(hauteur as (typeof DEGRES)[number]) - dl] ?? null;
  if (v.sorte !== 'note') return hauteur;
  const e = echelon(v.gamme, hauteur);
  const n = noteDeLEchelon(v.gamme, (dl > 0 ? Math.floor(e) : Math.ceil(e)) + dl);
  return n < 0 || n > 127 || n - v.plus < 0 || n - v.plus > 127 ? null : n;
}
/** Où va cette case, poussée de « dk » pas et de « dl » lignes : seul un kit change de rangée. */
export const pousseeDe = (v: Vue, c: number, dk: number, dl: number): number =>
  c + dk - (v.sorte === 'kit' ? caseDe(dl, 0) : 0);
/** Toutes avancent de « dk » pas et montent de « dl » lignes ; elles couvrent ce qu'elles trouvent. null : l'une d'elles
 * sortirait de la phrase, du clavier ou du kit, et rien ne bouge. */
export function pousser(v: Vue, cs: readonly number[], dk: number, dl: number): Motif | null {
  const portees: (readonly [number, Ecrit])[] = [];
  for (const c of cs) {
    const [f, k] = [futDe(c) - (v.sorte === 'kit' ? dl : 0), pasDe(c) + dk];
    if (f < 0 || f >= NOMBRES.futs || k < 0 || k >= lueDe(v, f)) return null;
    const e = auPas(v, c);
    const h = v.sorte === 'kit' ? 0 : monter(v, hauteurDe(v, e), dl);
    if (h === null) return null;
    const p = dl === 0 ? {} : v.sorte === 'note' ? { 'pas.note': h - v.plus } : v.sorte === 'degre' ? { 'pas.degre': h } : {}; // prettier-ignore
    portees.push([ecrit(v, caseDe(f, k)), avec(e, p)]);
  }
  const la = new Map(portees);
  return oter(v, cs).map((e, w) => la.get(w) ?? e);
}

/** Les mêmes, en laissant celles d'où l'on part : tirer en tenant ⌥. Au départ, rien n'est copié. null : comme « pousser ». */
export function copierVers(v: Vue, cs: readonly number[], dk: number, dl: number): Motif | null {
  if (dk === 0 && dl === 0) return v.motif;
  const motif = pousser(v, cs, dk, dl);
  if (motif === null) return null;
  const la = new Set(cs.map((c) => ecrit(v, pousseeDe(v, c, dk, dl))));
  const de = new Set(cs.map((c) => ecrit(v, c)));
  return motif.map((e, w) => (de.has(w) && !la.has(w) ? (v.motif[w] ?? e) : e));
}

/** Le même pas, qu'une valeur d'office y soit écrite ou non : 100 dit deux fois. Un verrou, lui, tient même à cette valeur. */
export function memePas(a: Pas, b: Pas): boolean {
  if (a === b) return true;
  const ids = new Set([...Object.keys(a.reglages), ...Object.keys(b.reglages)]) as ReadonlySet<IdReglage>;
  for (const id of ids) if (lire(a, id) !== lire(b, id)) return false;
  return differences({ ...a, reglages: {} }, { ...b, reglages: {} }).length === 0;
}
/** Ce motif, où chaque pas revenu à ce qu'il était au départ du geste est celui du départ, et non un autre qui le redit. */
export const revenus = (v: Vue, motif: Motif): Motif =>
  motif === v.motif
    ? motif
    : motif.map((e, w) => {
        const de = v.motif[w];
        return de !== undefined && de.fut === e.fut && memePas(de.p, e.p) ? de : e;
      });

/** La phrase de « v », écrite là où la lit « la » : le même bras, parti d'une autre lettre. Rien d'autre n'y bouge. */
export function porter(v: Vue, motif: Motif, la: Vue): Motif {
  const ecrits = new Map(toutesLesCases(v).map((c) => [ecrit(la, c), motif[ecrit(v, c)] ?? RIEN]));
  // Recopié, un pas n'est plus le même objet : ce qui est déjà pareil ne se récrit pas.
  return la.motif.map((e, w) => {
    const x = ecrits.get(w);
    return x === undefined || (x.fut === e.fut && differences(x.p, e.p).length === 0) ? e : x;
  });
}

// --- Copier, coller, doubler ---------------------------------------------------------------------------------------

export interface Presse {
  readonly sorte: Sorte;
  /** Le pas de la première, et ce que toutes couvrent. */
  readonly de: number;
  readonly long: number;
  readonly pas: readonly { readonly fut: number; readonly ecart: number; readonly e: Ecrit }[];
}
export function copier(v: Vue, cs: readonly number[]): Presse | null {
  if (cs.length === 0) return null;
  const ks = cs.map(pasDe);
  const de = Math.min(...ks);
  return {
    sorte: v.sorte,
    de,
    long: Math.max(...ks) - de + 1,
    pas: cs.map((c) => ({ fut: futDe(c), ecart: pasDe(c) - de, e: auPas(v, c) })),
  };
}
/** Colle au pas « ou », chaque coup d'un kit sur son fût ; ce qui passerait le bout de la phrase n'y est pas. Rend aussi
 * les cases des copies. */
export function coller(v: Vue, x: Presse, ou: number): { readonly motif: Motif; readonly cs: readonly number[] } {
  const la = new Map(
    x.pas.filter((q) => ou + q.ecart < lueDe(v, q.fut)).map((q) => [caseDe(q.fut, ou + q.ecart), q.e]),
  );
  const cs = [...la.keys()];
  return { motif: changer(v, v.motif, cs, (e, c) => la.get(c) ?? e), cs };
}
/** À combien de là va la copie : au temps, à la mesure, selon ce qu'on a pris. */
export const ecartDeDoublage = (long: number): number => [4, 8, 16, 32, 64].find((x) => x >= long) ?? NOMBRES.pas;

// --- Les mesures ------------------------------------------------------------------------------------------------------

/** Ce pas joue, ou porte un réglage à lui. */
const compte = (p: Pas, actif: IdReglage): boolean => lire(p, actif) !== 0 || Object.keys(p.verrous).length > 0;
const rangees = (v: Vue): readonly number[] =>
  Array.from({ length: v.sorte === 'kit' ? NOMBRES.futs : 1 }, (_, f) => f);
/** Les cases d'une mesure de la phrase, toutes rangées comprises. */
const casesDe = (v: Vue, m: number): readonly number[] =>
  rangees(v).flatMap((f) => Array.from({ length: PAS_PAR_VARIATION }, (_, j) => caseDe(f, m * PAS_PAR_VARIATION + j)));
/** La même question pour une mesure de la phrase. */
const vide = (v: Vue, m: number): boolean => !casesDe(v, m).some((c) => compte(auPas(v, c).p, idsDe(v.sorte).actif));
export const toutesLesCases = (v: Vue): readonly number[] =>
  Array.from({ length: v.n / PAS_PAR_VARIATION }, (_, m) => casesDe(v, m)).flat();
/** La phrase fait « m » mesures. Une mesure vide qu'elle gagne redit la phrase ; une mesure écrite se joue telle quelle.
 * Raccourcir n'efface rien. Un fût qui a sa longueur à lui la garde. */
export function faireMesures(v: Vue, m: number): { readonly v: Vue; readonly motif: Motif } {
  const lus = m * PAS_PAR_VARIATION;
  const longueurs = v.longueurs.map((l) => (l === v.lus ? lus : l));
  const apres: Vue = { ...v, n: Math.max(lus, ...longueurs.map((l) => Math.ceil(l / PAS_PAR_VARIATION) * PAS_PAR_VARIATION)), lus, longueurs }; // prettier-ignore
  const avant = Math.max(Math.ceil(v.lus / PAS_PAR_VARIATION), 1);
  let { motif } = v;
  // Passé quatre mesures, la boucle tourne dans les huit lettres : une place d'avant peut en lire une autre.
  const memePlace = (i: number): boolean => i < avant && casesDe(v, i).every((c) => ecrit(v, c) === ecrit(apres, c));
  for (let i = 0; i < m; i++) {
    if (memePlace(i) || !vide(apres, i)) continue;
    const boucle = avant * PAS_PAR_VARIATION;
    motif = changer(apres, motif, casesDe(v, i), (_, c) => auPas(v, caseDe(futDe(c), pasDe(c) % boucle)));
  }
  return { v: { ...apres, motif }, motif };
}
export const MESURES = [1, 2, 4, 8] as const;
/** Celle de ces longueurs qu'elle fait ; null : une autre, qui se dit en pas. */
export const enMesures = (lus: number): (typeof MESURES)[number] | null =>
  MESURES.find((n) => n * PAS_PAR_VARIATION === lus) ?? null;
/** Une longueur qu'on tire : un nombre de pas entier, de un à tous. */
export const enPas = (x: number): number => Math.min(Math.max(Math.round(x), 1), NOMBRES.pas);

// --- L'opération du modèle ---------------------------------------------------------------------------------------------

/** Ce qui mène le bras d'un motif à l'autre ; rien : ils sont pareils. */
export function versCela(v: Vue, avant: Motif, apres: Motif): Operation[] {
  const pose = (rang: number, p: Pas): Operation => ({ op: 'poser_pas', tranche: v.tranche, rang, pas: [p] });
  return apres.flatMap((e, w): Operation[] => {
    const a = avant[w] ?? RIEN;
    if (a.p === e.p && a.fut === e.fut) return [];
    if (v.sorte !== 'tranche') return [pose(v.sorte === 'kit' ? rangDeFrappe(futDe(w), pasDe(w)) : w, e.p)];
    const [de, vers] = [rangDeFrappe(a.fut, w), rangDeFrappe(e.fut, w)];
    if (e.p === PAS_VIDE) return [pose(de, PAS_VIDE)];
    // La tranche qu'il ne joue plus se tait.
    return de === vers || a.p === PAS_VIDE ? [pose(vers, e.p)] : [pose(de, PAS_VIDE), pose(vers, e.p)];
  });
}
export const enUne = (nom: string, operations: readonly Operation[]): Operation | null =>
  operations.length <= 1 ? (operations[0] ?? null) : { op: 'ensemble', nom, operations };
