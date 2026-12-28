// La grille de NOTES et PATTERN, sans écran : quelles lignes elle montre, où tombe chaque note, ce qu'il y a sous un
// doigt. Des fonctions pures sur la grille du Mac (GrilleDePiste, modes/zones/grille/lois/grille.ts), dont elle reprend
// tout ce qui s'écrit ; il ne lui manquait que ses rangées à elle :
//
//   une mélodie    une ligne par note de la gamme, autour de ce qui est écrit : huit au moins, jamais une note cachée
//   une basse      ses six degrés, à leur hauteur : 8 7 5 3 1, et la quinte du dessous
//   un accord      ses notes ; la colonne entière est la même
//   un arpège      ce qu'il parcourt ; il décide lui-même de la note
//   un kit         ses huit fûts, le kick en bas
import { NOMBRES, reglage, type IdReglage } from '../../../../../gen/registre';
import { estUnKit, valeurParmi, type Pas, type Projet } from '../../../../../modele';
import { nomDeNote } from '../../../../composants/touches';
import { echelon, gammeDe, noteDeLEchelon } from '../../../../ecrans/morceau/gamme';
import { forceDe } from '../../../../ecrans/morceau/force';
import { MESURE, Partition } from '../../../../ecrans/pas/partition';
import { DEGRES_DE_HAUT_EN_BAS, GrilleDePiste } from '../../../../modes/zones/grille/lois/grille';
import { nomDuFut } from '../../../../pupitre/pages';
import type { Coup, Ligne, Mesures, Note } from '../../../ecrans/grille';

/** Les degrés d'une basse (les rangs de « pas.degre »), de la note la plus haute à la plus basse, et leur nom : celui
 * du degré, compté depuis la fondamentale. */
const DEGRES = [4, 3, 2, 1, 0, 5] as const;
const NOMS_DES_DEGRES = ['1', '7', '5', '3', '1', '5'] as const;
/** Le degré d'une note d'un accord, d'après son écart à la fondamentale. */
const DEGRE_D_UN_ECART = ['1', '2', '2', '3', '3', '4', '5', '5', '5', '6', '7', '7'] as const;
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Les échelons de la gamme qu'une mélodie montre, bords compris. */
export interface Etendue {
  readonly bas: number;
  readonly haut: number;
}

/** L'étendue d'une mélodie : au moins huit lignes, une de plus que ses notes en haut et en bas. « plus » : d'autres notes
 * à montrer (celles que l'app propose). Sans note, l'octave de la tonique ; deux plus bas pour un son de basse. */
export function etendueDe(p: Projet, tranche: number, plus: readonly number[] = []): Etendue | null {
  const piste = p.pistes[tranche];
  if (piste === undefined || estUnKit(tranche, piste)) return null;
  const q = new Partition(p.morceau, piste, tranche);
  if (q.hauteur !== 'note') return null;
  const gamme = gammeDe(p);
  const l: number[] = plus.map((n) => echelon(gamme, n));
  for (let k = 0; k < q.longueur; k++) if (q.joue(k)) l.push(echelon(gamme, q.notes(k).notes[0] ?? 0));
  const maison = echelon(gamme, 60 + gamme.tonique) - (piste.son.origine.startsWith('basses/') ? 14 : 0);
  let bas = Math.floor(l.length > 0 ? Math.min(...l) : maison) - 1;
  let haut = Math.ceil(l.length > 0 ? Math.max(...l) : maison + 6) + 1;
  while (haut - bas < 7) {
    if ((haut - bas) % 2 !== 0) bas--;
    else haut++;
  }
  // Dans le clavier, sans perdre de lignes : ce qui dépasse d'un côté se prend de l'autre.
  const [creux, sommet] = [Math.floor(echelon(gamme, 0)), Math.ceil(echelon(gamme, 127))];
  const [dessous, dessus] = [Math.max(creux - bas, 0), Math.max(haut - sommet, 0)];
  return { bas: Math.max(bas - dessus, creux), haut: Math.min(haut + dessous, sommet) };
}
export const reunir = (a: Etendue, b: Etendue): Etendue => ({
  bas: Math.min(a.bas, b.bas),
  haut: Math.max(a.haut, b.haut),
});

/** La grille du Mac, avec les rangées de l'établi. À la batterie, une rangée est un fût, comme là-bas : c'est la ligne à
 * l'écran qui va dans l'autre sens (futDe). */
