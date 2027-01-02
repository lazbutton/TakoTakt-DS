// Ce que joue une piste, pas par pas, tel que l'écran le montre : les notes de chaque pas sous son accord,
// comme les joue le séquenceur (notes_du_pas de mac/moteur/src/sequence/sequenceur.cpp, refait ici :
// l'interface n'a pas le moteur). essais/unitaires/pas-notes.json, écrit par le code de la DS, dit ce qu'il
// faut trouver.
//
// Le temps se compte comme lui, en impulsions, 24 par noire. Un pas se repère par « k », son numéro depuis le
// début du morceau : le motif tourne, donc le pas k est le pas k % longueur du motif. Une section peut avoir ses accords à elle, et
// repartir de son premier pas : « ou » dit quelle suite joue, et d'où tout se compte (modele/suites.ts ; etat/suite.svelte.ts pour ce
// qu'on entend). Sans lui, la suite du morceau, comptée depuis son début ; { suite } seul, une section qu'on regarde d'en bas.
// Le swing, le décalage et
// l'humain ne se montrent pas : une note est dessinée à la place de son pas.
import { borner, reglage, type IdReglage } from '../../../gen/registre';
import {
  accordsDeLaSuite,
  boutDuMotif,
  estUnKit,
  lesPistes,
  impulsionsDUnPas,
  longueurDuFut,
  longueurDuMotif,
  PAS_VIDE,
  rangDAccord,
  tempsDeLaSuite,
  valeurParmi,
  type Morceau,
  type Pas,
  type Piste,
  type PlaceDeSuite,
  type Projet,
  PAS_PAR_TOUR,
} from '../../../modele';
import { nomDeLAccord, notesDe } from '../../etat/accords';

export const NOIRE = 24;
export const MESURE = 4 * NOIRE;
/** Les choix de motif.sens. */
export const SENS = { monte: 0, descend: 1, allerRetour: 2, hasard: 3, accord: 4, joue: 5 } as const;
/** Le do le plus grave de la basse. */
const DO_1 = 36;
const DEGRES = reglage('pas.degre').choix.map((_, i) => i);

/** Ce qui donne sa hauteur à un pas : sa note, son degré dans l'accord, ou l'accord seul (on ne la choisit pas). */
export type Hauteur = 'note' | 'degre' | 'accord';

/** Un accord à sa place dans le morceau. « rang » : son adresse entière, suite comprise. */
export interface AccordPose {
  rang: number;
  nom: string;
  debut: number;
  fin: number;
  notes: readonly number[];
}

/** Un pas qui joue. */
export interface PasJoue {
  k: number;
  /** Son rang dans le motif. */
  rang: number;
  /** En pas. */
  duree: number;
  velocite: number;
  notes: readonly number[];
  /** Il n'en joue qu'une, tirée au hasard parmi elles. */
  uneSeule: boolean;
}

export const valeurDuPas = (p: Pas, id: IdReglage): number => valeurParmi(p.reglages, reglage(id));
export const estActif = (p: Pas): boolean => valeurDuPas(p, 'pas.actif') !== 0;
/** Il joue, ou il verrouille. */
export const estOccupe = (p: Pas): boolean => estActif(p) || Object.keys(p.verrous).length > 0;

/** La note d'un degré sous un accord : seq_note_basse de la DS. */
function noteDuDegre(accord: Morceau['accords'][number], degre: number, octave: number): number {
  const fond = valeurParmi(accord, reglage('accord.fondamentale'));
  const serre = notesDe({
    'accord.fondamentale': fond,
    'accord.qualite': valeurParmi(accord, reglage('accord.qualite')),
  });
  const iv = serre.map((n) => n - 60 - fond);
  const quinte = iv.length > 2 ? (iv[2] ?? 7) : 7;
  const ecart = [0, iv[1] ?? 0, quinte, iv[3] ?? 12, 12, quinte - 12][degre] ?? 0;
  return juste(DO_1 + fond + octave * 12 + ecart);
}

const juste = (n: number): number => Math.min(Math.max(n, 0), 127);
const modulo = (a: number, n: number): number => ((a % n) + n) % n;
const pgcd = (a: number, b: number): number => (b === 0 ? a : pgcd(b, a % b));
const ppcm = (a: number, b: number): number => (a / pgcd(a, b)) * b;

/** Au bout de combien tout recommence pareil : la progression et le motif de chaque instrument (les kits mis à
 * part), en mesures entières, quatre au moins. */
