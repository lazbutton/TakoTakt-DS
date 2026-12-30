// La grille d'une piste, sans écran : ses rangées, ses pas, et où tombe chaque note (grille(), noms_rangees() et
// sur_accords() de outils/maquettes_grille.py). Des fonctions pures : le même projet donne la même grille.
//
// Ce que joue une piste est dans ecrans/pas/partition.ts, vérifié contre le code de la DS : la grille ne le recalcule
// pas, elle le range. Une colonne est un pas du motif ; une mesure en a seize à la double croche, huit à la croche,
// douze en triolets, trente-deux à la triple. Un motif plus court que la boucle s'y répète, comme on l'entend.
//
// Rien n'est caché : une note que les huit rangées de la Mélodie ne montrent pas se voit au bord, dans sa colonne
// (« hors »), et une note hors de la gamme se voit sur la rangée du dessous, avec son nom.
import { FUTS, NOMBRES, NOMS_MODELES, reglage, type IdReglage } from '../../../../../gen/registre';
import {
  estUnKit,
  longueurAPart,
  PAS_VIDE,
  pisteVide,
  valeurParmi,
  type Pas,
  type Piste,
  type Projet,
} from '../../../../../modele';
import { nomDeNote } from '../../../../composants/touches';
import { MESURE, NOIRE, Partition, SENS, type AccordPose } from '../../../../ecrans/pas/partition';
import { forceDe } from '../../../../ecrans/morceau/force';
import { echelon, gammeDe, noteDeLEchelon, type Gamme } from '../../../../ecrans/morceau/gamme';
import { COMPOSER } from '../../../../textes/composer';
import { PAS_A_L_ECRAN, montres } from '../../../../etendue';

/** Ce qu'une piste écrit, d'après son motif et non d'après son numéro. */
export type Genre = 'batterie' | 'accords' | 'basse' | 'arpege' | 'melodie';

/** Les rangées de la Mélodie : huit notes de la gamme. Les pads de l'APC en ont autant. */
export const HUIT = 8;
/** Les degrés de la basse, de haut en bas, en rangs de « pas.degre » (R, 3, 5, 7, 8, 5b) : 8, 7, 5, 5 grave, 3, R. */
export const DEGRES_DE_HAUT_EN_BAS = [4, 3, 2, 5, 1, 0] as const;
/** Le rang de « 5b » : la quinte sous la fondamentale, pas une quinte bémol (BASSE_QUINTE_GRAVE de la DS). */
const QUINTE_GRAVE = 5;

/** Le nom d'une rangée, à gauche de la grille. */
export interface Rangee {
  readonly court: string;
  /** Le modèle d'un fût, l'octave d'une note, le rôle d'une note dans l'accord. */
  readonly long: string;
  /** La tonique de la gamme, la fondamentale de l'accord : en blanc. */
  readonly tonique: boolean;
}

/** Au-delà des rangées qu'on voit. */
export type Bord = 'haut' | 'bas';

/** Une case de la grille : la rangée comptée du haut, la colonne dans la mesure. */
export interface Case {
  readonly r: number;
  readonly c: number;
}

/** Ce que montre une case. */
export interface Cellule extends Case {
  readonly quoi: 'vide' | 'note' | 'queue';
  /** De 0 à 1. */
  readonly force: number;
  /** La dernière case de sa note : c'est son bord qu'on tire. */
  readonly bout: boolean;
  /** Le pas où commence sa note, depuis le début du morceau ; pour une case vide, le sien. */
  readonly k: number;
  /** L'arpège : où tomberait la note de ce pas, s'il jouait. */
  readonly fantome: boolean;
  readonly verrou: boolean;
  readonly hors: Bord | null;
  /** Écrit dessus : une note qui n'est pas celle de sa rangée. */
  readonly nom: string;
}

export interface MesureDeGrille {
  readonly colonnes: number;
  readonly rangees: readonly Rangee[];
  /** Rangée par rangée, de haut en bas, puis de gauche à droite. */
  readonly cellules: readonly Cellule[];
  readonly accords: readonly AccordPose[];
}

/** Où tombe la note d'un pas. */
interface Place {
  readonly r: number;
  readonly hors: Bord | null;
  readonly nom: string;
}

