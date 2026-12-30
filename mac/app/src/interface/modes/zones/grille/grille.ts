// La grille de Compo, sans écran : celle de Composer (GrilleDePiste, modes/zones/grille/lois/grille.ts), à qui il ne manquait
// que trois choses. Une mélodie y a autant de rangées qu'on lui en donne : une ou deux octaves de la gamme, ou toutes
// les notes entre les mêmes bornes. Plusieurs mesures s'y montrent côte à côte. Et chaque colonne sait si elle redit
// une mesure du motif. Tout le reste (la batterie, la basse, les accords, l'arpège, ce que joue un pas) est à elle.
//
// Des fonctions pures : le même projet donne la même grille.
import { reglage, type IdReglage } from '../../../../gen/registre';
import { estUnKit, valeurParmi, type Pas, type Projet } from '../../../../modele';
import { MESURE, Partition, type AccordPose } from '../../../ecrans/pas/partition';
import { MESURES } from '../../../etat/lieux.svelte';
import { nomDeNote } from '../../../composants/touches';
import { forceDe } from '../../../ecrans/morceau/force';
import { echelon, gammeDe, noteDeLEchelon, type Gamme } from '../../../ecrans/morceau/gamme';
import { GrilleDePiste, lettresDe, type Bord, type Cellule, type MesureDeGrille, type Rangee } from './lois/grille';
import { PAS_A_L_ECRAN } from '../../../etendue';

/** Une octave de la gamme a sept échelons ; sa grille en montre huit, d'une tonique à l'autre. */
export const OCTAVE = 7;
/** Les pas que tient une page des pads de l'APC. */
export const PAGE = 8;

/** Ce qu'on demande d'une mélodie : l'échelon du bas (rien : celui qui montre le plus de notes), une ou deux octaves,
 * la gamme seule ou toutes les notes. Ailleurs, rien de cela ne compte. */
export interface Etendue {
  readonly bas?: number | null;
  readonly octaves?: 1 | 2;
  readonly toutes?: boolean;
}

/** Les rangées d'une mélodie dans sa gamme : huit pour une octave, quinze pour deux. */
export const rangeesDe = (octaves: 1 | 2): number => OCTAVE * octaves + 1;
/** Le bas d'une grille de tant d'octaves, tenu dans le clavier : toutes les notes qu'elle montre vont de 0 à 127. */
export const tenir = (gamme: Gamme, bas: number, octaves: 1 | 2): number =>
  Math.max(Math.min(bas, Math.floor(echelon(gamme, 127)) - OCTAVE * octaves), 0);

/** D'où part une mélodie qu'on n'a pas encore cadrée : là où se voient le plus de notes ; à égalité, d'une tonique.
 * La loi de Composer (basDuDepart), pour tant d'octaves. */
export function basDuDepart(projet: Projet, tranche: number, octaves: 1 | 2): number {
  const gamme = gammeDe(projet);
  const piste = projet.pistes[tranche];
  const [n, tonique] = [rangeesDe(octaves), echelon(gamme, 60 + gamme.tonique)];
  if (piste === undefined) return tonique;
  const q = new Partition(projet.morceau, piste, tranche);
  const l: number[] = [];
  for (let k = 0; k < q.longueur; k++) if (q.joue(k)) l.push(Math.floor(echelon(gamme, q.notes(k).notes[0] ?? 0)));
  if (l.length === 0) return tonique;
  const [min, max] = [Math.min(...l), Math.max(...l)];
  let [mieux, points] = [min, -1];
  for (let bas = Math.min(min, max - n + 1); bas <= Math.max(min, max - n + 1); bas++) {
    const vues = l.filter((e) => e >= bas && e < bas + n).length;
    const p = 2 * vues + (bas % OCTAVE === 0 ? 1 : 0);
    if (p > points || (p === points && bas === min)) [mieux, points] = [bas, p];
  }
  return mieux;
}

