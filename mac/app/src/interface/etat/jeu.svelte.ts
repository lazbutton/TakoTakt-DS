// Ce qu'on joue à la main : le clavier de l'écran, celui du Mac, les pads. Une note tenue par deux
// doigts ne s'arrête qu'au second ; une note se relâche sur la piste où elle a commencé, même si l'on
// en a choisi une autre entre-temps.
import type { MessageDeLInterface } from '../../pont/api';

interface Tenue {
  tranche: number;
  note: number;
  doigts: number;
}

export class Jeu {
  /** Les notes et les fûts que l'on tient. */
  notes = $state.raw<readonly number[]>([]);
  futs = $state.raw<readonly number[]>([]);

  private tenues: Tenue[] = [];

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

  frapper(fut: number, velocite: number): void {
    this.envoyer({ type: 'frappe', fut, velocite });
    if (!this.futs.includes(fut)) this.futs = [...this.futs, fut];
  }

  /** Le pad se rallume au prochain coup ; le son, lui, va à son bout. */
  lever(fut: number): void {
    this.futs = this.futs.filter((f) => f !== fut);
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
    this.notes = this.tenues.map((t) => t.note);
  }
}