export function periode(p: Projet): number {
  const accords = tempsDeLaSuite(p, 0) * NOIRE;
  return lesPistes(p)
    .filter((x) => !estUnKit(x.tranche, x.piste))
    .reduce(
      (s, x) => ppcm(s, longueurDuMotif(x.piste) * impulsionsDUnPas(x.piste)),
      ppcm(4 * MESURE, Math.max(accords, 1)),
    );
}

export class Partition {
  /** Celle du motif ; un fût d'un kit peut avoir la sienne (longueurDe). */
  readonly longueur: number;
  /** Le dernier pas qui se lit : la fin du motif, ou celle du plus long de ses fûts. */
  readonly bout: number;
  private readonly longueurs: readonly number[];
  /** Ce que dure un pas, en impulsions. */
  readonly d: number;
  readonly sens: number;
  readonly suit: boolean;
  readonly hauteur: Hauteur;
  /** Un pas y frappe des fûts, au lieu de jouer des notes. */
  private readonly kit: boolean;
  private readonly octaves: number;
  private readonly octave: number;
  /** Ce qui s'ajoute à toute note : l'octave et la transposition du motif. */
  readonly plus: number;
  private readonly suite: number;
  /** D'où se comptent les accords, en impulsions ; les motifs, en pas. */
  private readonly depuis: number;
  private readonly premier: number;
  private readonly accords: Morceau['accords'];
  private readonly durees: readonly number[];
  private readonly total: number;

  constructor(
    morceau: Morceau,
    private readonly piste: Piste,
    readonly tranche: number,
    ou: Partial<PlaceDeSuite> = {},
  ) {
    const v = (id: IdReglage): number => valeurParmi(piste.motif, reglage(id));
    this.kit = estUnKit(tranche, piste);
    this.longueur = longueurDuMotif(piste);
    this.bout = this.kit ? boutDuMotif(piste) : this.longueur;
    this.longueurs = this.kit ? piste.futs.map((_, f) => longueurDuFut(piste, f)) : [];
    this.d = impulsionsDUnPas(piste);
    this.suite = ou.suite ?? 0;
    this.depuis = ou.depuis ?? 0;
    this.premier = (ou.motifs ?? 0) / this.d;
    this.sens = v('motif.sens');
    this.suit = v('motif.suit') !== 0;
    this.hauteur = !this.suit ? 'note' : this.sens === SENS.joue ? 'degre' : 'accord';
    this.octaves = v('motif.octaves');
    this.octave = v('motif.octave');
    this.plus = this.octave * 12 + v('motif.transposition');
    this.accords = accordsDeLaSuite({ morceau }, this.suite);
    this.durees = this.accords.map((a) => valeurParmi(a, reglage('accord.duree')) * NOIRE);
    this.total = this.durees.reduce((s, x) => s + x, 0);
  }

  /** Au bout de combien de pas ce fût recommence ; pour un instrument, celle du motif. */
  longueurDe(fut: number): number {
    return this.longueurs[fut] ?? this.longueur;
  }
  /** Le pas du motif que joue le pas k. */
  rang(k: number): number {
    return modulo(k - this.premier, this.longueur);
  }
  /** Celui qu'y joue ce fût, qui tourne à sa longueur à lui. */
  rangDuFut(k: number, fut: number): number {
    return modulo(k - this.premier, this.longueurDe(fut));
  }
  pas(k: number): Pas {
    return this.piste.pas[this.rang(k)] ?? PAS_VIDE;
  }

  /** L'accord qui joue à cet instant. */
  accordA(t: number): AccordPose {
    const tour = this.depuis + Math.floor(Math.max(t - this.depuis, 0) / this.total) * this.total;
    let debut = tour;
    for (const [rang, d] of this.durees.entries()) {
      if (t < debut + d || rang === this.durees.length - 1) return this.poser(rang, debut, d);
      debut += d;
    }
    return this.poser(0, tour, this.total);
  }
  private poser(k: number, debut: number, duree: number): AccordPose {
    const a = this.accords[k] ?? {};
    return { rang: rangDAccord(this.suite, k), nom: nomDeLAccord(a), debut, fin: debut + duree, notes: notesDe(a) };
  }
  /** Les accords entre deux instants. */
  accordsEntre(de: number, a: number): AccordPose[] {
    const l: AccordPose[] = [];
    for (let t = de; t < a;) {
      const x = this.accordA(t);
      l.push(x);
      t = x.fin;
    }
    return l;
  }