export class GrilleDeCompo extends GrilleDePiste {
  readonly octaves: 1 | 2;
  /** Toutes les notes, et pas seulement la gamme. */
  readonly toutes: boolean;
  /** La note de chaque rangée d'une mélodie, de haut en bas ; vide ailleurs. */
  readonly notesDesRangees: readonly number[];
  /** La première note au-dessus de ce qu'on voit. */
  private readonly plafond: number;
  private readonly dessinees = new Map<number, MesureDeGrille>();

  constructor(projet: Projet, tranche: number, { bas = null, octaves = 1, toutes = false }: Etendue = {}) {
    super(
      projet,
      tranche,
      estUnKit(tranche, projet.pistes[tranche])
        ? 0
        : tenir(gammeDe(projet), bas ?? basDuDepart(projet, tranche, octaves), octaves),
    );
    this.octaves = octaves;
    this.toutes = toutes;
    if (this.genre !== 'melodie') {
      this.notesDesRangees = [];
      this.plafond = 0;
      return;
    }
    const n = rangeesDe(octaves);
    const dans = Array.from({ length: n }, (_, r) => noteDeLEchelon(this.gamme, this.bas + n - 1 - r));
    const [haut = 0, creux = 0] = [dans[0], dans[n - 1]];
    this.notesDesRangees = toutes ? Array.from({ length: haut - creux + 1 }, (_, r) => haut - r) : dans;
    this.plafond = toutes ? haut + 1 : noteDeLEchelon(this.gamme, this.bas + n);
  }

  /** Les mesures du motif, la dernière même entamée. */
  get mesures(): number {
    return Math.ceil(this.longueur / this.colonnes);
  }
  /** Celles qui se lisent : jusqu'au bout du plus long de ses fûts. */
  get mesuresLues(): number {
    return Math.ceil(this.bout / this.colonnes);
  }
  /** Celles qu'il peut avoir dans la boucle : un motif ne dépasse pas soixante-quatre pas. */
  get mesuresAuPlus(): number {
    return Math.min(Math.floor(PAS_A_L_ECRAN / this.colonnes), MESURES);
  }
  /** Cette rangée d'une mélodie est-elle dans la gamme ? */
  dansLaGamme(r: number): boolean {
    const note = this.notesDesRangees[r];
    return note === undefined || Number.isInteger(echelon(this.gamme, note));
  }

  /** Où se montre cette note d'une mélodie : sa rangée ; au bord, avec son nom, si on ne la voit pas ; une note hors de
   * la gamme, sur la rangée du dessous, avec son nom. */
  private ou(note: number): { r: number; hors: Bord | null; nom: string } {
    const l = this.notesDesRangees;
    if (note >= this.plafond) return { r: 0, hors: 'haut', nom: nomDeNote(note) };
    const r = l.findIndex((n) => n <= note);
    if (r < 0) return { r: l.length - 1, hors: 'bas', nom: nomDeNote(note) };
    return { r, hors: null, nom: l[r] === note ? '' : lettresDe(note) };
  }

