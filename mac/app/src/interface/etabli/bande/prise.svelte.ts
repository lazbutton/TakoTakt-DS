// La phrase qu'on vient de jouer sur les touches de la bande, gardée pour qui la proposera (la grille, S432). Rien ne
// s'écrit au morceau ici.
//
//   prise.notes       la phrase en cours, dans l'ordre où elle est jouée ; vide après un silence, à la note suivante
//   prise.vider()     elle est prise, ou refusée
//
// atelier.prises (etat/prises.svelte.ts) ne garde que ce qu'on joue pendant la lecture ; ici, à l'arrêt aussi.
import type { MsgNoteJouee } from '../../../gen/protocole';
import { atelier } from '../../etat/atelier.svelte';
import type { NotePrise } from '../../etat/capture';
import { ouDansCetteLecture } from '../../etat/suite.svelte';

/** Une note jouée. « debut », « fin » : en millisecondes (performance.now()) ; fin nulle : on la tient encore. */
export interface NoteDeLaBande {
  readonly tranche: number;
  readonly note: number;
  readonly velocite: number;
  readonly debut: number;
  readonly fin: number | null;
  /** Où le moteur l'a jouée, en doubles croches depuis le début du morceau ; null : à l'arrêt, ou pas encore dit. */
  readonly pas: number | null;
  /** Et dans quelle section, à cette lecture-là. */
  readonly ou?: NotePrise['ou'];
}

/** Un silence plus long commence une autre phrase (la maquette propose après 1,1 s). */
export const SILENCE = 1500;
const NOTES_MAX = 512;

export class PriseDeLaBande {
  notes = $state.raw<readonly NoteDeLaBande[]>([]);

  constructor(private readonly maintenant: () => number = () => performance.now()) {}

  /** Note le début d'une note ; rend de quoi en noter la fin. */
  noter(tranche: number, note: number, velocite: number): () => void {
    const debut = this.maintenant();
    const n: NoteDeLaBande = { tranche, note, velocite, debut, fin: null, pas: null };
    const autre = this.notes.some((x) => x.tranche !== tranche);
    const finie = this.notes.every((x) => x.fin !== null && debut - x.fin > SILENCE);
    this.notes = [...(autre || finie ? [] : this.notes), n].slice(-NOTES_MAX);
    return () =>
      this.changer((x) => x.debut === debut && x.note === note && x.fin === null, { fin: this.maintenant() });
  }

  /** Le moteur dit où il a joué une note ; celles d'un clavier MIDI ne sont pas à la bande. */
  readonly entendre = (m: MsgNoteJouee): void => {
    if (m.midi !== 0 || m.velocite === 0 || m.lecture === 0) return;
    this.changer((x) => x.pas === null && x.tranche === m.tranche && x.note === m.note, {
      pas: m.pas_morceau,
      ou: ouDansCetteLecture(),
    });
  };

  vider(): void {
    this.notes = [];
  }

  /** Change la première qui convient. */
  private changer(convient: (n: NoteDeLaBande) => boolean, change: Partial<NoteDeLaBande>): void {
    const i = this.notes.findIndex(convient);
    if (i >= 0) this.notes = this.notes.map((n, k) => (k === i ? { ...n, ...change } : n));
  }
}

/** Celle de l'app. */
export const prise = new PriseDeLaBande();
atelier.magasin.entendre((m) => {
  if (m.type === 'note_jouee') prise.entendre(m);
});