/** Les réglages d'un pas ; une frappe de la batterie a les siens. */
export const IDS = {
  pas: { actif: 'pas.actif', velocite: 'pas.velocite', chance: 'pas.chance', roulement: 'pas.roulement' },
  frappe: {
    actif: 'frappe.actif',
    velocite: 'frappe.velocite',
    chance: 'frappe.chance',
    roulement: 'frappe.roulement',
  },
} as const;

/** Un tirage au hasard de l'arpège : la note n'est pas connue d'avance, toutes celles qu'il peut tirer s'allument. */
const PEUT_ETRE = 0.2;

export const lettresDe = (note: number): string => nomDeNote(note).replace(/-?\d+$/, '');
const octaveDe = (note: number): string => /-?\d+$/.exec(nomDeNote(note))?.[0] ?? '';
const modulo = (a: number, n: number): number => ((a % n) + n) % n;

/** Le rôle d'une note dans un accord, d'après son écart à la fondamentale. */
function roleDe(note: number, fondamentale: number, notes: readonly number[]): string {
  const T = COMPOSER.roles;
  const a = (n: number): boolean => notes.some((x) => modulo(x - fondamentale, 12) === n);
  switch (modulo(note - fondamentale, 12)) {
    case 0:
      return T.fondamentale;
    case 2:
      return a(3) || a(4) ? T.neuvieme : T.seconde;
    case 3:
    case 4:
      return T.tierce;
    case 5:
      return T.quarte;
    case 6:
    case 7:
    case 8:
      return T.quinte;
    case 9:
      // Un accord diminué a une septième diminuée ; les autres, une sixte.
      return a(3) && a(6) ? T.septieme : T.sixte;
    default:
      return T.septieme;
  }
}

export class GrilleDePiste {
  readonly genre: Genre;
  readonly partition: Partition;
  readonly gamme: Gamme;
  /** Tous les pas de la piste à la suite ; pour un kit, soixante-quatre par fût. C'est le rang d'une adresse. */
  readonly pas: readonly Pas[];
  /** Les colonnes d'une mesure, et d'un temps. */
  readonly colonnes: number;
  readonly parTemps: number;
  /** L'échelon de la gamme de la rangée du bas (la Mélodie). */
  readonly bas: number;
  private readonly piste: Piste;
  private readonly faites = new Map<number, MesureDeGrille>();

  /** « bas » : l'échelon de la gamme où commence la grille de la Mélodie ; null : celui qui montre le plus de notes. */
  constructor(
    readonly projet: Projet,
    readonly tranche: number,
    bas: number | null = null,
  ) {
    // Un projet peut n'avoir aucune piste, ou pas celle-là : sa grille est vide.
    const piste = projet.pistes[tranche] ?? pisteVide(tranche);
    this.piste = piste;
    this.partition = new Partition(projet.morceau, piste, tranche);
    this.gamme = gammeDe(projet);
    const { hauteur, sens } = this.partition;
    const kit = estUnKit(tranche, piste);
    this.genre = kit
      ? 'batterie'
      : hauteur === 'note'
        ? 'melodie'
        : hauteur === 'degre'
          ? 'basse'
          : sens === SENS.accord
            ? 'accords'
            : 'arpege';
    this.pas = kit ? piste.futs.flatMap((f) => montres(f.frappes)) : montres(piste.pas);
    this.parTemps = NOIRE / this.partition.d;
    this.colonnes = MESURE / this.partition.d;
    this.bas = this.genre === 'melodie' ? (bas ?? this.basDuDepart()) : 0;
  }

  /** Celle du motif. Un fût peut avoir la sienne (longueurDe), et la grille va jusqu'au plus long (bout). */
  get longueur(): number {
    return this.partition.longueur;
  }
  get bout(): number {
    return this.partition.bout;
  }
  /** La longueur de la rangée « r » : à la batterie, celle du fût. */
  longueurDe(r: number): number {
    return this.genre === 'batterie' ? this.partition.longueurDe(r) : this.longueur;
  }
  /** Chaque pas n'a qu'une note, dont on choisit la hauteur : la Mélodie, la Basse. */
  get chante(): boolean {
    return this.genre === 'melodie' || this.genre === 'basse';
  }
  /** Une frappe n'a pas de durée. */
  get dure(): boolean {
    return this.genre !== 'batterie';
  }
  get ids(): (typeof IDS)['pas' | 'frappe'] {
    return this.genre === 'batterie' ? IDS.frappe : IDS.pas;
  }

