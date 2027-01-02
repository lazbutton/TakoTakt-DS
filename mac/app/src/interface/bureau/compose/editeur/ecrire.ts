// Écrire dans une section, sans écran (S824). On n'écrit pas dans une lettre : on écrit dans la section qu'on regarde, et son
// motif devient le sien tout seul, sans que les autres changent (chezElle, modele/sections.ts).
//
//   dansLaSection(p, section, tranche, quoi)   « quoi » reçoit le morceau où ce bras a là son motif à lui, et la lettre d'où il
//                                              part ; il rend ce qu'on y écrit. null : rien à écrire
//   ecrireLeMotif(p, v, motif)                 ce qu'un geste de la grille fait de la phrase qu'il a prise en commençant
//   porterDans(p, section, tranche, o)         ce que cette opération fait à la phrase, fait dans cette section seule
//   quiChangent(p, q, tranche, sauf)           les sections où ce bras ne s'entend plus pareil, d'un morceau à l'autre
//
// Tout rend des étapes, à faire dans l'ordre sous un même numéro de geste : la copie, la lettre, les notes, et le bras qui se
// rallume. Jamais un ensemble : le moteur apprendrait la lettre avant ses pas.
//
// Un geste repart à chaque mouvement de la phrase où il a commencé, lue dans sa lettre d'alors. Au deuxième mouvement, la
// section a la sienne : la phrase s'y porte pas à pas (porter, ../../compo/loi.ts), et la lettre partagée n'en sait rien.
import { NOMBRES, reglage, type IdReglage } from '../../../../gen/registre';
import {
  appliquer,
  auMorceau,
  BATTERIE,
  caseDuBras,
  chezElle,
  differences,
  faireJouer,
  longueurDuFut,
  longueurDuMotif,
  PAS_PAR_VARIATION,
  PAS_VIDE,
  pasEcrit,
  tourDe,
  valeurDe,
  valeurParmi,
  type Operation,
  type Pas,
  type Projet,
} from '../../../../modele';
import { enUne, porter, versCela, voir, type Motif, type Vue } from '../../compo/loi';

/** Ce qu'une écriture fait au morceau, et ce que l'écran doit en dire. */
export interface Ecrit {
  /** À faire dans l'ordre : mettre le motif à part (la copie, la lettre), écrire, rallumer. */
  readonly mise: readonly Operation[];
  readonly notes: Operation;
  readonly allume: readonly Operation[];
  /** De quoi défaire « mise » et « allume », quand le geste revient d'où il est parti. */
  readonly retour: readonly Operation[];
  /** La lettre où la section a son motif. */
  readonly depart: number;
  /** Les autres sections où ce bras ne s'entendra plus pareil. « plein » : parce qu'il n'y a plus de place. */
  readonly avec: readonly number[];
  readonly plein: boolean;
  /** Les lettres oubliées que la copie recouvre, et les sections où le bras se tait et qui les attendaient. */
  readonly recouvre: readonly number[];
  readonly attendaient: readonly number[];
}
export const lesEtapes = (e: Ecrit): readonly Operation[] => [...e.mise, e.notes, ...e.allume];

const sections = (p: Projet): readonly number[] =>
  Array.from({ length: valeurDe(p, auMorceau('morceau.nb_scenes')) }, (_, s) => s);
const leFut = (f: number): IdReglage => `scene.fut${f + 1}` as IdReglage;

// --- Ce qu'on entend ---------------------------------------------------------------------------------------------

/** Ce que lit chaque boucle de ce bras depuis cette lettre, pas après pas ; un kit en a une par fût. */
function lesBoucles(p: Projet, tranche: number, depart: number): readonly (readonly Pas[])[] {
  const piste = p.pistes[tranche];
  if (piste === undefined) return [];
  const lire = (ecrits: readonly Pas[], pas: number, tour: number): readonly Pas[] =>
    Array.from({ length: pas }, (_, k) => ecrits[pasEcrit(depart, k, tour)] ?? PAS_VIDE);
  return piste.futs.length === 0
    ? [lire(piste.pas, longueurDuMotif(piste), tourDe(piste))]
    : piste.futs.map((f, i) => lire(f.frappes, longueurDuFut(piste, i), tourDe(piste, i)));
}
const ACTIFS = [reglage('pas.actif'), reglage('frappe.actif')] as const;
const seTait = (x: Pas): boolean =>
  ACTIFS.every((r) => valeurParmi(x.reglages, r) === 0) && Object.keys(x.verrous).length === 0;
/** La DS laisse des notes sous les pas éteints : deux pas qui se taisent sont le même. */
const pareils = (a: Pas, b: Pas): boolean => a === b || (seTait(a) && seTait(b)) || differences(a, b).length === 0;
/** Deux boucles qui tournent s'entendent pareil : passé leurs deux longueurs bout à bout, elles se redisent. */
function memeBoucle(a: readonly Pas[], b: readonly Pas[]): boolean {
  const n = a.length === b.length ? a.length : a.length + b.length;
  for (let k = 0; k < n; k++) if (!pareils(a[k % a.length] ?? PAS_VIDE, b[k % b.length] ?? PAS_VIDE)) return false;
  return true;
}
/** Lu d'une lettre dans l'un, d'une autre dans l'autre, ce bras s'entend-il pareil ? */
function pareil(p: Projet, de: number, q: Projet, vers: number, tranche: number): boolean {
  const apres = lesBoucles(q, tranche, vers);
  return lesBoucles(p, tranche, de).every((l, i) => memeBoucle(l, apres[i] ?? []));
}

