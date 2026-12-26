// Ce qu'on joue à la main : le clavier de l'écran, celui du Mac, les pads. Une note tenue par deux
// doigts ne s'arrête qu'au second ; une note se relâche sur la piste où elle a commencé, même si l'on
// en a choisi une autre entre-temps.
import type { MsgNoteJouee } from '../../gen/protocole';
import { BATTERIE } from '../../modele';
import type { MessageDeLInterface } from '../../pont/api';

interface Tenue {
  tranche: number;
  note: number;
  doigts: number;
}

/** Ce que dure la lueur d'un pad frappé en MIDI, en ms. */
const ECLAIR = 120;

export class Jeu {
  /** Les notes et les fûts que l'on tient ; un fût, quel que soit son kit : on n'en joue qu'un à la fois. */
  notes = $state.raw<readonly number[]>([]);
  futs = $state.raw<readonly number[]>([]);

  /** Un fût vient d'être frappé à la main, d'ici ou d'un contrôleur : etat/futs.svelte.ts le choisit. */
  auFut: ((tranche: number, fut: number) => void) | null = null;

  private tenues: Tenue[] = [];
  /** Celles d'un clavier MIDI : le moteur les joue déjà, on les montre. */
  private dehors: { tranche: number; note: number }[] = [];

  constructor(private readonly envoyer: (m: MessageDeLInterface) => boolean) {}

  jouer(tranche: number, note: number, velocite: number): void {
    if (!Number.isInteger(note) || note < 0 || note > 127) return;
    const deja = this.tenues.find((t) => t.note === note && t.tranche === tranche);
    if (deja) deja.doigts++;
    else this.tenues.push({ tranche, note, doigts: 1 });
    this.envoyer({ type: 'note', tranche, note, velocite });
    this.montrer();
  }

  relacher(note: number): void {
    const t = this.tenues.find((x) => x.note === note);
    if (t === undefined || --t.doigts > 0) return;
    this.tenues = this.tenues.filter((x) => x !== t);
    this.envoyer({ type: 'note', tranche: t.tranche, note, velocite: 0 });
    this.montrer();
  }

  /** Frappe un fût du kit de cette piste. « aLaMain » : non quand l'app le fait entendre d'elle-même (un kit qu'on
   * écoute) ; il ne se choisit pas. */
  frapper(tranche: number, fut: number, velocite: number, aLaMain = true): void {
    // « frappe » ne parle que de la batterie : un kit de plus se dit par sa piste.
    this.envoyer(
      tranche === BATTERIE ? { type: 'frappe', fut, velocite } : { type: 'frappe_piste', tranche, fut, velocite },
    );
    if (!this.futs.includes(fut)) this.futs = [...this.futs, fut];
    if (aLaMain) this.auFut?.(tranche, fut);
  }

  /** Le pad se rallume au prochain coup ; le son, lui, va à son bout. */
  lever(fut: number): void {
    this.futs = this.futs.filter((f) => f !== fut);
  }

  /** Une note d'un clavier MIDI, sur la piste qu'on regarde : ses touches s'allument à l'écran. « kit » : cette note est
   * un fût, sa piste est un kit. */
  entendre(m: MsgNoteJouee, piste: number, kit: boolean): void {
    if (m.midi === 0) return;
    if (kit) {
      if (m.velocite === 0 || piste !== m.tranche) return;
      this.auFut?.(m.tranche, m.note);
      if (this.futs.includes(m.note)) return;
      this.futs = [...this.futs, m.note];
      // Un pad MIDI ne dit pas toujours qu'il se lève.
      setTimeout(() => this.lever(m.note), ECLAIR);
      return;
    }
    this.dehors = this.dehors.filter((x) => x.tranche !== m.tranche || x.note !== m.note);
    if (m.velocite > 0 && m.tranche === piste) this.dehors.push({ tranche: m.tranche, note: m.note });
    this.montrer();
  }

  /** Le moteur est tombé : plus rien ne sonne. */
  oublier(): void {
    this.futs = [];
    this.tenues = [];
    this.dehors = [];
    this.montrer();
  }

  /** La fenêtre perd le clavier : les touches ne diront plus qu'elles se lèvent. */
  toutLacher(): void {
    this.futs = [];
    if (this.tenues.length === 0) return;
    this.tenues = [];
    this.envoyer({ type: 'tout_relacher' });
    this.montrer();
  }

  private montrer(): void {
    this.notes = [...this.tenues, ...this.dehors].map((t) => t.note);
  }
}