  /** Le rang de ce pas dans la piste. « r » ne compte qu'à la batterie : c'est le fût. */
  rang(k: number, r: number): number {
    return this.genre === 'batterie' ? r * PAS_A_L_ECRAN + this.partition.rangDuFut(k, r) : this.partition.rang(k);
  }
  /** Le pas k redit-il, sur cette rangée, un pas d'avant ? */
  redit(k: number, r: number): boolean {
    return k >= this.longueurDe(r);
  }
  /** Un fût qui a sa longueur à lui n'allonge ni ne double avec le motif. */
  suitLeMotif(rang: number): boolean {
    return this.genre !== 'batterie' || longueurAPart(this.piste, Math.floor(rang / PAS_A_L_ECRAN)) === 0;
  }
  /** Ce rang de la piste est-il joué ? Ce qui est écrit après la fin de sa boucle dort. */
  seJoue(rang: number): boolean {
    return rang % PAS_A_L_ECRAN < this.longueurDe(Math.floor(rang / PAS_A_L_ECRAN));
  }
  pasA(k: number, r: number): Pas {
    return this.pas[this.rang(k, r)] ?? PAS_VIDE;
  }
  valeur(p: Pas, quoi: keyof (typeof IDS)['pas']): number {
    return valeurParmi(p.reglages, reglage(this.ids[quoi]));
  }
  actif(p: Pas): boolean {
    return this.valeur(p, 'actif') !== 0;
  }
  duree(p: Pas): number {
    return this.dure ? valeurParmi(p.reglages, reglage('pas.duree')) : 1;
  }

  // --- La Mélodie : quelles huit notes montrer -------------------------------------------------------------

  /** L'échelon de la note que joue ce pas. */
  private echelonDe(k: number): number {
    return echelon(this.gamme, this.partition.notes(k).notes[0] ?? 0);
  }
  /** Là où se voient le plus de notes ; à égalité, depuis la tonique. Sans note, depuis celle du milieu du clavier. */
  private basDuDepart(): number {
    const tonique = echelon(this.gamme, 60 + this.gamme.tonique);
    const l: number[] = [];
    for (let k = 0; k < this.longueur; k++) if (this.actif(this.pasA(k, 0))) l.push(Math.floor(this.echelonDe(k)));
    if (l.length === 0) return tonique;
    const [min, max] = [Math.min(...l), Math.max(...l)];
    let [mieux, points] = [min, -1];
    for (let bas = Math.min(min, max - HUIT + 1); bas <= Math.max(min, max - HUIT + 1); bas++) {
      const vues = l.filter((e) => e >= bas && e < bas + HUIT).length;
      const p = 2 * vues + (modulo(bas, 7) === 0 ? 1 : 0);
      if (p > points || (p === points && bas === min)) [mieux, points] = [bas, p];
    }
    return mieux;
  }

  // --- Les hauteurs ----------------------------------------------------------------------------------------