  override rangeeDuPas(k: number, rangees: number): number {
    if (this.genre !== 'melodie') return super.rangeeDuPas(k, rangees);
    return this.ou(this.partition.notes(k).notes[0] ?? 0).r;
  }
  override hauteur(r: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.genre !== 'melodie') return super.hauteur(r);
    return { 'pas.note': Math.min(Math.max((this.notesDesRangees[r] ?? 0) - this.partition.plus, 0), 127) };
  }
  override menee(p: Pas, monte: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.genre !== 'melodie' || !this.toutes || monte === 0) return super.menee(p, monte);
    return { 'pas.note': Math.min(Math.max(valeurParmi(p.reglages, reglage('pas.note')) + monte, 0), 127) };
  }
  override notesA(k: number, r: number): readonly number[] {
    return this.genre === 'melodie' ? [this.notesDesRangees[r] ?? 0] : super.notesA(k, r);
  }
  override rangees(t: number, n: number): Rangee[] {
    if (this.genre !== 'melodie') return super.rangees(t, n);
    return this.notesDesRangees.map((note) => ({
      court: lettresDe(note),
      long: nomDeNote(note).slice(lettresDe(note).length),
      tonique: (note - this.gamme.tonique) % 12 === 0,
    }));
  }

  override mesure(m: number): MesureDeGrille {
    if (this.genre !== 'melodie') return super.mesure(m);
    const faite = this.dessinees.get(m);
    if (faite !== undefined) return faite;
    const neuve = this.laMelodie(m);
    this.dessinees.set(m, neuve);
    return neuve;
  }
  private laMelodie(m: number): MesureDeGrille {
    const { colonnes } = this;
    const [debut, n] = [m * colonnes, this.notesDesRangees.length];
    const cellules: Cellule[] = Array.from({ length: n * colonnes }, (_, i) => {
      const c = i % colonnes;
      return vide(Math.floor(i / colonnes), c, debut + c);
    });
    // Une note d'avant la mesure peut y tenir encore ; la suivante passe par-dessus.
    for (let k = Math.max(debut - PAS_A_L_ECRAN, 0); k < debut + colonnes; k++) {
      const p = this.pasA(k, 0);
      const duree = Math.max(this.duree(p), 1);
      if (!this.actif(p) || k + duree <= debut) continue;
      const { r, hors, nom } = this.ou(this.partition.notes(k).notes[0] ?? 0);
      const force = forceDe(this.valeur(p, 'velocite'));
      for (let q = Math.max(k, debut); q < Math.min(k + duree, debut + colonnes); q++) {
        const tete = q === k;
        cellules[r * colonnes + q - debut] = {
          r,
          c: q - debut,
          k,
          quoi: tete ? 'note' : 'queue',
          force,
          bout: q === k + duree - 1,
          fantome: false,
          verrou: tete && Object.keys(p.verrous).length > 0,
          hors,
          nom: tete ? nom : '',
        };
      }
    }
    return {
      colonnes,
      rangees: this.rangees(m * MESURE, n),
      cellules,
      accords: this.partition.accordsEntre(m * MESURE, (m + 1) * MESURE),
    };
  }
}

// --- Plusieurs mesures côte à côte ---------------------------------------------------------------------------

/** Une colonne de la grille : un pas du motif. Ses cellules vont de haut en bas ; « c » compte depuis la première
 * colonne montrée, « k » depuis le début du morceau. */
export interface Colonne {
  readonly c: number;
  readonly k: number;
  /** Le premier pas d'un temps. */
  readonly temps: boolean;
  /** Après la fin du motif : on y redit une mesure d'avant. */
  readonly redite: boolean;
  readonly cellules: readonly Cellule[];
}

/** Ce que montre la grille : les mesures choisies, l'une après l'autre. */
export interface Vue {
  /** La première, dans la boucle. */
  readonly premiere: number;
  readonly mesures: number;
  readonly rangees: number;
  readonly colonnes: readonly Colonne[];
  readonly accords: readonly AccordPose[];
}

/** La cellule « a » de la vue montre-t-elle ce que dit « b », celle de sa mesure ? Leur place se compare à part. */
const memeCellule = (a: Cellule, b: Cellule): boolean =>
  a.k === b.k &&
  a.quoi === b.quoi &&
  a.force === b.force &&
  a.bout === b.bout &&
  a.fantome === b.fantome &&
  a.verrou === b.verrou &&
  a.hors === b.hors &&
  a.nom === b.nom;
const vide = (r: number, c: number, k: number): Cellule => ({
  r,
  c,
  k,
  quoi: 'vide',
  force: 0,
  bout: false,
  fantome: false,
  verrou: false,
  hors: null,
  nom: '',
});
const memeAccord = (a: AccordPose | undefined, b: AccordPose): boolean =>
  a !== undefined &&
  a.rang === b.rang &&
  a.nom === b.nom &&
  a.debut === b.debut &&
  a.fin === b.fin &&
  a.notes.join() === b.notes.join();