export class GrilleDeNotes extends GrilleDePiste {
  constructor(
    projet: Projet,
    tranche: number,
    readonly etendue: Etendue | null,
  ) {
    super(projet, tranche, 0);
  }

  override hauteur(r: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.genre === 'basse') return { 'pas.degre': DEGRES[r] ?? 0 };
    if (this.genre === 'melodie') return { 'pas.note': borner127(this.noteDeLaRangee(r) - this.partition.plus) };
    return {};
  }
  override menee(p: Pas, monte: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.genre !== 'basse' || monte === 0) return super.menee(p, monte);
    const r = DEGRES.indexOf(valeurParmi(p.reglages, reglage('pas.degre')) as 0);
    return this.hauteur(Math.min(Math.max(r - monte, 0), DEGRES.length - 1));
  }
  override notesA(k: number, r: number): readonly number[] {
    if (this.genre === 'melodie') return [this.noteDeLaRangee(r)];
    if (this.genre === 'basse') return super.notesA(k, DEGRES_DE_HAUT_EN_BAS.indexOf(DEGRES[r] ?? 0));
    return super.notesA(k, r);
  }
  private noteDeLaRangee(r: number): number {
    return noteDeLEchelon(this.gamme, (this.etendue?.haut ?? 0) - r);
  }

  /** La ligne d'une note d'une mélodie ou d'une basse ; entre deux lignes, si elle est hors de la gamme. */
  rangeeDeLaNote(k: number): number {
    if (this.genre === 'basse') return DEGRES.indexOf(valeurParmi(this.pasA(k, 0).reglages, reglage('pas.degre')) as 0);
    return (this.etendue?.haut ?? 0) - echelon(this.gamme, this.partition.notes(k).notes[0] ?? 0);
  }

  /** Les lignes d'une note qu'on propose, dans une grille de « n » lignes : la sienne ; toutes, quand l'accord décide. */
  rangeesDe({ note, degre }: { note: number | null; degre: number | null }, n: number): number[] {
    if (note !== null) return [(this.etendue?.haut ?? 0) - echelon(this.gamme, note)];
    if (degre !== null) return [DEGRES.indexOf(degre as 0)];
    return Array.from({ length: n }, (_, r) => r);
  }
}
const borner127 = (n: number): number => Math.min(Math.max(n, 0), 127);

/** Le fût d'une ligne, et la ligne d'un fût : le kick est en bas. */
export const futDe = (r: number): number => NOMBRES.futs - 1 - r;

// --- Les pages -----------------------------------------------------------------------------------------------------

/** Combien de pas a une page : seize, ou une mesure de triolets ; le double sur une grille large. */
export const pasParPage = (colonnes: number, large: boolean): number => (colonnes === 12 ? 12 : 16) * (large ? 2 : 1);

export interface Page {
  readonly premier: number;
  readonly pas: number;
  readonly page: number;
  readonly pages: number;
}
export function pageDe(g: GrilleDePiste, voulue: number, large: boolean): Page {
  const vus = pasParPage(g.colonnes, large);
  const pages = Math.max(Math.ceil(g.bout / vus), 1);
  const page = Math.min(Math.max(voulue, 0), pages - 1);
  return { premier: page * vus, pas: Math.min(vus, g.bout - page * vus), page, pages };
}

// --- Ce qu'elle montre ----------------------------------------------------------------------------------------------

/** Une note à l'écran : celle du pas « k » du motif, « rang » dans la piste. */
export interface NoteVue extends Note {
  readonly k: number;
}
export interface CoupVu extends Coup {
  readonly k: number;
  readonly fut: number;
}
export interface Vue {
  readonly lignes: readonly Ligne[];
  readonly notes: readonly NoteVue[];
  readonly coups: readonly CoupVu[];
}

/** Les notes d'un accord, ou celles que parcourt l'arpège, sous l'accord qui joue à cet instant. */
function nomsSous(g: GrilleDePiste, t: number, n: number): Ligne[] {
  const { rang } = g.partition.accordA(t);
  const fond = valeurParmi(g.projet.morceau.accords[rang] ?? {}, reglage('accord.fondamentale'));
  const lettres = reglage('accord.fondamentale').choix;
  return g.rangees(t, n).map(({ court, tonique }) => ({
    nom: court === '' ? '' : (DEGRE_D_UN_ECART[mod(lettres.indexOf(court) - fond, 12)] ?? ''),
    fort: tonique,
  }));
}