  /** Les notes que l'arpège parcourt sous cet accord, de la plus grave à la plus aiguë. */
  private marches(a: AccordPose): number[] {
    const octaves = valeurParmi(this.projet.pistes[this.tranche]?.motif ?? {}, reglage('motif.octaves'));
    return Array.from({ length: octaves }, (_, o) => a.notes.map((n) => n + 12 * o + this.partition.plus))
      .flat()
      .sort((x, y) => x - y);
  }
  /** Combien de rangées sous cet accord. */
  private hauteDe(a: AccordPose): number {
    if (this.genre === 'accords') return a.notes.length;
    if (this.genre === 'arpege') return this.marches(a).length;
    return this.genre === 'basse' ? DEGRES_DE_HAUT_EN_BAS.length : HUIT;
  }
  /** Où tombent les notes de ce pas, qu'il joue ou non, dans une grille de « n » rangées. */
  private places(k: number, n: number): Place[] {
    const dedans = (r: number): Place => ({ r, hors: null, nom: '' });
    switch (this.genre) {
      case 'batterie':
        return [];
      case 'accords':
        return this.partition.accordA(k * this.partition.d).notes.map((_, i) => dedans(n - 1 - i));
      case 'basse': {
        const degre = valeurParmi(this.partition.pas(k).reglages, reglage('pas.degre'));
        return [dedans(Math.max(DEGRES_DE_HAUT_EN_BAS.indexOf(degre as 0), 0))];
      }
      case 'arpege': {
        const marches = this.marches(this.partition.accordA(k * this.partition.d));
        if (this.partition.sens === SENS.hasard) return marches.map((_, i) => dedans(n - 1 - i));
        const [note = 0] = this.partition.notes(k).notes;
        return [dedans(n - 1 - Math.max(marches.indexOf(note), 0))];
      }
      case 'melodie': {
        const [note = 0] = this.partition.notes(k).notes;
        const e = echelon(this.gamme, note);
        const i = Math.floor(e) - this.bas;
        if (i < 0) return [{ r: HUIT - 1, hors: 'bas', nom: nomDeNote(note) }];
        if (i >= HUIT) return [{ r: 0, hors: 'haut', nom: nomDeNote(note) }];
        return [{ r: HUIT - 1 - i, hors: null, nom: Number.isInteger(e) ? '' : lettresDe(note) }];
      }
    }
  }
  /** La rangée où l'on voit la note de ce pas ; pour un accord, ou un hasard, la plus basse. */
  rangeeDuPas(k: number, rangees: number): number {
    return this.places(k, rangees)[0]?.r ?? 0;
  }

