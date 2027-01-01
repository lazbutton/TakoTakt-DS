// KNOBS : ce que tiennent les doigts sur les huit molettes de tous les bras. La loi est dans knobs.ts.
//
//   knobs.ouvrir()                    les huit prennent la place du pavé ; BACK rendra ce qu'on a là
//   knobs.mener(numero, k, d, bras)   ce geste a fait « d » unités sur la molette « k », pour ces bras
//   knobs.lever(reste)                ceux dont le doigt n'est plus là la lâchent ; elle reste où on l'a mise
//   knobs.finir()                     tous, le doigt encore posé ou non : il ne tiendra plus rien avant de s'être levé
//   knobs.rendre()                    BACK, ou une seule des huit
//
// On l'entend tant qu'on tient ; levé, cela s'écrit d'un seul « défaire » (../sousledoigt.svelte.ts). Au Mac, la souris écrit
// à mesure, sous un seul numéro : un seul « défaire » aussi.
import { appliquer, type Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { live } from '../../etat/live.svelte';
import { sousLeDoigt } from '../sousledoigt.svelte';
import { auBout, bouge, cleDe, lesPrises, ouVa, preparer, rendre, tourner, type Prise } from './knobs';

/** Le chemin d'un doigt pour toute la course, en unités : celui d'une case de SOUND. */
export const COURSE = 90;
const PAR_UNITE = 100 / COURSE;

interface Tenue {
  readonly numero: number;
  readonly k: number;
  readonly bras: readonly number[];
  readonly prises: readonly Prise[];
  /** Le chemin déjà compté ; où il a mené. */
  fait: number;
  ici: number;
}
/** Ce qu'on entend : ce que tiennent les doigts compris. */
const montre = (): Projet => atelier.essai ?? atelier.projet;

class Knobs {
  ouvert = $state(false);
  /** La molette qu'on tient, la dernière prise ; null : aucune. */
  tenue = $state.raw<number | null>(null);
  /** Le morceau tel qu'il était en ouvrant. */
  private depart = $state.raw<Projet | null>(null);
  /** Où en est vraiment chaque bras qui a passé le bout : d'un geste à l'autre, son écart l'attend. */
  private vrais = $state.raw<Readonly<Record<string, number>>>({});
  private tenues: readonly Tenue[] = [];
  /** Les gestes finis avant leur doigt. */
  private finis: readonly number[] = [];

  ouvrir(): void {
    this.finir();
    this.ouvert = true;
    this.repartir();
  }
  fermer(): void {
    this.finir();
    this.ouvert = false;
  }
  /** C'est d'ici que BACK rendra. */
  repartir(): void {
    this.depart = atelier.projet;
    this.vrais = {};
  }

  /** Où cette molette mène chacun de ces bras, et où il en est. */
  prises(k: number, bras: readonly number[]): readonly Prise[] {
    return lesPrises(montre(), k, bras, live.moment.scene, this.vrais);
  }
  /** De combien elle a bougé depuis qu'on a ouvert. */
  bouge(prises: readonly Prise[]): number {
    return bouge(prises, this.depart ?? atelier.projet);
  }

  mener(numero: number, k: number, d: number, bras: readonly number[]): void {
    if (this.finis.includes(numero)) return;
    let t = this.tenues.find((x) => x.numero === numero);
    if (t === undefined) {
      // Un doigt par molette : le second attend.
      if (this.tenues.some((x) => x.k === k)) return;
      // Un bras sans molettes les reçoit avec ce qu'on y tourne : posées tout de suite, un second doigt couperait le geste
      // en deux, et il resterait un « défaire » pour elles seules.
      const avant = preparer(atelier.projet, k, bras);
      const p = avant === null ? atelier.projet : appliquer(atelier.projet, avant).projet;
      const prises = lesPrises(p, k, bras, live.moment.scene, this.vrais);
      if (prises.length === 0) return;
      t = { numero, k, bras, prises, fait: 0, ici: 0 };
      this.tenues = [...this.tenues, t];
      this.tenue = k;
    }
    // Au bout de sa course, elle attend le doigt : revenir la bouge tout de suite.
    t.ici = auBout(t.prises, t.ici + (d - t.fait) * PAR_UNITE);
    t.fait = d;
    const pas = Math.round(t.ici);
    this.vrais = { ...this.vrais, ...Object.fromEntries(t.prises.map((q) => [cleDe(q), ouVa(q, pas)])) };
    const { k: la, bras: eux, prises } = t;
    sousLeDoigt.ecrire((p) => tourner(p, la, eux, prises, pas), numero);
  }
  lever(reste: (numero: number) => boolean): void {
    this.tenues = this.tenues.filter((x) => reste(x.numero));
    this.tenue = this.tenues.at(-1)?.k ?? null;
  }
  finir(): void {
    if (this.tenues.length === 0) return;
    this.finis = [...this.finis, ...this.tenues.map((x) => x.numero)].slice(-10);
    this.tenues = [];
    this.tenue = null;
    sousLeDoigt.finir();
  }

  /** Y a-t-il de quoi rendre ? */
  get bougees(): boolean {
    return this.depart !== null && rendre(montre(), this.depart) !== null;
  }
  /** Rend à tous ce qu'ils avaient en ouvrant ; « k » : cette molette seule. */
  rendre(k: number | null = null): void {
    this.finir();
    const o = this.depart === null ? null : rendre(atelier.projet, this.depart, k);
    if (o !== null) atelier.faire(o);
  }
}
export const knobs = new Knobs();