/** « tour » : le premier pas du tour du motif qu'on montre, depuis le début du morceau ; un accord et un arpège changent
 * avec lui. « fut » : celui qu'on a choisi. */
export function voir(g: GrilleDeNotes, { premier, pas }: Page, tour = 0, fut = -1): Vue {
  const dedans = (k: number, l: number): boolean => k < premier + pas && k + l > premier;
  if (g.genre === 'batterie') {
    const lignes = Array.from({ length: NOMBRES.futs }, (_, r) => ({
      nom: nomDuFut(futDe(r)),
      fort: futDe(r) === fut,
    }));
    const coups: CoupVu[] = [];
    for (let f = 0; f < NOMBRES.futs; f++) {
      for (let k = premier; k < premier + pas; k++) {
        const x = g.pasA(k, f);
        if (!g.actif(x)) continue;
        const v = Math.min(Math.max(Math.round(forceDe(g.valeur(x, 'velocite')) * 9), 1), 9);
        coups.push({ p: k - premier, r: futDe(f), v, k, fut: f });
      }
    }
    return { lignes, notes: [], coups };
  }
  const jouees: { k: number; l: number; f: number }[] = [];
  for (let k = 0; k < g.longueur; k++) {
    const x = g.pasA(k, 0);
    // La boucle repart : une note ne se dessine pas au-delà du motif.
    const l = Math.min(Math.max(g.duree(x), 1), g.longueur - k);
    if (g.actif(x) && dedans(k, l)) jouees.push({ k, l, f: forceDe(g.valeur(x, 'velocite')) });
  }
  const enNote = (x: (typeof jouees)[number], r: number, f = x.f): NoteVue => ({
    p: x.k - premier,
    r,
    l: x.l,
    f,
    k: x.k,
  });
  if (g.genre === 'melodie') {
    const { bas, haut } = g.etendue ?? { bas: 0, haut: 7 };
    const lignes = Array.from({ length: haut - bas + 1 }, (_, r) => {
      const e = haut - r;
      return { nom: nomDeNote(noteDeLEchelon(g.gamme, e)), fort: mod(e, 7) === 0 };
    });
    return { lignes, notes: jouees.map((x) => enNote(x, g.rangeeDeLaNote(x.k))), coups: [] };
  }
  if (g.genre === 'basse') {
    const lignes = NOMS_DES_DEGRES.map((nom, r) => ({ nom, fort: DEGRES[r] === 0 || DEGRES[r] === 4 }));
    return { lignes, notes: jouees.map((x) => enNote(x, g.rangeeDeLaNote(x.k))), coups: [] };
  }
  // Un accord, un arpège : les cellules de la grille du Mac disent où tombe chaque note, sous l'accord du moment.
  const mesureDe = (k: number): number => Math.floor((tour + k) / g.colonnes);
  const debuts = [premier, ...jouees.map((x) => x.k)].map(mesureDe);
  const rangs = Math.max(...debuts.map((m) => g.mesure(m).rangees.length));
  const notes = jouees.flatMap((x) => {
    const m = g.mesure(mesureDe(x.k));
    return m.cellules
      .filter((c) => c.quoi === 'note' && c.k === tour + x.k)
      .map((c) => enNote(x, c.r + rangs - m.rangees.length, c.force));
  });
  return { lignes: nomsSous(g, (tour + premier) * (MESURE / g.colonnes), rangs), notes, coups: [] };
}

// --- Sous le doigt --------------------------------------------------------------------------------------------------

/** La note sous ce point : son pas dans le motif, et s'il est sur son bout droit, celui qu'on tire. Là où deux notes se
 * suivent sur la même ligne, celle qui a commencé la dernière. */
export function noteSous(
  g: GrilleDeNotes,
  m: Mesures,
  vue: Vue,
  x: number,
  y: number,
): { readonly k: number; readonly bout: boolean } | null {
  const p = (x - m.x0) / m.cw;
  const r = (y - m.y0) / m.rh - 0.5;
  // La colonne d'un accord ou d'un arpège est une seule et même note.
  const surLaLigne = (n: NoteVue): boolean => !g.chante || Math.abs(n.r - r) <= 0.5;
  const n = vue.notes.findLast((q) => surLaLigne(q) && Math.floor(p) >= q.p && Math.floor(p) < q.p + q.l);
  if (n === undefined) return null;
  const dernier = n.p + n.l - 1;
  return { k: n.k, bout: p > dernier + (n.l > 1 ? 0.4 : 0.6) };
}