  /** Ce qu'il faut écrire dans un pas pour que sa note tombe sur cette rangée ; rien là où l'accord en décide. */
  hauteur(r: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.genre === 'basse') return { 'pas.degre': DEGRES_DE_HAUT_EN_BAS[r] ?? 0 };
    if (this.genre === 'melodie') return this.surEchelon(this.bas + HUIT - 1 - r);
    return {};
  }
  private surEchelon(e: number): Readonly<Partial<Record<IdReglage, number>>> {
    return { 'pas.note': Math.min(Math.max(noteDeLEchelon(this.gamme, e) - this.partition.plus, 0), 127) };
  }
  /** La note d'un pas menée de « monte » rangées : une note hors de la gamme y entre par la voisine, de ce côté-là. */
  menee(p: Pas, monte: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (monte === 0) return {};
    if (this.genre === 'basse') {
      const r = DEGRES_DE_HAUT_EN_BAS.indexOf(valeurParmi(p.reglages, reglage('pas.degre')) as 0);
      return this.hauteur(Math.min(Math.max(r - monte, 0), DEGRES_DE_HAUT_EN_BAS.length - 1));
    }
    if (this.genre !== 'melodie') return {};
    const e = echelon(this.gamme, valeurParmi(p.reglages, reglage('pas.note')) + this.partition.plus);
    return this.surEchelon(monte > 0 ? Math.floor(e) + monte : Math.ceil(e) + monte);
  }

  /** Les notes qu'on entend si l'on pose un pas ici ; pour la batterie, rien : c'est un fût. */
  notesA(k: number, r: number): readonly number[] {
    const t = k * this.partition.d;
    if (this.genre === 'melodie') return [noteDeLEchelon(this.gamme, this.bas + HUIT - 1 - r)];
    if (this.genre === 'basse') return [this.noteDuDegre(t, DEGRES_DE_HAUT_EN_BAS[r] ?? 0)];
    if (this.genre === 'batterie') return [];
    const { notes, uneSeule } = this.partition.notes(k);
    return uneSeule ? notes.slice(0, 1) : notes;
  }
  private noteDuDegre(t: number, degre: number): number {
    const pistes = this.projet.pistes[this.tranche];
    if (pistes === undefined) return 0;
    // Le même motif, dont tous les pas joueraient ce degré : la Partition dit la note.
    const un = { reglages: { 'pas.degre': degre }, verrous: {} };
    const q = new Partition(this.projet.morceau, { ...pistes, pas: pistes.pas.map(() => un) }, this.tranche);
    return q.notes(Math.floor(t / this.partition.d)).notes[0] ?? 0;
  }

  // --- Les noms --------------------------------------------------------------------------------------------

  /** Les noms des rangées, sous l'accord qui joue à cet instant (en impulsions). */
  rangees(t: number, n: number): Rangee[] {
    const accord = this.partition.accordA(t);
    const fond = valeurParmi(this.projet.morceau.accords[accord.rang] ?? {}, reglage('accord.fondamentale'));
    const vide: Rangee = { court: '', long: '', tonique: false };
    switch (this.genre) {
      case 'batterie':
        return FUTS.map(([nom], f) => {
          const modele = reglage('fut.modele');
          const m = valeurParmi(this.projet.pistes[this.tranche]?.futs[f]?.reglages ?? {}, modele);
          return { court: nom, long: NOMS_MODELES[nom]?.[m] ?? modele.choix[m] ?? '', tonique: false };
        });
      case 'melodie':
        return Array.from({ length: HUIT }, (_, r) => {
          const e = this.bas + HUIT - 1 - r;
          const note = noteDeLEchelon(this.gamme, e);
          return { court: lettresDe(note), long: octaveDe(note), tonique: modulo(e, 7) === 0 };
        });
      case 'basse':
        return DEGRES_DE_HAUT_EN_BAS.map((d) => {
          const note = this.noteDuDegre(t, d);
          const [R, tierce, quinte, septieme, octave] = COMPOSER.degres;
          const court = [R, tierce, quinte, septieme, octave, quinte][d] ?? '';
          const role =
            d === QUINTE_GRAVE
              ? COMPOSER.roles.quinteGrave
              : // La septième d'un accord qui n'en a pas est son octave, comme sur la DS.
                d === 4 || (d === 3 && modulo(note - fond, 12) === 0)
                ? COMPOSER.roles.octave
                : roleDe(note, fond, accord.notes);
          return { court, long: `${lettresDe(note)} · ${role}`, tonique: d === 0 };
        });
      case 'accords':
      case 'arpege': {
        const notes = this.genre === 'accords' ? accord.notes : this.marches(accord);
        return Array.from({ length: n }, (_, r) => {
          const note = notes[n - 1 - r];
          if (note === undefined) return vide;
          const tonique = modulo(note - fond, 12) === 0;
          const long = this.genre === 'accords' ? roleDe(note, fond, accord.notes) : octaveDe(note);
          return { court: lettresDe(note), long, tonique };
        });
      }
    }
  }

  // --- Une mesure ------------------------------------------------------------------------------------------

  /** Tout ce que montre la grille d'une mesure de la boucle. */
  mesure(m: number): MesureDeGrille {
    const faite = this.faites.get(m);
    if (faite !== undefined) return faite;
    const neuve = this.dessiner(m);
    this.faites.set(m, neuve);
    return neuve;
  }

  private dessiner(m: number): MesureDeGrille {
    const { colonnes } = this;
    const debut = m * colonnes;
    const accords = this.partition.accordsEntre(m * MESURE, (m + 1) * MESURE);
    const n = this.genre === 'batterie' ? NOMBRES.futs : Math.max(...accords.map((a) => this.hauteDe(a)));
    const cellules: Cellule[] = Array.from({ length: n * colonnes }, (_, i) => {
      const c = i % colonnes;
      const vide = { quoi: 'vide', force: 0, bout: false, fantome: false, verrou: false, hors: null, nom: '' } as const;
      return { ...vide, r: Math.floor(i / colonnes), c, k: debut + c };
    });
    const poser = (r: number, c: number, x: Partial<Cellule>): void => {
      const i = r * colonnes + c;
      const avant = cellules[i];
      if (avant !== undefined && c >= 0 && c < colonnes) cellules[i] = { ...avant, ...x };
    };
    /** Une note et sa suite, là où elles passent dans la mesure. La suivante passe par-dessus. */
    const noter = (k: number, p: Pas, { r, hors, nom }: Place, force: number): void => {
      const duree = Math.max(this.duree(p), 1);
      const fin = Math.min(k + duree, debut + colonnes);
      for (let q = Math.max(k, debut); q < fin; q++) {
        poser(r, q - debut, {
          quoi: q === k ? 'note' : 'queue',
          force,
          k,
          hors,
          bout: q === k + duree - 1,
          verrou: q === k && Object.keys(p.verrous).length > 0,
          nom: q === k ? nom : '',
        });
      }
    };

    if (this.genre === 'batterie') {
      for (let r = 0; r < n; r++) {
        for (let k = debut; k < debut + colonnes; k++) {
          const p = this.pasA(k, r);
          if (this.actif(p)) noter(k, p, { r, hors: null, nom: '' }, forceDe(this.valeur(p, 'velocite')));
        }
      }
      return { colonnes, rangees: this.rangees(0, n), cellules, accords };
    }
    const auHasard = this.genre === 'arpege' && this.partition.sens === SENS.hasard;
    for (let k = Math.max(debut - PAS_A_L_ECRAN, 0); k < debut + colonnes; k++) {
      const p = this.pasA(k, 0);
      if (this.actif(p)) {
        if (k + this.duree(p) <= debut) continue;
        const force = forceDe(this.valeur(p, 'velocite'));
        for (const place of this.places(k, n)) noter(k, p, place, auHasard ? force * PEUT_ETRE : force);
      } else if (this.genre === 'arpege' && !auHasard && k >= debut) {
        poser(this.places(k, n)[0]?.r ?? 0, k - debut, { fantome: true });
      }
    }
    return { colonnes, rangees: this.rangees(m * MESURE, n), cellules, accords };
  }
}