  /** Les notes du pas k, qu'il joue ou non. */
  notes(k: number): { notes: readonly number[]; uneSeule: boolean } {
    if (this.kit) return { notes: this.futs(k), uneSeule: false };
    const t = k * this.d;
    const pas = this.pas(k);
    const accord = this.accordA(t);
    if (this.hauteur === 'degre') {
      const { note } = this.duDegre(accord, valeurDuPas(pas, 'pas.degre'));
      return { notes: [note], uneSeule: false };
    }
    const ecrite = valeurDuPas(pas, 'pas.note');
    if (this.sens === SENS.joue) return { notes: [juste(ecrite + this.plus)], uneSeule: false };
    const base = this.suit ? accord.notes : [ecrite];
    if (this.sens === SENS.accord) return { notes: base.map((n) => juste(n + this.plus)), uneSeule: false };
    // L'arpège : ces notes sur plusieurs octaves, de la plus grave à la plus aiguë, une par pas.
    const liste = Array.from({ length: this.octaves }, (_, o) => base.map((n) => n + 12 * o + this.plus))
      .flat()
      .sort((x, y) => x - y);
    if (this.sens === SENS.hasard) return { notes: [...new Set(liste.map(juste))], uneSeule: true };
    return {
      notes: [juste(liste[this.placeDArpege(this.rangDArpege(k, accord), liste.length)] ?? 0)],
      uneSeule: false,
    };
  }
  private placeDArpege(rang: number, m: number): number {
    const i = rang % m;
    if (this.sens === SENS.descend) return m - 1 - i;
    if (this.sens !== SENS.allerRetour) return i;
    if (m < 2) return 0;
    const j = rang % (2 * m - 2);
    return j >= m ? 2 * m - 2 - j : j;
  }
  /** L'arpège repart à chaque accord, et avance d'un rang par pas qui joue. */
  private rangDArpege(k: number, accord: AccordPose): number {
    let n = 0;
    for (let j = Math.ceil(accord.debut / this.d); j < k; j++) if (estActif(this.pas(j))) n++;
    return n;
  }
  private duDegre(accord: AccordPose, degre: number): { note: number } {
    const n = noteDuDegre(this.accords[accord.rang - rangDAccord(this.suite, 0)] ?? {}, degre, this.octave);
    return { note: juste(n + this.plus - this.octave * 12) };
  }

  /** Les fûts que frappe le pas k. */
  private futs(k: number): number[] {
    return this.piste.futs.flatMap((f, rang) =>
      valeurParmi(f.frappes[this.rangDuFut(k, rang)]?.reglages ?? {}, reglage('frappe.actif')) !== 0 ? [rang] : [],
    );
  }

  /** Le pas k joue-t-il ? */
  joue(k: number): boolean {
    return this.kit ? this.futs(k).length > 0 : estActif(this.pas(k));
  }

  /** Les pas qui jouent entre deux instants, ceux d'avant dont la note tient encore compris. */
  joues(de: number, a: number): PasJoue[] {
    const l: PasJoue[] = [];
    for (let k = Math.max(0, Math.floor(de / this.d) - PAS_PAR_TOUR); k * this.d < a; k++) {
      const p = this.pas(k);
      const duree = valeurDuPas(p, 'pas.duree');
      if (!estActif(p) || (k + duree) * this.d <= de) continue;
      l.push({ k, rang: this.rang(k), duree, velocite: valeurDuPas(p, 'pas.velocite'), ...this.notes(k) });
    }
    return l;
  }

  /** Ce qu'il faut écrire dans le pas k pour qu'il joue cette note, ou la plus proche qu'il sache jouer. */
  pourJouer(k: number, note: number): Readonly<Partial<Record<IdReglage, number>>> {
    if (this.hauteur === 'accord') return {};
    if (this.hauteur === 'note') return { 'pas.note': borner(reglage('pas.note'), note - this.plus) };
    const accord = this.accordA(k * this.d);
    const ecart = (degre: number): number => Math.abs(this.duDegre(accord, degre).note - note);
    return { 'pas.degre': DEGRES.reduce((m, x) => (ecart(x) < ecart(m) ? x : m), 0) };
  }

  /** « 3.2.3 » : la mesure, le temps, le pas dans le temps. */
  nom(k: number): string {
    const t = k * this.d;
    const temps = Math.floor((t % MESURE) / NOIRE);
    return `${Math.floor(t / MESURE) + 1}.${temps + 1}.${Math.floor((t % NOIRE) / this.d) + 1}`;
  }
}
