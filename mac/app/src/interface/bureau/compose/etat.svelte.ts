// Ce qu'on montre dans COMPOSE. Rien du morceau : il se lit dans `atelier` et s'écrit par lui. Le bras choisi est
// atelier.piste, comme partout ; la section, elle, est ici. Comme lui, elle se retrouve avec le morceau, et la changer ne le
// dit pas modifié (../../etat/garder.ts).
//
//   compose.section            la section qu'on montre et qu'on écrit : le rang d'une scène, de 0
//   compose.choisir(2, 3)      montre cette section, et ce bras ; en LOOP, la lecture y passe à la barre
//   compose.etage              'notes', ou 'son' : tout le son, à la place des notes
//   compose.banque             la banque est ouverte, entre la grille et le son
//   compose.accord             la place de l'accord ouvert dans la suite de la section ; null : aucun
//   compose.partage            ce que la séparation donne à ce qu'on écrit, en unités (place.ts)
//   compose.tire               ce qu'on tire d'une pièce à l'autre ; null : rien
import { NOMBRES } from '../../../gen/registre';
import { auMorceau } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { Garde, parmi } from '../../etat/garder';
import { stockage } from '../../ecrans/sonotheque/miens';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { lecture } from './lecture.svelte';

/** Ce qu'on tient, parti d'une pièce, et qu'une autre peut prendre : la carte et la console s'éclairent, et disent où on lâche. */
export interface Tire {
  readonly sorte: 'case' | 'suite' | 'son' | 'effet' | 'section';
  /** Ce qu'on en voit sous la souris, en unités de la fenêtre. */
  dessiner(X: Contexte, x: number, y: number): void;
  /** Lâché là ; null : pas sur une section, pas sur un bras. */
  lacher(ou: { readonly section: number | null; readonly tranche: number | null }): void;
}

const SEPARATION = 'compose.partage';

class Compose {
  private readonly garde = new Garde('compose.section', 0, parmi(NOMBRES.scenes));
  etage = $state.raw<'notes' | 'son'>('notes');
  banque = $state.raw(false);
  accord = $state.raw<number | null>(null);
  tire = $state.raw<Tire | null>(null);
  private separation = $state.raw(Number(stockage().getItem(SEPARATION) ?? 0) || 0);

  /** Un « défaire » peut ôter la dernière section : on montre alors celle qui reste. */
  get section(): number {
    return Math.min(this.garde.v, atelier.valeur(auMorceau('morceau.nb_scenes')) - 1);
  }
  /** La montre, et rien d'autre : la lecture ne bouge pas. Pour ce qui suit la lecture ; la souris passe par « choisir ». */
  montrer(section: number): void {
    if (section === this.garde.v) return;
    this.garde.v = section;
    this.accord = null;
  }
  choisir(section: number, tranche?: number): void {
    if (tranche !== undefined) bureau.choisir(tranche);
    this.montrer(section);
    // En SONG, le morceau suit son cours : on regarde une autre section, et la page le rejoint à la prochaine.
    if (lecture.mode === 'loop') lecture.aller(section);
  }

  /** À l'app, pas au morceau : gardée d'une fois sur l'autre. */
  get partage(): number {
    return this.separation;
  }
  set partage(v: number) {
    this.separation = v;
    stockage().setItem(SEPARATION, String(Math.round(v)));
  }

  /** Échap : le plus proche se referme. Rend faux s'il n'y avait rien. */
  refermer(): boolean {
    if (this.tire !== null) this.tire = null;
    else if (this.banque) this.banque = false;
    else if (this.accord !== null) this.accord = null;
    else if (this.etage === 'son') this.etage = 'notes';
    else return false;
    return true;
  }
}
export const compose = new Compose();