/** Deux objets plats qui disent la même chose. */
function pareils<T extends object>(a: T | undefined, b: T): boolean {
  if (a === undefined) return false;
  for (const cle in b) if (a[cle] !== b[cle]) return false;
  return true;
}
/** La mesure « apres », avec les objets d'« avant » partout où ils disent la même chose : l'écran ne refait que le reste. */
export function partager(avant: MesureDeGrille | null, apres: MesureDeGrille): MesureDeGrille {
  if (avant === null || avant === apres || avant.cellules.length !== apres.cellules.length) return apres;
  const garder = <T extends object>(l: readonly T[], m: readonly T[]): readonly T[] => {
    const n = m.map((x, i) => (pareils(l[i], x) ? (l[i] ?? x) : x));
    return l.length === m.length && n.every((x, i) => x === l[i]) ? l : n;
  };
  return {
    ...apres,
    rangees: garder(avant.rangees, apres.rangees),
    cellules: garder(avant.cellules, apres.cellules),
  };
}

// --- Pour les contrôleurs (S71) ----------------------------------------------------------------------------

/** Une note de la grille : le rang de son pas dans le motif, sa rangée comptée du bas, sa durée en pas. */
export interface NoteDeGrille {
  readonly pas: number;
  readonly rangee: number;
  readonly duree: number;
  readonly force: number;
}

/**
 * La grille d'une piste telle que la prennent les contrôleurs (Image.grilles de modele/manettes/) : les rangées de
 * l'écran, comptées du bas, huit au plus. « bas » : l'échelon du bas de la Mélodie (composer.basDe(tranche)) ; sans
 * lui, celui du départ. Une note que la Mélodie ne montre pas est au bord, comme à l'écran. Un arpège de plus de huit
 * marches se tasse sur huit rangées : là, toute la colonne est le même pas.
 */
export function grilleDe(
  projet: Projet,
  tranche: number,
  bas: number | null = null,
): { readonly rangees: number; readonly notes: readonly NoteDeGrille[] } {
  const g = new GrilleDePiste(projet, tranche, bas);
  const mesures = Math.ceil(g.bout / g.colonnes);
  const hautes = Array.from({ length: mesures }, (_, m) => g.mesure(m).rangees.length);
  const rangees = Math.max(...hautes);
  const vues = Math.min(rangees, HUIT);
  const notes: NoteDeGrille[] = [];
  for (let m = 0; m < mesures; m++) {
    const n = hautes[m] ?? rangees;
    const vuesIci = new Set<string>();
    for (const x of g.mesure(m).cellules) {
      if (x.quoi !== 'note' || x.k >= g.bout) continue;
      const rangee = Math.floor(((n - 1 - x.r) * vues) / rangees);
      const cle = `${x.k} ${rangee}`;
      if (vuesIci.has(cle)) continue;
      vuesIci.add(cle);
      notes.push({ pas: x.k, rangee, duree: g.duree(g.pasA(x.k, x.r)), force: x.force });
    }
  }
  return { rangees: vues, notes: notes.sort((a, b) => a.pas - b.pas || a.rangee - b.rangee) };
}