/** Ce que le motif dit d'autre que sa longueur et sa lettre vaut pour tout le bras, dans toutes ses sections. */
const duBras = ({ pistes }: Projet, tranche: number): object => ({
  ...pistes[tranche]?.motif,
  'motif.longueur': 0,
  'motif.depart': 0,
});
export function quiChangent(p: Projet, q: Projet, tranche: number, sauf: number | null): readonly number[] {
  if (p.pistes[tranche] === q.pistes[tranche] && p.morceau.scenes === q.morceau.scenes) return [];
  const partout = differences(duBras(p, tranche), duBras(q, tranche)).length > 0;
  const vus = new Map<string, boolean>();
  return sections(p).filter((s) => {
    const [a, b] = [caseDuBras(p, s, tranche), caseDuBras(q, s, tranche)];
    if (s === sauf || a === null || b === null || (!a.joue && !b.joue)) return false;
    if (a.joue !== b.joue || partout) return true;
    const cle = `${a.depart} ${b.depart}`;
    let change = vus.get(cle);
    if (change === undefined) vus.set(cle, (change = !pareil(p, a.depart, q, b.depart, tranche)));
    return change;
  });
}

// --- Écrire --------------------------------------------------------------------------------------------------------

/** Ce qui rallume ce bras dans cette section, quand on vient d'y poser ou d'y changer une note : ce qu'on écrit s'entend.
 * Ôter n'en rallume pas. */
function rallumer(
  p: Projet,
  de: number,
  q: Projet,
  vers: number,
  section: number,
  tranche: number,
): readonly Operation[] {
  const muet = caseDuBras(p, section, tranche)?.joue !== true;
  if (!muet && tranche !== BATTERIE) return [];
  const coupe = (f: number): boolean =>
    tranche === BATTERIE && f < NOMBRES.futs && valeurDe(q, auMorceau(leFut(f), section)) === 0;
  const [avant, apres] = [lesBoucles(p, tranche, de), lesBoucles(q, tranche, vers)];
  const neuves = apres.flatMap((l, f) => {
    if (!muet && !coupe(f)) return [];
    return l.some((x, k) => !seTait(x) && !pareils(x, avant[f]?.[k] ?? PAS_VIDE)) ? [f] : [];
  });
  if (neuves.length === 0) return [];
  const tout = faireJouer(q, section, tranche);
  const joue = tout === null ? q : appliquer(q, tout).projet;
  const futs = neuves.filter((f) => coupe(f) && valeurDe(joue, auMorceau(leFut(f), section)) === 0);
  return [
    ...(tout === null ? [] : [tout]),
    ...futs.map((f): Operation => ({ op: 'regler', adresse: auMorceau(leFut(f), section), valeur: 1 })),
  ];
}
/** Les sections où le bras se tait et dont le motif lit une de ces lettres. */
const quiAttendaient = (p: Projet, tranche: number, section: number, lettres: readonly number[]): readonly number[] =>
  lettres.length === 0
    ? []
    : sections(p).filter((s) => {
        const c = s === section ? null : caseDuBras(p, s, tranche);
        const piste = p.pistes[tranche];
        if (c === null || c.joue || piste === undefined) return false;
        return Array.from({ length: Math.ceil(longueurDuMotif(piste) / PAS_PAR_VARIATION) }, (_, m) =>
          Math.floor(pasEcrit(c.depart, m * PAS_PAR_VARIATION, tourDe(piste)) / PAS_PAR_VARIATION),
        ).some((l) => lettres.includes(l));
      });

export function dansLaSection(
  p: Projet,
  section: number,
  tranche: number,
  quoi: (q: Projet, depart: number) => Operation | null,
): Ecrit | null {
  const la = caseDuBras(p, section, tranche);
  if (la === null) return null;
  const chez = chezElle(p, section, tranche);
  const mise = [chez?.copie, chez?.lettre].filter((o): o is Operation => o !== null && o !== undefined);
  const retour: Operation[] = [];
  const faire = (q: Projet, l: readonly Operation[]): Projet =>
    l.reduce((x, o) => {
      const { projet, inverse } = appliquer(x, o);
      retour.unshift(inverse);
      return projet;
    }, q);
  const q = faire(p, mise);
  const depart = chez?.depart ?? la.depart;
  const notes = quoi(q, depart);
  if (notes === null) return null;
  const ecrit = appliquer(q, notes).projet;
  const allume = rallumer(p, la.depart, ecrit, depart, section, tranche);
  const recouvre = chez?.recouvre ?? [];
  return {
    mise,
    notes,
    allume,
    avec: quiChangent(p, faire(ecrit, allume), tranche, section),
    retour,
    depart,
    plein: (chez?.avec.length ?? 0) > 0,
    recouvre,
    attendaient: quiAttendaient(p, tranche, section, recouvre),
  };
}

/** « v » : la phrase où le geste a commencé, avec sa section. */
export function ecrireLeMotif(p: Projet, v: Vue, motif: Motif): Ecrit | null {
  const { section, tranche } = v;
  if (section === null) return null;
  return dansLaSection(p, section, tranche, (q, depart) => {
    const ici = voir(q, tranche, depart, section);
    return ici?.sorte === v.sorte ? enUne('pas', versCela(ici, ici.motif, porter(v, motif, ici))) : null;
  });
}

/** « o » n'écrit que des pas, comptés dans la lettre que joue la section aujourd'hui : une idée, un motif prêt, SPREAD. */
export function porterDans(p: Projet, section: number, tranche: number, o: Operation): Ecrit | null {
  const depart = caseDuBras(p, section, tranche)?.depart;
  const v = depart === undefined ? null : voir(appliquer(p, o).projet, tranche, depart, section);
  return v === null ? null : ecrireLeMotif(p, v, v.motif);
}
