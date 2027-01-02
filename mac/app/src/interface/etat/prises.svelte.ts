// Ce qu'on joue à la main pendant la lecture, gardé pour la capture. Rien n'est à armer : on joue, et si c'était
// bien, on le pose (capture.ts). Une lecture nouvelle oublie celle d'avant dès qu'on y joue.
//
// Une note que l'app ne fait qu'écouter (un accord de la palette, une note qu'on pose) n'en est pas une :
//   atelier.prises.ecarter(tranche, note);  atelier.jeu.jouer(tranche, note, velocite);
import type { MsgNoteJouee } from '../../gen/protocole';
import { BATTERIE, repeter } from '../../modele';
import type { MessageDuMoteur } from '../../pont/api';
import type { NotePrise } from './capture';
import { avantLaFin, existeDansCetteLecture, ouDansCetteLecture, sceneDansCetteLecture } from './suite.svelte';

/** Au-delà, les plus anciennes s'oublient : bien plus que ce qu'un motif de 64 pas peut tenir. */
const NOTES_MAX = 2048;

export class Prises {
  /** Combien de notes attendent, par tranche ; undefined, au-delà de la dernière où l'on a joué : aucune. */
  nombres = $state.raw<readonly number[]>(repeter(BATTERIE + 1, 0));
  private toutes: NotePrise[] = [];
  /** Reçoit chaque note jouée pour de bon pendant la lecture, son début et sa fin (vélocité 0), à mesure : REC. */
  auJouer: ((m: MsgNoteJouee) => void) | null = null;
  /** Une fenêtre où l'on lance des cases à la main (bureau/rec/section.ts) : la lettre qu'elle fait jouer à un bras. */
  lettreTenue: ((tranche: number) => (pas: number) => number | null) | null = null;
  /** Combien de celles qu'on reprend étaient d'une section qui n'est plus là. */
  auPerdre: ((combien: number) => void) | null = null;
  /** La lecture où elles ont été jouées est finie. */
  private finie = false;
  /** Les notes de l'app à ne pas garder : combien de fois chacune est partie sans être revenue du moteur. */
  private readonly ecartees = new Map<string, number>(); // eslint-disable-line svelte/prefer-svelte-reactivity
  /** Celles qui en sont revenues, et sonnent : leur fin n'est pas celle d'une note gardée. */
  private readonly ecoutees = new Set<string>(); // eslint-disable-line svelte/prefer-svelte-reactivity

  readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'position') {
      if (m.lecture === 0) this.finie = true;
      return;
    }
    if (m.type !== 'note_jouee' || this.ecarte(m)) return;
    // La fin d'une note, elle, peut dépasser celle du morceau.
    if (m.velocite !== 0 && m.lecture !== 0) m = { ...m, pas_morceau: avantLaFin(m.tranche, m.pas_morceau) };
    if (m.velocite === 0 || m.lecture !== 0) this.auJouer?.(m);
    if (m.velocite === 0) {
      const n = this.toutes.findLast((x) => x.fin === null && x.tranche === m.tranche && x.note === m.note);
      if (n !== undefined) n.fin = Math.max(m.pas_morceau, n.debut);
      return;
    }
    if (m.lecture === 0) return;
    const derniere = this.toutes.at(-1);
    // La lecture est repartie d'avant : un départ que « position » n'a pas eu le temps de dire.
    if (this.finie || (derniere !== undefined && m.pas_morceau < derniere.debut - 1)) this.toutes = [];
    this.finie = false;
    this.toutes.push({
      tranche: m.tranche,
      note: m.note,
      velocite: m.velocite,
      debut: m.pas_morceau,
      fin: null,
      ou: ouDansCetteLecture(),
      scene: sceneDansCetteLecture(),
      ...(this.lettreTenue === null ? {} : { lettre: this.lettreTenue(m.tranche) }),
      existe: existeDansCetteLecture(),
    });
    if (this.toutes.length > NOTES_MAX) this.toutes.shift();
    this.compter();
  };

  /** La prochaine note de l'app à cette hauteur ne sera pas gardée. À dire avant chaque note qu'on fait seulement
   * entendre, moteur prêt (magasin.pret) ; sa fin n'a rien à dire. */
  ecarter(tranche: number, note: number): void {
    const cle = `${tranche}.${note}`;
    this.ecartees.set(cle, (this.ecartees.get(cle) ?? 0) + 1);
  }
  /** Est-ce une note écartée, ou sa fin ? Un clavier MIDI, lui, joue toujours pour de bon. */
  private ecarte(m: MsgNoteJouee): boolean {
    if (m.midi !== 0) return false;
    const cle = `${m.tranche}.${m.note}`;
    if (m.velocite === 0) return this.ecoutees.delete(cle);
    const reste = this.ecartees.get(cle) ?? 0;
    if (reste === 0) return false;
    if (reste === 1) this.ecartees.delete(cle);
    else this.ecartees.set(cle, reste - 1);
    this.ecoutees.add(cle);
    return true;
  }

  /** Celles de cette piste, qui ne resserviront pas ; sans celles d'une section qu'on a retirée depuis. */
  retirer(tranche: number): readonly NotePrise[] {
    const siennes = this.toutes.filter((n) => n.tranche === tranche);
    this.toutes = this.toutes.filter((n) => n.tranche !== tranche);
    this.compter();
    const la = siennes.filter((n) => n.existe?.(n.debut) !== false);
    if (la.length < siennes.length) this.auPerdre?.(siennes.length - la.length);
    return la;
  }

  vider(): void {
    this.toutes = [];
    this.compter();
  }

  /** Un moteur neuf : ce qui était en route n'en reviendra pas. */
  recommencer(): void {
    this.ecartees.clear();
    this.ecoutees.clear();
    this.vider();
  }

  private compter(): void {
    const n = this.toutes.reduce((max, x) => Math.max(max, x.tranche), BATTERIE) + 1;
    const nombres = Array.from({ length: n }, () => 0);
    for (const { tranche } of this.toutes) nombres[tranche] = (nombres[tranche] ?? 0) + 1;
    this.nombres = nombres;
  }
}