/** Les mesures de « premiere » à « premiere + mesures », avec les objets d'« avant » partout où rien n'a changé :
 * l'écran ne refait que le reste. Une mesure qui a moins de rangées que ses voisines (un accord de trois notes à côté
 * d'un de quatre) garde les siennes en bas. */
export function vueDe(g: GrilleDePiste, premiere: number, mesures: number, avant: Vue | null = null): Vue {
  const faites = Array.from({ length: mesures }, (_, i) => g.mesure(premiere + i));
  const rangees = Math.max(...faites.map((m) => m.rangees.length));
  const debut = premiere * g.colonnes;
  const total = mesures * g.colonnes;
  const memes = avant !== null && avant.rangees === rangees && avant.colonnes.length === total;
  let neuf = !memes;
  const colonnes = Array.from({ length: total }, (_, c): Colonne => {
    const m = faites[Math.floor(c / g.colonnes)];
    const dedans = c % g.colonnes;
    const manque = rangees - (m?.rangees.length ?? 0);
    const ancienne = memes ? avant.colonnes[c] : undefined;
    let neuve = ancienne === undefined;
    const cellules = Array.from({ length: rangees }, (_, r): Cellule => {
      const x = r < manque ? undefined : m?.cellules[(r - manque) * g.colonnes + dedans];
      const vieille = ancienne?.cellules[r];
      const y = x ?? vide(r, c, debut + c);
      if (vieille !== undefined && memeCellule(vieille, y)) return vieille;
      neuve = true;
      return y.r === r && y.c === c ? y : { ...y, r, c };
    });
    const [temps, redite] = [c % g.parTemps === 0, debut + c >= g.bout];
    if (!neuve && ancienne !== undefined && ancienne.temps === temps && ancienne.redite === redite) return ancienne;
    neuf = true;
    return { c, k: debut + c, temps, redite, cellules };
  });
  const accords = g.partition.accordsEntre(premiere * MESURE, (premiere + mesures) * MESURE);
  const memesAccords =
    avant !== null &&
    avant.accords.length === accords.length &&
    accords.every((a, i) => memeAccord(avant.accords[i], a));
  if (!neuf && memesAccords && avant !== null && avant.premiere === premiere) return avant;
  return {
    premiere,
    mesures,
    rangees,
    colonnes: neuf || avant === null ? colonnes : avant.colonnes,
    accords: memesAccords ? avant.accords : accords,
  };
}

// --- En rouleau ----------------------------------------------------------------------------------------------

/** Une note dessinée d'un trait : de la colonne « c », sur « colonnes » colonnes. */
export interface Trait {
  readonly k: number;
  readonly r: number;
  readonly c: number;
  readonly colonnes: number;
  readonly force: number;
  readonly verrou: boolean;
  readonly hors: Bord | null;
  readonly redite: boolean;
  /** Elle commence ici ; sinon, c'est la suite d'une note d'avant. */
  readonly tete: boolean;
}

/** Les notes d'une vue, d'un trait chacune : ce que la grille montre en pads, lu de gauche à droite. */
export function traitsDe(v: Vue): Trait[] {
  const l: Trait[] = [];
  for (let r = 0; r < v.rangees; r++) {
    let trait: Trait | null = null;
    for (const col of v.colonnes) {
      const x = col.cellules[r];
      if (x === undefined || x.quoi === 'vide') {
        trait = null;
        continue;
      }
      if (x.quoi === 'queue' && trait?.k === x.k) {
        const plus: Trait = { ...trait, colonnes: trait.colonnes + 1 };
        l[l.length - 1] = trait = plus;
        continue;
      }
      const { k, force, verrou, hors } = x;
      trait = { k, r, c: col.c, colonnes: 1, force, verrou, hors, redite: col.redite, tete: x.quoi === 'note' };
      l.push(trait);
    }
  }
  return l;
}
